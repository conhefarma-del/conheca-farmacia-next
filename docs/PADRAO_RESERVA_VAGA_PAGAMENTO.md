# Padrão — Reserva de vaga antes de qualquer cobrança

**Estado:** padrão aprovado para a implementação de eventos pagos · **nada aplicado**
**Data:** 2026-12-08
**Âmbito:** inscrições com pagamento (AppyPay GPO/REF) em `/pt/inscricao` e `/en/register`
**Relação com outros documentos:**
- **Estende** `docs/PLANO_INSCRICOES_CAPACIDADE.md` (§3 — concorrência e `FOR UPDATE`). Aquele documento continua válido para o fluxo gratuito; este redefine **o que conta como vaga ocupada** quando existe pagamento.
- **Depende de** `docs/POLITICA_FISCAL_REEMBOLSOS_EVENTOS_PAGOS.md` (D3 — política de reembolsos, para o caso de pagamento sem vaga).
- **Complementa-se com** [`ARMADILHAS_PAGAMENTOS.md`](./ARMADILHAS_PAGAMENTOS.md) — falhas de produção que não são sobre vagas: liquidação, ordem de webhooks, idempotência de estornos, abuso de reservas.

---

## 1. A regra única

> **Nunca se cria uma cobrança — pedido MCX, referência ou link — sem que a vaga já esteja reservada na nossa base de dados, numa linha com estado e prazo.**

Tudo o resto neste documento é consequência desta frase.

O gateway não sabe quantas vagas existem. Se lhe pedirmos dinheiro antes de segurar o lugar, ele cobra — sempre. A única forma de nunca cobrar por uma vaga inexistente é **inverter a ordem**:

```
errado:  dados → cobrar → confirmar pagamento → tentar guardar a vaga
certo:   dados → reservar a vaga → cobrar → confirmar pagamento → converter a reserva em inscrição paga
```

E a reserva, não o lock, passa a ser a unidade de capacidade. O `FOR UPDATE` decide *quem ganha* a vaga; a linha `pendente_pagamento` decide *se ela continua ocupada* nos minutos seguintes.

---

## 2. Invariante (substitui o do plano de capacidade)

O plano de 2026-11-12 fixou:

```
inscrições confirmadas de um evento <= events.capacity
```

Com pagamento, esse invariante deixa de ser suficiente — permitiria reservas ilimitadas. Passa a:

```
ocupadas(evento) <= events.capacity          (quando capacity não é NULL)

ocupadas(evento) =
    status = 'confirmada'                        -- fluxo gratuito
  + status = 'paga'                              -- pagamento confirmado
  + status = 'pendente_pagamento' AND reserva_expira_em > now()
```

**Uma só definição, usada em todos os sítios.** Se algum ponto do sistema contar de forma diferente, o invariante parte-se por aí. Os sítios a alterar estão na §13.

---

## 3. Máquina de estados

| Estado | Ocupa vaga? | Vem de | Vai para | Quem transita |
|---|---|---|---|---|
| `pendente_pagamento` | **Sim**, até `reserva_expira_em` | Submissão do formulário | `paga`, `expirada` | RPC de reserva / webhook / job de expiração |
| `paga` | Sim, definitivo | `pendente_pagamento` + pagamento confirmado | `reembolsada`, `cancelada` | Webhook / admin |
| `confirmada` | Sim, definitivo | Fluxo gratuito (actual) | `cancelada` | RPC v3 / admin |
| `expirada` | Não | `pendente_pagamento` sem pagamento | `pendente_pagamento` (nova tentativa) | Job de expiração |
| `cancelada` | Não | `paga`, `confirmada` | — | Participante / admin |
| `reembolsada` | Não | `paga` | — | Admin (com nota de crédito) |
| `lista_espera` | Não | Evento cheio | `pendente_pagamento` (promoção) | RPC de espera |

**Regra de ouro dos estados:** um estado que ocupa vaga tem de ter sempre um caminho de saída automático. `pendente_pagamento` sai por pagamento ou por expiração. Se um estado ocupar vaga sem saída automática, é uma fuga de capacidade.

