# Bilhete Sinergia 2027 e presença na conta

**Projecto:** `conheca-farmacia-NEXT`
**Data:** 2026-12-11
**Âmbito:** identidade visual do comprovativo/bilhete de inscrição (modelo Sinergia Clínica 2027) e resposta de presença a partir de `conta.conhecafarmacia.com/perfil/eventos`.

---

## 1. Resumo

| Tema | Decisão |
|---|---|
| Modelo do bilhete | `docs/bilhete-sinergia-2027/bilhete-200x80-verde.html` (o principal no `LEIA-ME.md`); a variante clara não foi aplicada |
| Formato | 200 × 80 mm (2,5:1), canhoto verde + padrão + menta |
| Dados do bilhete | Lidos da BD a cada geração do PDF — alterações ao evento aparecem nos downloads seguintes |
| Presença na conta | «Vou comparecer» e «Não vou comparecer» em cada inscrição futura |
| «Não vou» | Cancela a inscrição, liberta a vaga, promove a lista de espera e envia o email de cancelamento (igual ao «Não posso» do email) |
| Âmbito | Inscrições confirmadas e em lista de espera; o histórico fica só de leitura |
| Prazo | Até ao dia do evento; «Não vou» é irreversível |
| Email | Só no «Não vou» (cancelamento); «Vou» não envia email |
| Base de dados | Migração `306_rsvp_waitlist_promotion.sql` já aplicada — sem migração nova |

---

## 2. Bilhete / comprovativo

### 2.1 Modelo

- Formato horizontal **200 × 80 mm**, desenhado a 1500 × 600 px.
- Fundo verde `#062A20`, gradiente `115deg` e padrão `public/images/sinergia_2027/padrao-email-1080x540.jpg`.
- Canhoto com logo branco, referência de 6 dígitos, QR para `/validar?ref=<ref>` e nota de validação.
- Corpo com selo «Inscrição confirmada», kicker, título do evento (última palavra em menta `#07DCA8`), caixas `05 FEV 2027`, hora, local, inscrito e emissão.
- Rodapé: «Comprovativo de inscrição · {título do evento}» e `conhecafarmacia.com`.
- PT/EN: os rótulos vêm do i18n; o QR e os campos são os mesmos.

### 2.2 Onde está aplicado

| Superfície | Ficheiro |
|---|---|
| PDF (gerador Satori → resvg → pdf-lib) | `lib/pdf/ComprovativoSatori.jsx`, `lib/pdf/buildPdf.js` |
| Página de sucesso da inscrição | `components/pages/InscricaoBilhete.jsx` |
| Modal «Ver comprovativo» do admin | `components/admin/ComprovativoModal.jsx` (reutiliza `InscricaoBilhete`) |
| Comprovativo público de validação `/validar` | `components/pages/ValidarBilhete.jsx` |
| Download em `/perfil/eventos` | link para `api/comprovativo/{id}/pdf?code={share_code}&lang={lang}` |
| CSS e impressão | `styles/globals.css` |

### 2.3 Ecrã e impressão

- O bilhete no ecrã usa um `.comprovativo-frame` com `container-type: inline-size`; as medidas são em `cqw`, pelo que o documento escala como um todo.
- Abaixo de 740 px (telemóvel e painel admin de 680 px) passa a canhoto em faixa horizontal e corpo por baixo, com tamanhos em px.
- Impressão: `@page comprovativo { size: 200mm 80mm; margin: 0 }`. O A4 landscape continua a ser o `@page` por omissão do resto do site.
- Em `/validar`, a impressão esconde o cabeçalho da página e imprime só o bilhete.

### 2.4 Dados sempre atuais

`app/api/comprovativo/[id]/pdf/route.js` tem `dynamic = 'force-dynamic'` e `cache-control: no-store`; a rota consulta `inscricoes` e `events` em cada pedido. Por isso:

- alterar data, hora, local ou título em `events` muda os **downloads seguintes**;
- um PDF já descarregado/impresso mantém os dados da altura em que foi gerado;
- o link da conta regenera o bilhete com os dados atuais.

