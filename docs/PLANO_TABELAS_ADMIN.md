# Plano — tabelas do painel (padrão único, sem exceção)

Modelo aprovado: `_temp/design-demos/tabelas-admin.html`
**Estado (2026-12-12):** Fase 0 concluída (Artigos e Eventos).
Fase 1 concluída em todos os 12 ecrãs: Científicos, Entrevistas, Guias (3 tabelas
numa caixa com separadores), Protocolos (2 tabelas), Classes, Flashcards (decks e
cartões), Competições, ranking da Competição e Turmas.
Inscritos também migrado, com seleção, barra de presenças e ação em lote.

Fase 2 (catálogo clínico) concluída: `DrugAdminTable` (Interações e Fármacos,
com as formas dentro da linha a funcionar), `InteractionAdminTable` (Interações
e Pares), `DimensoesAdminPage`, `AlvosAdminPage` e `DrugTargetRolesAdminPage`.
Cartões de números passam a usar `components/admin/KpiCards.jsx`.

Fase 4 (taxonomias e legais) concluída: Categorias de entrevistas, Categorias
científicas, Escolas, Quiz (as estatísticas deixaram de usar Tailwind), Traduções
(moldura e linhas do padrão) e Termos/Privacidade.
Nota: Termos e Privacidade não são tabelas — são índices de documento
(`.admin-doc`). Ficaram com o menu `⋯` partilhado e sem o bloco `<style>`
que só falava de `.admin-table`.

Fase 3 (pessoas) concluída: Inscritos (já antes) e Subscritores
(`SubscribersTable`, agora caixa única com separadores e seleção no modo manual).

Guia visual: `_temp/design-demos/_shot-artigos.png` (as restantes capturas foram tentadas, mas o Chrome do ambiente não as escreveu)

O modelo mostra as quatro páginas: Artigos, Eventos, Newsletter e Interações.
Este plano leva o mesmo desenho às **29 tabelas** do painel e às duas do Dashboard.

---

## 1. O que muda, em sete regras

1. **Uma caixa por lista.** Tudo vive dentro de `.admin-sheet`: cabeçalho, pesquisa, separadores, ordenação, linhas e paginação. Filtros deixam de flutuar por cima de cartões separados.
2. **Zero cartões de números nas listas.** Os 3–4 cartões coloridos do topo passam a uma linha de factos no cabeçalho da página: `128 artigos · 96 publicados · 18 rascunhos · 14 arquivados`. Os cartões ficam só no Dashboard.
3. **Sem tabela dentro de tabela.** Uma régua sob o cabeçalho das colunas e um filete entre linhas. Nunca riscos verticais, nunca caixas por célula, nunca sombra no cartão.
4. **Duas linhas por registo, no máximo.** Título na primeira; autor, data e leitura na segunda, em cinza. As colunas ficam para o que se compara: data, tipo, vistas, estado.
5. **Estado é ponto + palavra.** Verde = publicado, âmbar = rascunho, cinza = arquivado, vermelho = grave. Só o ponto tem cor; a palavra fica cinza. Acaba o mar de pílulas cheias.
6. **Três tons de botão.** Um sólido por página (`Novo …`). Contorno para o resto. Vermelho em texto, só para eliminar. Saem o amarelo, o roxo e o laranja dos botões de ação.
7. **Uma ação + menu.** Por linha: `Editar` em texto e `⋯` com o resto (ver, arquivar, restaurar, eliminar). No telemóvel, `Editar` fica em botão de contorno e o `⋯` ao lado.

**Telemóvel:** o mesmo markup, sem lista paralela. Abaixo de 768 px, cada linha vira ficha: título em cima, campos em duas colunas com o rótulo pequeno por cima do valor, ações no fundo. A ordem dos campos é a mesma do desktop.

