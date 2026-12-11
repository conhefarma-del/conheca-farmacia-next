# Plano — Lista de espera e confirmação de presença por email

**Projecto:** `conheca-farmacia-NEXT`
**Data:** 2026-12-10
**Âmbito:** confirmação de presença por email nos eventos, lista de espera automática com promoção por ordem de chegada e aviso de vaga por email.
**Base:** análise estática de `components/admin/InscritosListPage.jsx`, `app/[lang]/admin/(protected)/inscritos/page.js`, `lib/actions/lists.js`, `lib/actions/content.js`, `lib/actions/inscription.js`, `components/pages/InscricaoPageClient.jsx`, `supabase/functions/*`, `supabase/functions/_shared/brevo.ts` e migrações `295`–`301`, `304`.

> Este documento é um plano. Nada aqui foi aplicado. A última migração existente é `305_event_translations_content.sql`; as propostas começam em **306**.
>
> O invariante de capacidade e o cancelamento já têm plano próprio em [`PLANO_INSCRICOES_CAPACIDADE.md`](./PLANO_INSCRICOES_CAPACIDADE.md). Este documento assume esse trabalho como base e só acrescenta o RSVP, a promoção em lote e os emails.

---

## 1. Resumo executivo

| Decisão | Estado |
|---|---|
| Confirmação de presença | Email com **«Sim, vou»** e **«Não posso»**, link assinado por inscrição |
| Quem não responde | **Mantém a vaga.** Nada é libertado automaticamente |
| «Não posso» | Cancela a inscrição (`status = 'cancelada'`, motivo `desistência`) e liberta a vaga |
| Lista de espera | **Automática e definitiva**: o primeiro da fila fica `confirmada` e recebe email |
| Aumentar inscritos | Aumentar a **capacidade** do evento; promove os primeiros N da espera |
| Email | Template fixo com os dados do evento, PT/EN, remetente `inscricao@conhecafarmacia.com` |
| Volume alvo | 100–500 inscritos por evento; envio em lotes |
| `compareceu` | **Não muda de significado**: continua a ser presença real (habilita certificado) |

**Regra nova, separada de `compareceu`:**

```
presenca_estado = 'pendente' | 'confirmou' | 'nao_vai'
```

- `pendente` — inscrição confirmada, sem resposta ao email.
- `confirmou` — clicou «Sim, vou» ou o admin marcou presença confirmada.
- `nao_vai` — clicou «Não posso» ou o admin marcou que não vai; a inscrição passa a `cancelada` na mesma transacção.

---

## 2. O que já existe

| Peça | Onde | Observações |
|---|---|---|
| Estados | `295_inscricoes_status_capacity.sql` | `confirmada \| cancelada \| lista_espera`; índices únicos parciais por evento/email |
| Inscrição atómica | `296_submit_inscription_v3.sql` | lock `events → inscricoes`, capacidade e duplicado na mesma transacção |
| Capacidade | `297_set_event_capacity.sql` + `298_guard_event_capacity.sql` | RPC com `p_force`; trigger impede `confirmadas > capacity` |
| Cancelamento | `300_cancel_inscription.sql` | marca `cancelada`, promove **uma** pessoa da espera, devolve `promoted_id` |
| Lista de espera | `301_join_waitlist.sql` | entra só quando o evento está cheio; não ocupa vaga |
| UI pública | `components/pages/InscricaoPageClient.jsx`, `components/content/RegistrationButton.jsx` | «Evento completo» → pop-up de lista de espera na página do evento (implementado a 2026-12-11, ver §4.0) |
| Email | `supabase/functions/send-inscription-email`, `send-cancellation-email` | Brevo, `_shared/brevo.ts`, idempotência e logs sem PII |
| Listagem admin | `InscritosListPage.jsx` | filtro por evento, busca, CSV, presença, certificado, cancelamento |

## 3. Lacunas