---

## 4. TTL em duas fases

Uma reserva de 30 minutos criada antes de existir cobrança prende a vaga mesmo quando a criação da cobrança falha por rede. Por isso o prazo tem duas fases:

| Fase | Prazo sugerido | Termina quando | Objectivo |
|---|---|---|---|
| **1 — obter cobrança** | **3 minutos** | A cobrança é criada com sucesso | Não bloquear a vaga por uma falha técnica |
| **2 — janela de pagamento** | **30 min (GPO)** · **2–24 h (REF)** | Pagamento confirmado, TTL, ou cancelamento | Dar tempo real ao participante |

Ao criar a cobrança, a mesma transacção estende `reserva_expira_em` para a fase 2. Se a cobrança falhar, a reserva é marcada `expirada` **de imediato** — não se espera pelo TTL.

**Calibração do TTL da REF:** o prazo da reserva não pode exceder a validade da referência. Se a referência viver 72 h e a reserva 30 min, quem paga ao 2.º dia descobriu uma vaga que já não tem. Se a reserva viver 72 h, duas pessoas podem bloquear um evento pequeno durante três dias. Recomendação: **validade curta por defeito (2–24 h)**, ajustada ao tempo até ao evento e à pressão de procura. Eventos pequenos e concorridos → TTL curto.

---

## 5. Esquema mínimo (SQL ilustrativo — não aplicado)

```sql
-- 1. Alargar o contrato de estados
alter table public.inscricoes
  drop constraint if exists inscricoes_status_check;

alter table public.inscricoes
  add constraint inscricoes_status_check check (status in (
    'pendente_pagamento','paga','confirmada',
    'cancelada','expirada','reembolsada','lista_espera'
  ));

-- 2. Campos da reserva e do pagamento
alter table public.inscricoes
  add column if not exists reserva_expira_em   timestamptz,
  add column if not exists pago_em             timestamptz,
  add column if not exists valor_aoa           integer,
  add column if not exists metodo_pagamento    text,
  add column if not exists appypay_charge_id   text,
  add column if not exists merchant_tx_id      text;

-- 3. Índice único: uma inscrição expirada NÃO pode impedir nova tentativa
drop index if exists public.inscricoes_evento_id_lower_email_ativa_key;
create unique index inscricoes_evento_id_lower_email_ativa_key
  on public.inscricoes (evento_id, lower(email))
  where evento_id is not null
    and status not in ('cancelada','expirada');

drop index if exists public.unique_email_evento_ativa;
create unique index unique_email_evento_ativa
  on public.inscricoes (email, evento_slug)
  where status not in ('cancelada','expirada');

-- 4. Índices para expiração e para o contador
create index if not exists idx_inscricoes_pendentes_expira
  on public.inscricoes (reserva_expira_em)
  where status = 'pendente_pagamento';

create index if not exists idx_inscricoes_evento_ocupadas
  on public.inscricoes (evento_id, status);
```

> **Atenção ao predicado do índice único.** O actual `where status <> 'cancelada'` (migração 295) faz com que uma reserva expirada bloqueie para sempre a mesma pessoa. Tem de passar a excluir `expirada` — é o item mais fácil de esquecer.

---

## 6. RPC de reserva (uma transacção, um lock)

Segue o mesmo contrato de `submit_inscription_v3`: devolve `code` em vez de lançar excepção, e mantém a ordem de locks **`events` → `inscricoes`**.