**Acessibilidade:** mantém-se `<table>`, `<thead>`, `<tbody>`, `<tr>`, `<td>`. O aspeto de grelha vem do CSS (`display:grid` nas linhas, `data-label` nas células). Os `<div>` do modelo são só para a maquete — não passam para o código.

---

## 2. Peças novas

### CSS — `styles/admin/admin.css`

Um bloco novo no fim do ficheiro, com o comentário `/* ===== TABELA (padrão único) ===== */`.
Fica no mesmo ficheiro porque `admin.css` é importado em três sítios (`(protected)/layout.js`, `(admin)/layout.js`, `admin/2fa/page.js`); um ficheiro novo obrigava a mexer nos três.

Classes: `.admin-sheet`, `.admin-sheet-head`, `.admin-sheet-tools`, `.admin-sheet-search`, `.admin-sheet-tabs`, `.admin-sheet-tab`, `.admin-sheet-bar`, `.admin-sheet-count`, `.admin-sheet-letters`, `.admin-dt`, `.admin-dt-head`, `.admin-dt-row`, `.admin-dt-main`, `.admin-dt-title`, `.admin-dt-meta`, `.admin-dt-cell`, `.admin-st`, `.admin-dt-actions`, `.admin-rowmenu`, `.admin-sheet-foot`, `.admin-pager`.

`.admin-table`, `.admin-list-filters` e os cartões de estatística das listas ficam como **alias temporário** até à Fase 6, para a migração poder ser feita ecrã a ecrã sem partir nada.

### Componentes — `components/admin/AdminTable.jsx`

Sem estado, para poder ser usado em Server e Client Components:

- `Sheet`, `SheetHead`, `SheetTools`, `SheetSearch`
- `SheetTabs` (só apresentação; o estado do filtro continua na página)
- `SheetBar`, `SheetLetters`, `SheetFoot`, `SheetEmpty`
- `StatusDot` (`published | draft | archived | danger | warning`)
- `RowActions` (Editar + menu)
- `Lotacao` — a barra fina da coluna «Inscrições» do modelo. Usada em Eventos, Inscritos e no cartão de eventos do Dashboard.

### Interação — `components/admin/RowMenu.jsx`

Client Component pequeno: `<details>` no telemóvel, popover com fecho ao clicar fora no desktop. É a única peça com JavaScript.

### O que se apaga

- `MobileCards / MobileCard / MobileCardHead / MobileStats / MobileDetails / MobileMenu` deixam de ser usados **nas tabelas**. `AdminMobileList.jsx` fica apenas para listas que não são tabelas (separadores do FAQ).
- `.admin-stats-grid` sai das páginas de lista (fica no Dashboard).
- `.admin-list-filters`, `.admin-filters`, `.admin-table`, `.admin-table-wrapper`, `.admin-actions`, `.admin-badge-archived` saem na Fase 6, depois da última migração.

---

## 3. Inventário — todos os ecrãs, sem exceção