O ecrã de sucesso recebe `events.date/time/location` no servidor (`/inscricao` e `/register` passaram a seleccionar e enviar esses campos).

---

## 3. Presença a partir da conta

### 3.1 Fluxo

```
/perfil/eventos
  → EventPresenceActions (cliente)
  → responderPresencaConta(id, 'sim' | 'nao')
      → sessão + email confirmado
      → inscrição carregada com service role
      → vínculo: user_id OU um dos emails da conta (inclui anteriores)
      → data do evento >= hoje
      → RPC set_presence(id, estado, actor, is_admin=false)
          sim  → presenca_estado = confirmou
          nao  → cancel_inscription
                   status = cancelada, presenca_estado = nao_vai
                   promote_waitlist(...) devolve promoted_ids
      → after(): email waitlist_promoted / send-cancellation-email
      → revalidatePath('/perfil/eventos')
```

- `set_presence` é `security definer` e só tem `EXECUTE` para `service_role`; o browser nunca a chama directamente.
- A Server Action volta a validar tudo — o `id` do formulário não é autorização.
- O email de cancelamento é agendado com `after()`; uma falha de email não desfaz o cancelamento nem a vaga.

### 3.2 Interface

- Cada inscrição futura mostra um selo de estado:
  - `Em lista de espera` — linha `status = 'lista_espera'`;
  - `Aguarda confirmação` / `Inscrição confirmada` — sem resposta;
  - `Presença confirmada` — `presenca_estado = 'confirmou'`;
  - histórico: `Compareceu` / `Já decorreu`.
- Acções:
  - confirmadas: **Vou comparecer** (se ainda não confirmou) e **Não vou comparecer**;
  - lista de espera: **Sair da lista de espera**;
  - eventos passados/arquivados: sem botões.
- «Não vou comparecer» pede confirmação nativa (`window.confirm`) antes de cancelar.
- O botão «Cancelar» que existia nesta lista foi substituído por «Não vou comparecer» — fazia a mesma operação e duplicava a acção.

### 3.3 Ficheiros

| Ficheiro | Alteração |
|---|---|
| `lib/actions/account.js` | Nova `responderPresencaConta`; helpers `hojeISO` e `agendarEmailCancelamento` (reutilizado pelo cancelamento existente) |
| `components/account/EventPresenceActions.jsx` | Novo componente cliente com botões, confirmação e erros |
| `app/(identidade)/perfil/eventos/page.js` | Lê `presenca_estado`, mostra o estado, esconde o comprovativo de quem está em espera e usa as novas acções |
| `styles/conta.css` | `.conta-presence` e `.conta-presence-error` |
| `public/i18n/pt.json` / `en.json` | 13 chaves novas em `account.events` |

### 3.4 Base de dados

A migração `306_rsvp_waitlist_promotion.sql` já estava aplicada. Confirmado por consulta directa:

- colunas `presenca_estado`, `presenca_confirmada_em`, `email_rsvp_enviado_em`, `promovida_em`;
- funções `set_presence`, `promote_waitlist`, `cancel_inscription`.

Estados de `presenca_estado`: `pendente | confirmou | nao_vai`. `compareceu` continua a ser presença real (certificado) e não é tocado por estas acções.

### 3.5 Casos-limite

- **Já cancelada** → erro «Esta inscrição já não está ativa».
- **Evento passado** → erro «O evento já decorreu»; os botões nem aparecem nas linhas passadas.
- **Lista de espera** → só pode sair; «Vou comparecer» não é oferecido (a RPC devolveria `not_confirmed`).
- **Sem `share_code`** → o botão do comprovativo não aparece, mas a presença continua disponível.
- **Duplo clique** → `useTransition` desactiva os botões durante o pedido; a RPC é idempotente por estado.
- **Admin altera a capacidade** → a promoção continua a ser feita pela RPC `promote_waitlist` na mesma transacção.

### 3.6 Segurança