1. **A promoção não avisa ninguém.** `cancelarInscricaoAdmin` ignora o `promoted_id` devolvido pela RPC.
2. **Só promove uma pessoa.** Um aumento de capacidade de N lugares não promove N pessoas.
3. **Aumentar a capacidade não promove.** `set_event_capacity` só escreve `capacity`.
4. **«Não» no painel não liberta vaga.** `marcarCompareceu` faz `UPDATE` directo e não chama a RPC de cancelamento.
5. **A lista de espera é invisível.** A tabela só mostra o badge «Cancelada»; não há filtro por estado nem posição na fila.
6. **Não existe pedido de confirmação.** Nem template, nem estado, nem página pública de resposta.
7. **Emails mascarados na listagem.** `getInscricoesAdmin` aplica `maskEmail`; o envio tem de ser feito por evento, no servidor.
8. **Sem cron.** `vercel.json` não tem `crons`; prazos não podem depender de agendador.

---

## 4. Fluxos

### 4.0 Entrar na lista de espera (público) — implementado a 2026-12-11

O botão de espera vive na **página do evento** e abre um pop-up com os campos
obrigatórios (nome, email, telefone, faixa etária, profissão). Quem tem sessão
encontra o formulário pré-preenchido. Detalhe em
[`2026-12-11-lista-espera-no-evento.md`](./2026-12-11-lista-espera-no-evento.md).

```
/[lang]/eventos/[slug] (cheio)
  → botão «Entrar na lista de espera»
  → pop-up: dados → apiJoinWaitlist → RPC join_waitlist
      • não cheio  → 'not_full'  (inscrever em vez de esperar)
      • passado    → 'event_started'
      • fechado    → 'registration_closed'
      • duplicado  → 'duplicate'
  → sucesso: email 'waitlist_joined' (after()) + «Pedido registado»
```

A RPC passou a validar capacidade e data (migração `307_join_waitlist_guards.sql`,
aplicada no projecto `tbqsazriorqzexjwhekw` a 2026-12-11). O formulário de
`/inscricao` deixa de ficar com `pointer-events: none` quando o evento está
cheio — o submit fica desativado mas o botão de espera valida campos visíveis.
A contagem de lotação da página de detalhe deixou de estar em cache de 1 h e o
primeiro poll corre ao montar (ver §5 do documento acima).

### 4.1 Pedir confirmação de presença (admin)

```
/admin/inscritos?evento=<uuid>
  → botão «Pedir confirmação de presença»
  → diálogo: «Enviar a N inscritos confirmados?»
  → Server Action pedirConfirmacaoPresenca(eventoId)
      → requireAdmin() (role + aal2 garantido pelo layout)
      → carrega destinatários com service role (status = 'confirmada', não cancelados)
      → chama Edge send-event-email em lotes de 25 (concorrência 5)
      → grava email_rsvp_enviado_em por inscrito enviado
      → logAudit('email', 'inscricoes', eventoId, { kind: 'rsvp_request', sent, failed })
  → toast: «X enviados · Y falharam»
```

Requisitos:

- Idempotência por `X-Request-Id` (`inscricao_id + kind + dia`) na Edge.
- Um segundo clique no mesmo dia não deve duplicar envios sem confirmação explícita («já foram enviados hoje; reenviar?»).
- Nunca envia para `cancelada` nem `lista_espera`.

### 4.2 Resposta do inscrito

```
GET /pt/confirmar-presenca?t=<token>     (noindex, no-store)
  → valida token (HMAC + expiração + inscrição activa)
  → mostra dados do evento + botões
  → POST «Sim, vou»   → presenca_estado='confirmou', presenca_confirmada_em=now()
  → POST «Não posso»  → RPC de cancelamento admin-free (autorizada pelo token)
                        + promoção + email de vaga
```

- Página PT/EN (`/[lang]/confirmar-presenca`).
- Token inválido/expirado → página genérica, sem revelar se a inscrição existe.
- Respostas repetidas são idempotentes (`confirmou` duas vezes devolve sucesso).
- Se o evento já passou → mensagem «o evento já aconteceu», sem alterações.

### 4.3 Abre uma vaga

Todos os caminhos passam pela **mesma** função de promoção:

| Origem | Chamada |
|---|---|
| Admin cancela inscrição | `cancel_inscription(...)` → `promote_waitlist(evento, 1)` |
| Admin marca «não vai» | `set_presence(..., 'nao_vai', ...)` → cancelamento + promoção |
| Inscrito clica «Não posso» | `set_presence` com autorização por token |
| Admin aumenta capacidade | `set_event_capacity(...)` → `promote_waitlist(evento, capacidade_nova − confirmadas)` |