| # | Ecrã | Ficheiro | Colunas da tabela | Separadores / filtros | Nota |
|---|------|----------|-------------------|----------------------|------|
| 1 | Artigos | `ArtigosListPage.jsx` | Título (autor · data · leitura) · Categoria · Estado · Vistas · Ações | Todos · Publicados · Rascunhos · Arquivados | Piloto. «Vistas» vem do AnalyticsCard |
| 2 | Eventos | `EventosListPage.jsx` | Evento · Data · Tipo · **Inscrições (barra)** · Estado · Ações | Todos · Próximos · Realizados · Rascunhos | Funde os filtros «estado» + «tempo». A barra `Lotacao` nasce aqui |
| 3 | Científicos | `ScientificAdminListPage.jsx` | Título · Categoria · Estado · Data · Ações | Todos · Publicados · Rascunhos · Arquivados | — |
| 4 | Entrevistas | `InterviewsListPage.jsx` | Título (entrevistado) · Categoria · Vistas · Data · Estado · Ações | Todos · Publicados · Rascunhos · Arquivados | 7 colunas → 6 |
| 5 | Guias — disciplinas | `GuidesAdminPage.jsx` | Nome · Slug · Estado · Disciplinas · Ordem · Ações | Um sheet com três separadores: Disciplinas · Universidades · Escolas | — |
| 6 | Guias — universidades | idem | Nome · Fase · Estado · Livros · Recursos · Ações | idem | Slug para o subtítulo |
| 7 | Guias — escolas | idem | Nome · Cidade · Tipo · Estado · Links · Ações | idem | — |
| 8 | Protocolos — categorias | `ProtocolsAdminPage.jsx` | Nome · Slug · Estado · Protocolos · Ações | Um sheet com dois separadores: Categorias · Protocolos | A cor passa a amostra de 14 px junto ao nome |
| 9 | Protocolos — lista | idem | Título · Categoria · Passos · Estado · Ordem · Ações | idem | — |
| 10 | Classes | `ClassesAdminPage.jsx` | Nome · ATC · Fármacos · Estado · Ações | — | — |
| 11 | Flashcards — decks | `FlashcardsListPage.jsx` | Deck · ATC · Cartões · Estado · Ações | — | — |
| 12 | Flashcards — cartões | `FlashcardDeckDetailPage.jsx` | Frente (tipo · verso) · Estado · Ações | — | — |
| 13 | Competições | `CompetitionsAdminPage.jsx` | Nome · Código · Estado · Participantes · Criada · Ações | — | — |
| 14 | Competição — ranking | `CompetitionDetailPage.jsx` | # · Aluno (turma · escola) · Pontos · Precisão · Streak | — | Medalhas ficam |
| 15 | Competição — turmas | `CompetitionClassesAdminPage.jsx` | Turma · Escola · Ano · Estado · Ações | — | — |
| 16 | Interações — fármacos | `InteracoesAdminPage.jsx` + `DrugAdminTable.jsx` | Fármaco (nome EN) · Classe · ATC · Pares · Estado · Ações | Um sheet com dois separadores: Fármacos · Interações. Índice A–Z nos fármacos | Traduz o modelo aprovado. `FarmacosAdminPage.jsx` usa o mesmo componente sem limite |
| 17 | Interações — pares | `InteractionAdminTable.jsx` | Par (nota) · Severidade · Estado · Atualizado · Ações | Severidade: todas · grave · moderada · menor | `ParesAdminPage.jsx` usa o mesmo componente em modo completo |
| 18 | Dimensões — gravidez | `DimensoesAdminPage.jsx` | Fármaco · Categoria · Risco · Estado · Ações | Um sheet com dois separadores: Gravidez · Alimentos e condições | — |
| 19 | Dimensões — alimentos e condições | idem | Fármaco · Alimento ou Condição · Severidade · Estado · Ações | idem | O rótulo da coluna muda com o separador |
| 20 | Alvos moleculares | `AlvosAdminPage.jsx` | Nome · Tipo · Slug · Estado · Ações | — | Aliases vão para o subtítulo |
| 21 | Fármaco ↔ Alvo | `DrugTargetRolesAdminPage.jsx` | Fármaco · Alvo · Papel · Fonte · Estado · Ações | — | — |
| 22 | Inscritos | `InscritosListPage.jsx` | ☑ · Nome (email) · Evento · Inscrição · Compareceu · Presença · Ações | Todos · Confirmadas · Lista de espera · Não vão | O ecrã mais difícil: 8 colunas → 6, seleção múltipla e ação em lote. A barra `Lotacao` mostra presenças |
| 23 | Subscritores | `SubscribersTable.jsx` | ☑ · Email (alertas recebidos) · Estado · Desde · Ações | Todos · Ativos · Cancelados | O modo de envio passa a `SheetBar` |
| 24 | Termos | `TermosAdminPage.jsx` | Secção · Nível · Estado · Ordem · Ações | — | — |
| 25 | Privacidade | `PrivacyAdminPage.jsx` | Secção · Nível · Estado · Ordem · Ações | — | — |
| 26 | Categorias de entrevistas | `InterviewCategoriesAdminPage.jsx` | Nome · Slug · Cor · Ordem · Ações | — | — |
| 27 | Categorias científicas | `ScientificCategoriesAdminPage.jsx` | Nome PT · Nome EN · Slug · Cor · Ordem · Ações | — | O nome EN vai para o subtítulo |
| 28 | Escolas | `SchoolsAdminPage.jsx` | Nome · Localização · Estado · Ações | — | Slug para o subtítulo |
| 29 | Quiz — estatísticas | `QuizStatsPage.jsx` | Data · Modo · Fonte · Acerto | — | Único ecrã com Tailwind em vez de `.admin-table` — converter |
| 30 | Traduções | `traducoes/BulkTranslateClient.jsx` | Lista por entidade (artigo · evento · live) | Artigo · Evento · Live | Não é tabela: recebe a moldura `.admin-sheet` e as linhas, para não destoar |