```sql
create or replace function public.create_registration_hold(
  p_evento_id uuid,
  p_email     text,
  p_form      jsonb,
  p_ttl       interval default interval '3 minutes'
)
returns table (code text, id text, share_code text, expira_em timestamptz)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_capacity int;
  v_slug     text;
  v_ocupadas int;
  v_email    text := lower(trim(p_email));
  v_id       bigint;
  v_share    text;
  v_expira   timestamptz := now() + p_ttl;
begin
  if p_evento_id is null or v_email = '' then
    return query select 'invalid_input', null, null, null::timestamptz;
    return;
  end if;

  -- 1. Lock do evento: serializa TODAS as reservas deste evento
  select e.capacity, e.slug into v_capacity, v_slug
  from events e
  where e.id = p_evento_id
    and e.status = 'published'
    and e.is_archived = false
  for update;

  if not found then
    return query select 'event_not_found', null, null, null::timestamptz;
    return;
  end if;

  -- 2. Contagem com o predicado único do invariante (§2)
  select count(*) into v_ocupadas
  from inscricoes i
  where i.evento_id = p_evento_id
    and (
      i.status in ('confirmada','paga')
      or (i.status = 'pendente_pagamento' and i.reserva_expira_em > now())
    );

  if v_capacity is not null and v_ocupadas >= v_capacity then
    return query select 'event_full', null, null, null::timestamptz;
    return;
  end if;

  -- 3. Duplicado: uma reserva activa por email/evento
  if exists (
    select 1 from inscricoes i
    where i.evento_id = p_evento_id
      and lower(i.email) = v_email
      and i.status not in ('cancelada','expirada')
  ) then
    return query select 'duplicate', null, null, null::timestamptz;
    return;
  end if;

  -- 4. A reserva
  insert into inscricoes (
    nome, email, telefone, profissao, genero, faixa_etaria,
    nivel_escolaridade, menor_consentimento, origem_evento,
    evento_id, evento_slug, status, municipio, user_id,
    reserva_expira_em, created_at
  ) values (
    p_form->>'nome', v_email, p_form->>'telefone', p_form->>'profissao',
    nullif(p_form->>'genero',''), nullif(p_form->>'faixa_etaria',''),
    nullif(p_form->>'nivel_escolaridade',''),
    coalesce((p_form->>'menor_consentimento')::boolean, false),
    coalesce(nullif(p_form->>'origem_evento',''), 'outro'),
    p_evento_id,
    coalesce(nullif(p_form->>'evento_slug',''), v_slug),
    'pendente_pagamento',
    nullif(p_form->>'municipio',''),
    nullif(p_form->>'user_id','')::uuid,
    v_expira, now()
  )
  returning inscricoes.id, inscricoes.share_code into v_id, v_share;

  return query select 'ok', v_id::text, v_share, v_expira;

exception
  when unique_violation then
    -- corrida que escapou ao lock: o índice parcial é o backstop
    return query select 'duplicate', null, null, null::timestamptz;
end;
$$;

revoke all on function public.create_registration_hold(uuid, text, jsonb, interval)
  from public, anon, authenticated;
grant execute on function public.create_registration_hold(uuid, text, jsonb, interval)
  to service_role;
```

**Nota de throughput:** o lock serializa todas as submissões do *mesmo* evento; eventos diferentes não se bloqueiam. Para inscrições de eventos isto é irrelevante (dezenas por minuto, não milhares por segundo).

---

## 7. Criação da cobrança (servidor, depois da reserva)

```
1. RPC create_registration_hold → { code: 'ok', id, share_code, expira_em }
   ├─ 'event_full' → UI mostra esgotado + lista de espera. NÃO se cria cobrança.
   └─ 'duplicate'  → UI retoma a reserva existente (não cria segunda)
2. Ler preço de events.preco_aoa no servidor (nunca do browser)
3. POST /charges com merchantTransactionId = 'INS' || lpad(id, 10, '0')
4. Sucesso → estender reserva_expira_em para a fase 2 (§4)
   Falha   → marcar reserva 'expirada' de imediato e mostrar erro
```

**`merchantTransactionId`** — máximo 15 caracteres alfanuméricos. `INS` + id com 10 dígitos = 13 caracteres, dentro do limite, estável e único. Reutilizar o mesmo em retries é o que impede cobranças duplicadas quando a resposta se perde.

**Nunca** chamar `/charges` antes do passo 1. É a única coisa que este documento pede.

---