Depois da transacção, a Server Action chama `send-event-email` (`kind = 'waitlist_promoted'`) para cada id promovido, dentro de `after()`.

---

## 5. Base de dados

### 5.1 Colunas novas em `inscricoes`

```sql
alter table public.inscricoes
  add column if not exists presenca_estado text not null default 'pendente',
  add column if not exists presenca_confirmada_em timestamptz,
  add column if not exists email_rsvp_enviado_em timestamptz,
  add column if not exists promovida_em timestamptz;

alter table public.inscricoes
  add constraint inscricoes_presenca_estado_check
  check (presenca_estado in ('pendente', 'confirmou', 'nao_vai'));
```

- `presenca_estado = 'nao_vai'` só é gravado em conjunto com `status = 'cancelada'` (a RPC garante).
- `promovida_em` distingue quem veio da espera (para relatório e para não reenviar o aviso).

### 5.2 Índice da fila

```sql
create index if not exists idx_inscricoes_lista_espera
  on public.inscricoes (evento_id, created_at)
  where status = 'lista_espera';
```

### 5.3 `promote_waitlist(p_evento_id uuid, p_slots int)`

Contrato:

- `security definer`, `search_path = public`, `EXECUTE` só para `service_role`.
- Lock na linha do evento (`for update`) — mesma ordem `events → inscricoes` da RPC de inscrição.
- Calcula vagas reais: `capacity − count(confirmadas)` (capacidade nula = ilimitada → promove até `p_slots`).
- Selecção: `status = 'lista_espera'`, `order by created_at`, `limit min(p_slots, vagas)`, `for update skip locked`.
- `UPDATE ... SET status='confirmada', promovida_em=now() WHERE id = any(ids)`.
- Devolve `text[]` (ou `table(id text)`) com os ids promovidos, para o caller enviar emails.
- Nunca promove se o evento estiver arquivado, não publicado ou com inscrições fechadas.

### 5.4 `set_presence(p_id text, p_estado text, p_actor uuid, p_is_admin boolean)`

- `pendente | confirmou`: `UPDATE inscricoes SET presenca_estado = ..., presenca_confirmada_em = ...` (só em `status='confirmada'`).
- `nao_vai`: valida que a inscrição está `confirmada`, guarda motivo `desistência` e delega no caminho de cancelamento (`cancel_inscription`), devolvendo `code`, `promoted_ids`.
- Recusa `attended` (quem já tem `compareceu = true` não é cancelado por email).
- Recusa evento já passado.
- `EXECUTE` só para `service_role`.

### 5.5 Alterações às RPCs existentes

**`cancel_inscription`**

- Promover até `vagas livres` (e não apenas uma).
- Devolver `promoted_ids text[]` em vez de `promoted_id text` (ou ambos, para compatibilidade).
- Manter os códigos actuais (`not_found`, `forbidden`, `already_cancelled`, `attended`, `event_started`, `ok`).

**`set_event_capacity`**

- Depois do `UPDATE events`, chamar `promote_waitlist`.
- Devolver `{ ok, count, promoted_ids }`.
- Manter `p_force` e a flag `app.capacity_below_count_ok`.
- Sem promoção quando `p_capacity` é `null`? **Promover mesmo assim** até ao número de lugares libertados, porque a passagem de finita para ilimitada abre todas as vagas em espera (documentar).

---

## 6. Emails

### 6.1 Edge Function `send-event-email`

- `POST` com `x-internal-key` (padrão `EDGE_INTERNAL_KEY`), chamada **só** pelo servidor.
- Corpo mínimo: `{ kind: 'rsvp_request' | 'waitlist_promoted', inscription_ids: string[] }`.
- A função carrega o resto da BD (service role): nome, email, evento (título, data, hora, local), `share_code`.
- Nunca aceita emails nem HTML do cliente.
- Lotes até 25 por invocação, concorrência 5, timeout por envio (10 s do helper), retry nos 5xx do Brevo (já no `_shared/brevo.ts`).
- Devolve `{ sent: number, failed: number, skipped: number }` e nunca lança por falha de um destinatário.
- Logs: `code`, `emailHash`, `requestId`, `inscricao_id` mascarado — sem PII.

