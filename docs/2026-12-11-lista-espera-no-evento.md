# Lista de espera na página do evento — pop-up e guardas

**Projecto:** `conheca-farmacia-NEXT`
**Data:** 2026-12-11
**Âmbito:** entrada na lista de espera a partir da página do evento, com pop-up de dados, e correcção das guardas da RPC `join_waitlist`.
**Base:** `docs/PLANO_LISTA_ESPERA_CONFIRMACAO.md` (plano do RSVP e da promoção), migrações `295`–`306`.

---

## 1. O que mudou e porquê

Antes, com o evento cheio, o botão da página do evento era um `<button disabled>` («Evento Completo»). A lista de espera só existia em `/inscricao?eventoId=…`, uma página que ninguém alcançava pelo site e cujo formulário ficava com `pointer-events: none` — o botão «Entrar na lista de espera» validava um formulário inacessível. Resultado: quem via o evento cheio não tinha caminho para a fila.

Agora:

1. **Página do evento cheia** → botão «Entrar na lista de espera» abre um pop-up (sheet em mobile, modal em desktop) com os campos obrigatórios.
2. **Sessão iniciada** → o pop-up abre pré-preenchido com os dados de inscrição guardados na conta.
3. **RPC com guardas** → a fila só aceita eventos publicados, por acontecer, com inscrições abertas e **realmente cheios**; há vagas livres devolve `not_full`.
4. **Email de confirmação** → entrar na fila gera um email informativo (novo `kind = waitlist_joined`), para a pessoa ter registo do pedido.
5. **`/inscricao` deixa de ser um beco sem saída** → com o evento cheio o formulário continua editável (só o submit é desativado), para quem chega pelo link directo conseguir usar o botão de espera.
6. **Lotação fresca na página de detalhe** → a contagem do servidor deixou de estar em `unstable_cache` de 1 h e o polling faz o primeiro fetch ao montar, não 30 s depois (ver §5).
7. **Admin** → o filtro de evento mostra quantas pessoas estão em espera e a fila ordenada por chegada tem a posição de cada pessoa (ver §6).
8. **Fundo dos pop-ups** → os dois pop-ups usavam `bg-card`, que não existe no tema Tailwind v4 (`--color-card` não está definido); o painel ficava transparente e mostrava o desfoque do overlay. Passaram a `bg-brand-card` (`WaitlistModal` e `InscricaoContaNudge`).

---

## 2. Fluxo público

```
/[lang]/eventos/[slug]  (force-dynamic)
  → getEventInscriptionCount(event.id)
  → isFull = capacity && count >= capacity
  → se isFull: getInscricaoPrefill()  (só aqui; evita getUser() em todas as visitas)
  → <RegistrationButton isFull …>
        botão «Entrar na lista de espera»  (já não é disabled)
        → <WaitlistModal open …>
             campos: nome, email, telefone, faixa etária, profissão
             (consentimento do responsável se menor-18)
             useCapacityPolling continua a correr no botão-pai:
               • vaga abriu → o pop-up troca o formulário por «Inscrever-me agora»
             submeter → joinWaitlist() → apiJoinWaitlist() → RPC join_waitlist
  → sucesso: «Pedido registado» + email waitlist_joined (after())
```

O `useCapacityPolling` já existente no `RegistrationButton` faz o pop-up reagir à capacidade sem um segundo poller. Um evento que fica cheio depois de a página abrir passa a mostrar o botão de espera sem refresh.

---

## 3. Ficheiros

| Ficheiro | Alteração |
|---|---|
| `components/content/WaitlistModal.jsx` | **novo** — pop-up com validação (`validateField`), estados idle/submitting/success/error, aviso «abriu uma vaga», `role="dialog"`, Escape, bloqueio de scroll e foco no primeiro campo |
| `components/content/RegistrationButton.jsx` | evento cheio abre o pop-up; novas props `eventoSlug`, `eventTitle`, `prefill`; remove o botão `disabled` |
| `app/[lang]/(public)/eventos/[slug]/page.js` | lê `getInscricaoPrefill()` apenas quando `isFull` e passa slug/título/prefill ao botão |
| `lib/inscricao-prefill.js` | **novo** — helper de servidor com o prefill da sessão, reutilizado pela página de inscrição e pela página do evento |
| `app/[lang]/(public)/inscricao/page.js` | passa a usar o helper (sem duplicar a leitura de `user_metadata.inscricao`) |
| `components/pages/InscricaoPageClient.jsx` | formulário deixa de ficar com `pointer-events: none` quando cheio; mensagens da espera passam a i18n e mapeiam os novos códigos |
| `lib/actions/inscription.js` | `apiJoinWaitlist` devolve `emailSent` implícito ao enviar `waitlist_joined` em `after()`; procura o id da linha inserida (a Edge só recebe ids, nunca emails) |
| `lib/email-evento.js` | `kind` passa a incluir `waitlist_joined` |
| `supabase/functions/send-event-email/index.ts` | novo template `waitlist_joined`; cada `kind` exige o estado certo (`confirmada` vs `lista_espera`) |
| `supabase/migrations/307_join_waitlist_guards.sql` | **novo** — `join_waitlist` com guardas de capacidade, data e inscrições fechadas |
| `public/i18n/pt.json`, `public/i18n/en.json` | novo namespace `lista_espera` (22 chaves) |