## 8. Webhook: um `UPDATE` que resolve três casos

```sql
update inscricoes
   set status = 'paga',
       pago_em = now(),
       appypay_charge_id = $2,
       metodo_pagamento  = $3
 where id = $1
   and status = 'pendente_pagamento'
returning id, evento_id;
```

| Linhas afectadas | Significado | Acção |
|---|---|---|
| **1** | Pagamento no prazo | Confirmar. Emitir comprovativo e factura **só agora**. |
| **0**, estado actual `paga` | Webhook duplicado | Ignorar. Responder 200 (senão o gateway repete). |
| **0**, estado actual `expirada` | **Pagamento tardio** | Tentar reocupar (§9). Com vaga → `paga`. Sem vaga → reembolso automático. |
| **0**, linha inexistente | Cobrança órfã | Registar para reconciliação manual. |

**Antes do `UPDATE`, validar três coisas:** o `charge_id` corresponde ao registado na inscrição, `amount == valor_aoa` (inteiro, comparação exacta) e `currency == 'AOA'`. Qualquer divergência → **não marcar como paga**; registar `amount_mismatch` e tratar manualmente. Ver `ARMADILHAS_PAGAMENTOS.md` §1.3 e §1.4.

Este `UPDATE` condicional dá idempotência e detecção de pagamento tardio no mesmo comando — sem lock explícito.

---

## 9. Pagamento tardio e expiração

**Expiração (dois mecanismos, complementares):**

```sql
-- (a) job periódico
create or replace function public.expire_stale_holds()
returns integer language plpgsql security definer set search_path = public as $$
declare v_n int;
begin
  update inscricoes
     set status = 'expirada'
   where status = 'pendente_pagamento'
     and reserva_expira_em <= now();
  get diagnostics v_n = row_count;
  return v_n;
end $$;
-- agendar com pg_cron (a extensão já é usada no projecto: ver 302/303)
```

```sql
-- (b) expiração preguiçosa: qualquer leitura trata uma reserva vencida como livre.
--     Sem isto, há uma janela em que a vaga está bloqueada mas o job ainda não passou.
and (i.status <> 'pendente_pagamento' or i.reserva_expira_em > now())
```

O predicado da §2 já contém a expiração preguiçosa — é por isso que ele não pode ser simplificado para «status in (...)».

**Reocupação num pagamento tardio:**

```
BEGIN
  lock do evento (for update)
  contar ocupadas (predicado §2)
  se há vaga → update ... set status='paga' where id=$1 and status='expirada'
              → 1 linha? confirmar : reembolsar
  se não há  → reembolsar
COMMIT
```

**Sem vaga → reembolso automático**, integral, mais convite prioritário para a lista de espera. Nunca deixar dinheiro cobrado sem lugar à espera de alguém reparar. Este é o único caminho aceitável, e é também o que a política de reembolsos (D3) tem de prever por escrito.

**Alerta operacional:** cada ocorrência de «pagamento sem vaga» deve gerar log estruturado com `code: 'paid_without_seat'`. Se aparecer mais de uma vez por mês, o TTL está mal calibrado.

---

## 10. Casos limite

| Caso | Comportamento | Onde é decidido |
|---|---|---|
| 2 vagas; Ana preenche; Bruno e Carla pagam antes | Ana recebe `event_full` ao submeter. **Zero cobranças.** | RPC de reserva |
| 2 vagas; Ana tem reserva; Bruno tenta | Bruno recebe `event_full` | RPC de reserva |
| Ana fecha o browser a meio | TTL expira; vaga volta sozinha | Job de expiração |
| Ana paga 10 s depois do TTL, com vaga livre | Reocupação → `paga` | Webhook |
| Ana paga 10 s depois do TTL, sem vaga | Reembolso automático + lista de espera | Webhook |
| Webhook duplicado | Ignorado; 200 | Webhook |
| Cobrança falha ao criar | Reserva expirada de imediato | Server Action |
| Ana tenta inscrever-se outra vez após expirar | Permitido (índice exclui `expirada`) | Índice único |
| Admin reduz capacidade abaixo das reservas | Bloqueado com aviso e contagem | `updateEvent` |
| Evento cancelado com reservas pagas | Reembolso integral (D3) | Admin |
| Participante cancela com reserva pendente | Reserva anulada, sem reembolso (nada foi pago) | RPC de cancelamento |
| Webhook perdido | Reconciliação periódica contra `/charges` | Job |
| Cancelamento com pagamento em voo | Reserva anulada; se o pagamento entrar depois, **reembolso automático** | Webhook + fila de reembolso |
| Duas notificações em simultâneo | Uma afecta 1 linha, a outra 0 | `UPDATE ... WHERE` |