### 6.2 Templates (fixos, PT/EN)

**`rsvp_request`**

- Assunto PT: `Confirme a sua presença — {evento}` (ASCII, sem acentos no subject, como no resto do projecto).
- Corpo: dados do evento + «Confirme até ao dia do evento» + dois botões.
- Rodapé: contacto `contato@conhecafarmacia.com` / WhatsApp (padrão dos emails existentes).
- Link: `https://conhecafarmacia.com/pt/confirmar-presenca?t=<token>`.

**`waitlist_promoted`**

- Assunto PT: `Abriu uma vaga — a sua presença esta confirmada`.
- Corpo: «Saiu uma vaga e o seu lugar está confirmado» + dados do evento + link para o comprovativo (`share_code`).
- Sem acção necessária; é informativo.

### 6.3 Token

- `HMAC-SHA256(secret, inscricao_id + '.' + exp)` em base64url, com `exp` = dia do evento + 2 dias.
- Segredo dedicado `RSVP_TOKEN_SECRET` (não reutilizar `EDGE_INTERNAL_KEY`).
- Comparação em tempo constante; token não contém email nem nome.
- Uso repetido permitido até expirar (respostas idempotentes); não é necessário nonce.

---

## 7. Admin — `/admin/inscritos`

- Filtro por estado: **Confirmadas** (default) · Lista de espera · Canceladas · Todas.
- Badge na linha: `Lista de espera` e `Confirmou presença` / `Não vai`.
- Coluna **Presença** com três estados (Pendente · Confirmou · Não vai) e ordenação da fila (posição = ordem de `created_at`).
- Botão **«Pedir confirmação de presença»** activo só com evento seleccionado; mostra contagem antes de enviar.
- Botão **«Reenviar aviso»** na linha do promovido cujo email falhou.
- Em cada evento, resumo: `X confirmadas · Y em espera · Z lugares livres`.
- Tudo com `requireAdmin()` e `logAudit`.

---

## 8. Segurança

| Risco | Mitigação |
|---|---|
| Endpoint público de resposta | Token HMAC com expiração; sem enumeração; resposta genérica a token inválido |
| Server Action sem autorização | `requireAdmin()` em todas; `aal2` garantido pelo layout protegido |
| Edge Function exposta | `x-internal-key` + `EXECUTE` revogado a `anon/authenticated` |
| PII em logs/URLs | Só `emailHash` e ids; emails mascarados na listagem |
| Duplicação de envios | `email_rsvp_enviado_em`, idempotência `X-Request-Id`, confirmação de reenvio |
| Corrida de promoção | `FOR UPDATE` no evento + `FOR UPDATE SKIP LOCKED` na fila; tudo na mesma transacção |
| Promoção sem email | Promoção é a fonte de verdade; falha de email não desfaz a vaga e fica registada |
| Abuso (cliques repetidos) | Idempotência por estado; rate limit por inscrição/IP |
| SQL manual / migrações | Trigger da 298 mantém-se como rede de segurança |

---

## 9. Casos-limite

- **Evento cheio com capacidade nula** → ilimitado: promoção só por `p_slots` pedido (no pedido de capacidade, promoção = número de lugares pedido).
- **Capacidade reduzida abaixo das confirmadas** (`p_force`) → não promove ninguém; fica documentado no retorno.
- **Inscrição já `confirmou`** e recebe novo pedido → envio permitido, resposta idempotente.
- **Cancelada** → não recebe pedidos nem promoções.
- **`compareceu = true`** → nunca é cancelada por «Não posso»; responde com erro de negócio `attended`.
- **Evento passado** → pedido de confirmação bloqueado no admin; link responde «já aconteceu».
- **Falha do Brevo a meio de um lote** → os restantes continuam; `failed` volta ao admin; reenvio manual por linha.
- **Duas promoções em paralelo** → `SKIP LOCKED` impede a mesma pessoa de ser promovida duas vezes.
- **Aumento de capacidade e cancelamento simultâneos** → ambos bloqueiam a linha do evento antes de contar.