| Risco | Mitigação |
|---|---|
| Resposta por id adivinhado | Sessão válida + email confirmado + vínculo `user_id`/emails da conta |
| Chamada directa à RPC | `EXECUTE` revogado a `anon`/`authenticated`; só `service_role` |
| «Não vou» acidental | Confirmação nativa antes do pedido; acção irreversível |
| PII | Sem email nem nome em logs; o servidor não devolve dados de outras contas |
| Corrida com a lista de espera | `promote_waitlist` bloqueia a linha do evento e usa `SKIP LOCKED` |

---

## 4. Verificação feita

- Sintaxe dos ficheiros alterados validada com `@babel/parser` (JSX incluído).
- `pt.json` e `en.json` continuam JSON válido, com as 13 chaves novas em `account.events`.
- Colunas e RPCs da migração 306 confirmadas na base de dados via Management API.
- Edge Functions `send-event-email`, `send-cancellation-email` e `send-inscription-email` estão `ACTIVE`, com deploy de 2026-12-11 11:14 (hora local), posterior à última alteração dos ficheiros (11:10) — não foi necessário redeploy.

### 4.1 Incidente de produção — PDF a 404

Depois do deploy, o download do comprovativo passou a responder 404 (`Not found`) em produção, apesar de a rota casar (`X-Matched-Path: /api/comprovativo/[id]/pdf`). Os logs de runtime deram duas causas, por esta ordem:

```
1) [comprovativo-pdf] generation failed: ENOENT: no such file or directory,
     open '/var/task/public/images/sinergia_2027/padrao-email-1080x540.jpg'
2) [comprovativo-pdf] generation failed: Expected <div> to have explicit
     "display: flex" … if it has more than one child node.
```

**Causa 1 — ficheiro nunca versionado.** `public/images/sinergia_2027/` estava `untracked`: o padrão existia em disco mas nunca chegou ao repositório nem ao deploy. O 404 da rota escondeu o erro, porque o `catch` devolve o mesmo «Not found» de código inválido.

**Causa 2 — nó inválido para o Satori.** O rodapé do bilhete tinha um `<div>` com dois filhos de texto (rótulo + título do evento) sem `display: flex`, o que o Satori recusa. Passou a um único template literal.

```jsx
// antes
<div>
  {en ? 'Registration receipt' : 'Comprovativo de inscrição'}
  {eventTitle ? ` · ${eventTitle}` : ''}
</div>

// depois
<div>{`${en ? 'Registration receipt' : 'Comprovativo de inscrição'}${eventTitle ? ` · ${eventTitle}` : ''}`}</div>
```

**Nota sobre tracing:** tentou-se `outputFileTracingIncludes` em `next.config.mjs` (`/app/api/comprovativo/[id]/pdf`) para incluir `public/` no bundle da função. **Não tem efeito:** o build usa Turbopack e essa opção é ignorada nesse modo em Next 16 ([next.js#97450](https://github.com/vercel/next.js/issues/97450)). A config ficou revertida; as fontes e o logo já estavam no bundle (referenciados noutros pontos), e o padrão passou a existir por estar versionado.

**Não feito:** build, testes E2E e verificação visual no browser (pedido expresso para não correr build). Os percursos de clique em `/perfil/eventos` ainda não foram exercitados.

### Nota sobre as CLIs

O wrapper npm do Supabase (`supabase --version`) fica pendurado neste ambiente, aparentemente à espera do download do binário. A verificação e a consulta à base de dados foram feitas pela **Management API** com o access token fornecido, sem imprimir o token. O ficheiro temporário com o token foi apagado no fim.

---

## 5. Próximos passos sugeridos

1. Abrir `/perfil/eventos` com uma conta com inscrição confirmada e testar «Vou comparecer» → «Não vou comparecer».
2. Testar uma conta em lista de espera e confirmar a promoção da pessoa seguinte.
3. Verificar o bilhete impresso (200 × 80 mm) e o PDF gerado após alterar a data do evento.