---

## 11. O que o `FOR UPDATE` cobre — e o que não cobre

| Cobre | Não cobre |
|---|---|
| Contar + inserir num instante, sem janela | Nada depois do `COMMIT` — o lock desaparece |
| Serializar submissões concorrentes do mesmo evento | Que uma linha `pendente` conte como ocupada |
| Abortar tudo se a transacção falhar | Expiração de reservas |
| Impedir que dois decidam em simultâneo | Idempotência de webhooks repetidos |

**Nuance herdada do plano de capacidade (§3.1) e decisiva:** no Supabase, cada chamada PostgREST faz auto-commit. Um `FOR UPDATE` numa chamada e o `INSERT` noutra **não partilham transacção** — o lock é libertado entre as duas e não protege nada. Por isso a reserva tem de ser **uma única função SQL**, tal como a inscrição actual.

Resposta directa: **`FOR UPDATE` é o primitivo certo, mas não é a política.** Ele responde a «quantas vagas há *agora*». O pagamento pergunta «esta vaga ainda é minha *daqui a dois minutos*». Só uma reserva materializada responde à segunda.

---

## 12. Anti-padrões (o que não fazer)

| Anti-padrão | Porque falha |
|---|---|
| Verificar vagas em cada passo, sem reservar | Cada verificação dá «há vagas» porque ninguém segurou nada. Cria ilusão de segurança e produz exactamente o cenário de pagamento sem lugar. |
| Criar a cobrança antes da reserva | O gateway não conhece capacidade: cobra sempre. |
| Contar apenas `status = 'confirmada'` | As reservas deixam de contar; o evento sobrevende. |
| Reservar com TTL maior que a validade da referência | A pessoa paga uma referência que já não corresponde a vaga. |
| Reservar com TTL muito longo em eventos concorridos | Duas pessoas bloqueiam o evento sem pagar. |
| Manter `where status <> 'cancelada'` no índice único | Quem deixa expirar nunca mais se consegue inscrever. |
| Confiar no polling do browser como controlo | É informação, não é decisão. |
| Lock na Server Action + insert noutra chamada | Auto-commit do PostgREST: o lock já não existe. |
| Aceitar pagamento sem reocupar | Dinheiro cobrado, sem lugar, sem reembolso. |
| Emitir comprovativo no `submit` | Comprovativo de uma inscrição que pode nunca ser paga. |

---

## 13. Sítios do código a alterar (para não deixar o invariante partir-se)

| Ficheiro / função | Alteração |
|---|---|
| `supabase/migrations/296_submit_inscription_v3.sql` | Nova versão que cria `pendente_pagamento` (ou mantém `confirmada` para eventos gratuitos, escolhendo pelo preço) |
| **Nova migração** | Estados, campos, índices e a RPC `create_registration_hold` (§5–§6) |
| `lib/actions/inscription.js` | Separar «reservar» de «cobrar»; email só depois de `paga` |
| `components/pages/InscricaoPageClient.jsx` | Aceitar `event_full` no submit e oferecer lista de espera sem perder dados |
| `app/api/webhooks/appypay/route.js` (novo) | `UPDATE` condicional (§8) + reocupação (§9) |
| `lib/actions/inscription.js → apiGetEventInscriptionCount` | **Contar reservas**, não só confirmadas |
| `supabase/migrations/295` → `get_events_with_inscription_counts` | **Contar reservas** (senão a lista pública mostra vagas que não existem) |
| `lib/actions/content.js → updateEvent` | Contar reservas ao validar redução de capacidade |
| `app/api/comprovativo/[id]/pdf/route.js` | Recusar se o estado não for `paga`/`confirmada` |
| Job de expiração | `pg_cron` + `expire_stale_holds()` |
| Reconciliação | Consulta periódica a `/charges` para webhooks perdidos |