---

## 10. Passos de implementação

| # | Passo | Ficheiros |
|---|---|---|
| 1 | Migração `306_rsvp_waitlist_promotion.sql` (colunas, índice, `promote_waitlist`, `set_presence`, alterações a `cancel_inscription` e `set_event_capacity`) | `supabase/migrations/` |
| 2 | Server Actions: `pedirConfirmacaoPresenca`, `responderPresenca`, `definirPresencaAdmin`, `reenviarAvisoPromocao` | `lib/actions/inscricoes-rsvp.js` (novo) |
| 3 | Token HMAC do link público | `lib/rsvp-token.js` (novo) |
| 3b | Helper de envio reutilizado por `content.js` e `account.js` | `lib/email-evento.js` (novo) |
| 4 | Edge Function `send-event-email` | `supabase/functions/send-event-email/` |
| 5 | Listagem admin: filtro por estado, badges, botões, resumo por evento | `components/admin/InscritosListPage.jsx`, `app/[lang]/admin/(protected)/inscritos/page.js`, `lib/actions/lists.js` |
| 6 | Página pública de resposta | `app/[lang]/(public)/confirmar-presenca/page.js` (+ client) |
| 7 | Traduções PT/EN e mensagens de erro | `lib/i18n` / ficheiros de traduções |

**Fora do meu alcance:** aplicar migrações na base de dados, `supabase functions deploy` e definir `RSVP_TOKEN_SECRET`. Entrego os ficheiros e o passo-a-passo; a execução é sua.

---

## 11. Verificação

- SQL: `confirmadas <= capacity` após cada caminho (inscrição, cancelamento, aumento, redução forçada).
- Promoção: cancelar 3 inscrições seguidas promove 3 pessoas por `created_at`, sem repetir nenhuma.
- Aumentar capacidade de 50 para 55 com 10 em espera promove exactamente 5.
- «Não posso» duas vezes não cancela duas vezes nem promove duas pessoas.
- Email: pedido enviado só a `confirmada`; `email_rsvp_enviado_em` preenchido; falha de Brevo não altera estados.
- Token expirado/inválido → página genérica; token de inscrição cancelada → erro de negócio.
- Admin sem `aal2` → redirect; `anon` → 401/403.
- Volume: 500 destinatários num pedido, sem duplicados e com `sent + failed = total`.

---

## 12. Riscos e não-objectivos

**Riscos**

- Envio de 500 emails numa única invocação: manter lotes de 25 e concorrência 5 para não bater no limite da Edge.
- Alterar `cancel_inscription` mexe no fluxo do participante com conta (`lib/actions/account.js`); testar os dois caminhos (token e conta).
- Novo estado em `inscricoes` obriga a rever contagens (dashboard, estatísticas, CSV) para não contar `lista_espera` como inscrito.
- `maskEmail` na listagem impede confirmar visualmente o destinatário; o admin vê o email mascarado e o comprovativo mostra o completo.

**Não-objectivos**

- Mostrar a posição na lista de espera ao público.
- Inscrição manual acima da capacidade (overbooking).
- SMS, WhatsApp ou push.
- Cron jobs / expiração automática de vagas (a promoção é definitiva).
- Reescrever os templates de email existentes.

---

## 13. Referências

- [`PLANO_INSCRICOES_CAPACIDADE.md`](./PLANO_INSCRICOES_CAPACIDADE.md) — invariante de capacidade, cancelamento e histórico.
- [`PADRAO_RESERVA_VAGA_PAGAMENTO.md`](./PADRAO_RESERVA_VAGA_PAGAMENTO.md) — eventos pagos (fora deste âmbito).
- Next.js — *Data security*: <https://nextjs.org/docs/app/guides/data-security>
- Next.js — *`after`*: <https://nextjs.org/docs/app/api-reference/functions/after>
- Supabase — *Securing your API*: <https://supabase.com/docs/guides/api/securing-your-api>
- PostgreSQL — *Explicit Locking* (`FOR UPDATE SKIP LOCKED`): <https://www.postgresql.org/docs/current/explicit-locking.html>
- Brevo — *Transactional email*: <https://developers.brevo.com/reference/sendtransacemail>