**Fora do âmbito de tabela, mas alinhados na mesma passagem**

- **FAQ** (`FAQAdminPage.jsx`): layout de documento (separadores + perguntas). Não tem tabela. Só se alinham filetes, tipografia e botões.
- **Feedback** (`FeedbackAdminPage.jsx`): cartões, sem tabela. Mantém-se; herda só os botões novos.
- **Dashboard** (`page.js`, `AnalyticsCard.jsx`, `ActivityTimeline.jsx`): as duas tabelas do dashboard passam às mesmas linhas e ao mesmo estado. Os cartões de números ficam aqui — é o único sítio onde fazem sentido.

---

## 4. Fases

Cada fase fecha com o mesmo controlo: `npx eslint` nos ficheiros tocados, uma revisão visual nos dois temas, e uma passagem a 390 px. Sem `npm run build` sem pedido.

### Fase 0 — Base e piloto (1 sessão)
- Bloco CSS novo em `styles/admin/admin.css`.
- `components/admin/AdminTable.jsx` + `components/admin/RowMenu.jsx`.
- Migrar **Artigos** (#1) e **Eventos** (#2) — os dois ecrãs do modelo aprovado.
- Confirmar que a barra `Lotacao` se comporta com `capacity` nula e com `inscritos > capacity`.

### Fase 1 — Conteúdo editorial (2 sessões)
#3 Científicos, #4 Entrevistas, #5–7 Guias, #8–9 Protocolos, #10 Classes, #11–12 Flashcards, #13–15 Competições.
Risco: Guias tem três tabelas na mesma página; Protocolos, duas. Resolver com separadores dentro do mesmo sheet.
Remover os cartões de números de cada uma destas páginas; os totais passam para a linha de factos.

### Fase 2 — Catálogo clínico (2 sessões)
#16–17 Interações (o modelo já está feito, e serve Fármacos e Pares), #18–19 Dimensões, #20 Alvos, #21 Fármaco ↔ Alvo.
Risco: `DrugAdminTable` abre formulários dentro da tabela (`InlineProfileForm`, `InlinePharmacologyForm`). A linha expandida tem de continuar a funcionar com a grelha nova — testar antes de converter as outras.

### Fase 3 — Pessoas (1–2 sessões)
#22 Inscritos e #23 Subscritores.
Inscritos: seleção múltipla, ação em lote («pedir confirmação»), paginação vinda do servidor e contagem de presenças. Fazer por último dentro da fase.
Subscritores: manter os checkboxes só no modo manual, como hoje.

### Fase 4 — Taxonomias e legais (1 sessão)
#24 Termos, #25 Privacidade, #26–27 Categorias, #28 Escolas, #29 Quiz, #30 Traduções.
Ecrãs pequenos, tabelas de 4–5 colunas. Servem para apanhar arestas do CSS sem risco.

### Fase 5 — Restos do dashboard (1 sessão) — **não avança (decisão 2026-12-12)**
O dashboard fica como está. A maquete com o antes/depois está em
`_temp/design-demos/dashboard-fase5.html`, só para consulta.

`AnalyticsCard` e `ActivityTimeline` com as mesmas linhas e o mesmo estado. Cabeçalho do Dashboard com a linha de factos.

### Fase 6 — Limpeza (meia sessão) — **concluída 2026-12-12**
Removidos 34 blocos do CSS antigo (`admin-table*`, `admin-list-filters`,
`admin-filters*`, `admin-actions`, `admin-desktop-only`, `admin-mobile-only`,
`admin-badge-archived`, `admin-stat-card-actions|btn`). Nenhum ficheiro de
código usa estas classes. O que o dashboard usa ficou intacto.
A linha expandida passou a `admin-dt-expanded` (perfil, farmacologia, fonte).

- Apagar `.admin-table`, `.admin-list-filters`, `.admin-filters*`, `.admin-table-wrapper`, `.admin-dashboard-card` (nas listas) e os cartões de estatística das listas.
- Apagar `MobileCards` dos imports das tabelas.
- Procurar sobras: `grep -rn "admin-table\|admin-list-filters\|admin-mcard" components app | grep -v AdminMobileList`.

---

## 5. Regras que não podem quebrar

- **RBAC**: `Arquivar` (admin+), `Restaurar` e `Eliminar` (só superadmin) continuam a decidir-se por `currentUserRole`, no menu `⋯`.
- **Arquivados**: continuam escondidos em «Todos» e visíveis no separador «Arquivados».
- **Confirmações**: `ConfirmModal` mantém-se para arquivar e eliminar; o texto e a variante não mudam.
- **Sem `<Link>` no `⋯`**: o menu tem de fechar ao navegar.
- **i18n**: os rótulos novos entram em `public/i18n/{pt,en}.json` (`admin_table.*`), com PT e EN. Não escrever texto só em português dentro de componentes partilhados.
- **Server Components**: `AdminTable.jsx` não pode ter `'use client'`. Só `RowMenu` é cliente.
- **Peso**: o padrão não pode acrescentar um pedido de dados. As colunas novas (ex.: vistas em Artigos) já vêm nas props atuais; se faltarem, é assunto de outra tarefa.

---

## 6. Decisões em aberto

1. **Botão de perigo.** No modelo é texto vermelho no menu. O `.admin-btn-danger` do painel hoje é vermelho cheio. Proposta: ficar texto vermelho em todo o lado, como no gestão.
2. **Nome das classes.** Proposta: `.admin-dt-*` para o novo, com `.admin-table` como alias até à Fase 6. Alternativa: reaproveitar `.admin-table` e mudar tudo de uma vez (mais arriscado).
3. **Contagem nos separadores.** Os números têm de ser reais. Onde hoje só existe o total (ex.: Guias), ou se calcula no cliente a partir da lista, ou o separador fica sem número — não se inventa.
4. **Ordenação.** O modelo mostra um `select` de ordenação. Só entra onde a página já ordena (Artigos, Eventos, Subscritores, Interações). Nas outras, o `SheetBar` mostra só a contagem.

---

## 7. Verificação

Por fase:
1. `npx eslint <ficheiros tocados>` → exit 0.
2. Abrir o ecrã nos dois temas e a 390 px. Conferir: filtros dentro da caixa, nenhuma linha com riscos verticais, um só botão sólido, `⋯` a abrir e a fechar.
3. Contar as tabelas antigas que restam: `grep -rn "admin-table" components app`. O número tem de descer em cada fase e chegar a zero na Fase 6 (fora do alias no CSS).

No fim: uma passagem por todos os ecrãs do inventário, com a lista ao lado, a marcar um a um.