> Os dois **contadores** (Server Action e RPC pública) são o erro mais provável desta implementação: são sítios onde a contagem foi escrita antes de existirem reservas e que ninguém vai reler.

---

## 14. Testes de concorrência obrigatórios

Executar em `supabase/tests/` (padrão já usado em `inscricoes_rpc.test.sql`), com duas sessões.

| # | Cenário | Resultado esperado |
|---|---|---|
| 1 | Capacidade 2 · 3 reservas simultâneas | 2 `ok`, 1 `event_full` |
| 2 | Capacidade 1 · reserva activa + nova submissão | `event_full` |
| 3 | Capacidade 1 · reserva expirada + nova submissão | `ok` (a expirada não ocupa) |
| 4 | Reserva expirada + novo pedido do mesmo email | `ok` (índice não bloqueia) |
| 5 | Webhook aplicado duas vezes | 1 `paga`, segunda afecta 0 linhas |
| 6 | Webhook com reserva expirada e vaga livre | `paga` (reocupação) |
| 7 | Webhook com reserva expirada e evento cheio | reembolso registado, estado `reembolsada` |
| 8 | Reduzir capacidade abaixo das reservas | bloqueado com erro claro |
| 9 | Duas submissões simultâneas do mesmo email | 1 `ok`, 1 `duplicate` |
| 10 | Cancelamento de `paga` | vaga libertada e lista de espera promovida |

Sem os testes 1, 5 e 7, o padrão não está implementado — está apenas escrito.

---

## 15. Checklist de implementação

- [ ] Migração: estados, `reserva_expira_em`, índices parciais corrigidos
- [ ] RPC `create_registration_hold` com lock e predicado da §2
- [ ] `merchantTransactionId` derivado do id da inscrição
- [ ] TTL em duas fases (3 min → janela real)
- [ ] Libertação imediata quando a criação da cobrança falha
- [ ] Webhook com `UPDATE` condicional + reocupação + reembolso
- [ ] `expire_stale_holds()` agendado
- [ ] Contadores (Server Action e RPC pública) a contar reservas
- [ ] `updateEvent` a validar contra reservas
- [ ] Comprovativo bloqueado fora de `paga`/`confirmada`
- [ ] Reconciliação de webhooks perdidos
- [ ] Log `paid_without_seat` + alerta
- [ ] Testes 1–10 verdes

---

## 16. Referências

- `docs/PLANO_INSCRICOES_CAPACIDADE.md` — §3 (race condition, `FOR UPDATE`, auto-commit PostgREST, ordem de locks `events → inscricoes`)
- `docs/POLITICA_FISCAL_REEMBOLSOS_EVENTOS_PAGOS.md` — D3 (reembolsos), D4 (processo), §14.3 (impacto no código)
- `docs/ARMADILHAS_PAGAMENTOS.md` — checklist de falhas comuns: liquidação, webhooks, idempotência, referências, abuso
- Migrações `295` (estados e capacidade), `296` (RPC v3), `300` (cancelamento), `301` (lista de espera)
- PostgreSQL — [Explicit Locking](https://www.postgresql.org/docs/current/explicit-locking.html)
- AppyPay — `POST /charges` (`merchantTransactionId` ≤15 alfanuméricos, duplicado → 409/726), webhook de cobranças

---

*Padrão de implementação. Não altera o fluxo gratuito actual, que continua coberto pelo plano de capacidade e pelo `FOR UPDATE` da RPC v3.*