---

## 4. Contratos

### 4.1 RPC `join_waitlist` (migração 307)

Mantém a assinatura `(uuid, text, jsonb) returns text` e os códigos existentes. Novos códigos:

| Código | Quando |
|---|---|
| `not_full` | `capacity` não nula e `confirmadas < capacity` — há vagas, deve inscrever-se |
| `event_started` | `events.date < current_date` |
| `registration_closed` | `events.registration_enabled = false` |
| `event_not_found` | inexistente, não publicado ou arquivado (como antes) |
| `duplicate` | já existe inscrição confirmada ou pedido de espera activo |

Tudo dentro do mesmo `for update` na linha do evento: a contagem de confirmadas, a verificação de duplicados e o insert são atómicos. `capacity = null` continua a significar vagas ilimitadas (nunca cheio).

### 4.2 Server Action `apiJoinWaitlist`

Continua a validar com `inscriptionFormSchema` e a recusar `registration_closed` e rate limit antes da RPC (defesa em profundidade). Em sucesso:

- regista a tentativa em `log_inscription_attempt`;
- procura a inscrição criada (`status = 'lista_espera'`) e agenda `enviarEmailEvento('waitlist_joined', [{ id }])` com `after()`;
- devolve `{ success: true }`. Uma falha de email fica no log e **não** desfaz o pedido.

### 4.3 Edge `send-event-email`

`kind: 'rsvp_request' | 'waitlist_promoted' | 'waitlist_joined'`.

- `rsvp_request` / `waitlist_promoted` → só linhas `status = 'confirmada'`.
- `waitlist_joined` → só linhas `status = 'lista_espera'`.
- Template novo: selo «Lista de espera», dados do evento, botão para a página do evento e nota de que a promoção é automática. Assunto `Lista de espera - {evento}`.
- `tags: [kind]` e o resto do contrato (lotes de 25, `x-internal-key`, ids em vez de emails, sem PII nos logs) mantém-se.

---

## 5. Lotação desactualizada na página do evento

Sintoma: `/eventos` já mostrava «Completo», mas `/eventos/[slug]` continuava a mostrar vagas e o botão «Inscrever-me» durante ~30 s.

Duas causas somadas:

1. `getEventInscriptionCount` estava em `unstable_cache` com `revalidate: 3600`. A página é `force-dynamic`, mas o número vinha do cache de 1 h — e a contagem incluía inscrições canceladas/lista de espera.
2. `useCapacityPolling` só agendava o primeiro fetch para 30 s depois de montar. Nesse intervalo o `initialCount` do servidor era a única verdade.

Correcções:

| Ficheiro | Alteração |
|---|---|
| `lib/api/events.js` | `getEventInscriptionCount` passou a função sem cache, a contar só `status = 'confirmada'` |
| `hooks/useCapacityPolling.js` | primeiro fetch num timeout de 0 ao montar, antes do intervalo de 30 s |
| `app/api/events/[id]/capacity/route.js` | `s-maxage=5, stale-while-revalidate=10` (era 10/30) |

A página continua `force-dynamic` e a rota pública mantém cache curto para não levar um `count` por visitante a cada poll. O custo é um `count` `head` por render da página de detalhe.

## 6. Admin — lista de espera por evento

`/admin/inscritos` já tinha filtro por estado e lia a fila por `created_at`, mas a posição só aparecia como prefixo e sem garantia de evento escolhido. Agora:

- o selector de evento mostra `Título — N em espera` (`getWaitlistPorEvento`, uma query só com `evento_id`);
- o botão **«Ver lista de espera (N)»**, ao lado do CSV, aplica `estado=lista_espera` e volta à página 1; fica desactivado sem evento, sem fila ou quando a fila já está aberta;
- com evento escolhido e sem busca, cada linha mostra `1º`, `2º`, … — calculado pelo `range` da página sobre `order by created_at, id`, portanto é a posição real na fila e não o índice de um subconjunto;
- sem evento, o filtro de espera avisa «Escolha um evento para ver a posição de cada pessoa na fila» (ordens de eventos diferentes não são comparáveis);
- no telemóvel a posição aparece no título do cartão.

`getInscricoesAdmin` passou a ordenar também por `id`, para `created_at` iguais não trocarem a posição entre páginas.

## 7. Traduções

Namespace novo `lista_espera` em PT e EN: `cta`, `full_notice`, `title`, `intro`, `submit`, `submitting`, `close`, `cancel`, `required_note`, `success_title`, `success_message`, `success_done`, `spot_opened_title`, `spot_opened_message`, `spot_opened_cta` e seis erros (`duplicate`, `not_full`, `event_started`, `registration_closed`, `rate_limited`, `validation_failed`) + `error_generic`.

As etiquetas dos campos são reaproveitadas de `inscricao.*` — não há duplicação de textos.

---

## 8. Activação

| Passo | Estado |
|---|---|
| Migração `307_join_waitlist_guards.sql` no projecto `tbqsazriorqzexjwhekw` | **aplicada a 2026-12-11** pela Management API; `join_waitlist` já contém `not_full`, `event_started` e `registration_closed`, `SECURITY DEFINER`, `EXECUTE` só para `service_role` |
| Migração `306_rsvp_waitlist_promotion.sql` | já estava aplicada (colunas `presenca_estado`/`promovida_em` e `promote_waitlist` existem) |
| `send-event-email` (Edge) | **publicada a 2026-12-11** — versão 6, `verify_jwt = false`, template `waitlist_joined` activo. Sem `x-internal-key` responde 401. O deploy exigiu `[inbucket]` → `[local_smtp]` no `supabase/config.toml` (CLI v3 recusa a chave antiga). |
| `EDGE_INTERNAL_KEY` no Next e na Edge | já era requisito do envio actual; confirmar que existe nos dois lados |

Testes da migração em transacção revertida: evento passado → `event_started`; evento cheio → `ok` (1 linha, revertida); repetido → `duplicate`; uuid inexistente → `event_not_found`; evento com capacidade aumentada → `not_full`; sem resíduos `teste-307-*` na tabela.

---

## 9. Verificação

### Automática

```bash
npx --no-install eslint components/content/WaitlistModal.jsx \
  components/content/RegistrationButton.jsx \
  components/pages/InscricaoPageClient.jsx \
  lib/actions/inscription.js lib/inscricao-prefill.js \
  app/[lang]/\(public\)/eventos/\[slug\]/page.js \
  app/[lang]/\(public\)/inscricao/page.js
```

### Manual (depois da migração)

| Cenário | Esperado |
|---|---|
| Evento cheio, sem sessão | botão de espera abre pop-up vazio; submeter cria linha `lista_espera` e envia email |
| Evento cheio, com sessão | pop-up abre com nome/email/telefone/profissão preenchidos |
| Evento com 1 vaga livre | RPC devolve `not_full`; pop-up mostra «Afinal ainda há vagas» |
| Evento de ontem | `event_started` |
| Inscrições fechadas no admin | `registration_closed`; o botão já não aparece, mas o link directo não entra na fila |
| Email repetido | `duplicate`, sem segunda linha |
| Vaga aberta com o pop-up aberto | troca para «Abriu uma vaga → Inscrever-me agora» |
| `/inscricao?eventoId=…` de evento cheio | formulário editável, submit desativado, botão de espera funcional e erros visíveis |
| Mobile | pop-up sobe do fundo, com scroll interno e sem tapar o botão de fechar |

---

## 10. Riscos e não-objectivos

- **Duplicação de caminhos** — a lista de espera continua acessível por `/inscricao`; o pop-up é a via principal, não a única. Não se redirecciona a página para não quebrar links antigos.
- **Promoção continua a ser feita pela RPC** (`promote_waitlist`), por ordem de chegada; este trabalho não mostrou a posição na fila nem alterou a promoção.
- **Sem captcha** — mantém-se o rate limit por email/IP e o honeypot da inscrição não se aplica ao pop-up (não há campo oculto). Abuso continua limitado pela RPC e pelo `check_rate_limit` da inscrição.
- **Fora do âmbito:** SMS/WhatsApp, mostrar a posição na fila, expiração automática de vagas e reescrita dos emails existentes.
