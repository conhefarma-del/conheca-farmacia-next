# Comparador de medicamentos — plano de implementação

Data: 2026-12-30 · Estado: Fase 1 implementada e migração 315 aplicada; Fase 2 implementada (importadores, CSV, cron, parser Angola); Fase 3 implementada (rotas `/pt/comparar` e `/en/compare`, vistas B/C, fontes, «comunicar erro», cartão na ficha e link em medicamentos) — falta teste manual no browser; seed inicial em `supabase/migrations/316_comparador_seed.sql` (7 fontes + 98 células, pendente de aplicar); Fase 4 por fazer

Complementa `docs/PLANO_FONTES_DADOS_COMPARADOR.md` e `docs/CHECKLIST_REVISAO_COMPARADOR.md`.

## 0. Decisão de âmbito

- **Universo de fármacos:** todos os fármacos já existentes na tabela `drugs` (≈300, `status = 'published'`, `is_archived = false`). Não se cria uma tabela de fármacos nova.
- **O que é novo:** apenas os grupos/alvos, os níveis de cobertura e as fontes curadas. Os restantes dados (classe, indicações, precauções, interações, farmacologia) continuam nas tabelas existentes e são lidos, não copiados.
- **Curadoria incremental:** os 300 fármacos ficam disponíveis no admin desde o início; ao público só aparece o que tiver células `published`. O curador cobre por grupos (primeiro antibacterianos, depois crónicas).
- **Vista pública:** variante B (comparação lado a lado, com grupos: Gram-positivos, Gram-negativos, Anaeróbios, Atípicos; Fases, Comorbilidades, Situações especiais) + variante C (explorador «O que quero tratar?»). Sem indicador «Disponível em Angola».

## 1. Base existente a reutilizar

| Peça | Onde está | Uso no comparador |
|---|---|---|
| Fármacos | `drugs` (slug, name_pt/en, class_pt/en, status, is_archived) | Colunas da comparação e picker |
| Perfil / indicações / segurança | `drug_profiles`, `drug_pharmacology` | Aba «Perfil rápido», «Para que serve», «Segurança» (ler e confirmar nomes de colunas na 080/086) |
| Interações | `drug_interactions`, `drug_food_interactions`, `drug_disease_interactions`, `drug_pregnancy_info` | Aba «Interações a destacar» |
| Fontes expostas | `interacoesPageClient.jsx`: bloco `detail-source` (`source` + `sourceUrl`) e secção `SOURCES` | Copiar o padrão para célula e rodapé |
| Ações admin | `lib/admin-guard.js` (`getAdminSession`), `lib/actions/content.js` (`getCurrentRole`), zod + `revalidatePath` + `updateTag` | Novo `lib/actions/comparador.js` |
| Admin | `app/[lang]/admin/(protected)/…`, `AdminSidebarWrapper`, `AdminSidebar` | Nova secção «Comparador» |
| Público | `app/[lang]/(public)/interacoes/page.js` (padrão RSC + Client + `loadTranslations`) | Novas rotas `comparar` / `compare` |
| i18n | `public/i18n/{pt,en}.json`, `lib/i18n-routes.js` (`PT_TO_EN`) | Rota `comparar: 'compare'` + chaves novas |
| CSV | `lib/csv.js` | Import/export de células e fontes |
| Cache | `unstable_cache` com tag `comparador`, `revalidate = 3600` | Leitores públicos |
| Estilos | `styles/globals.css` (tokens `--primary`, `--accent`, …) | Novo `styles/comparador.css` (classes `cmp-*`) |
| Próxima migração | última é `314_event_organizations.sql` | Começar em `315_comparador.sql` |

## 2. Base de dados — migração `315_comparador.sql`

Todas as tabelas com `id uuid`, `created_at`, `updated_at` (trigger `update_updated_at_column`), `is_archived` + `archived_at/by` (padrão 043). RLS espelhada de 043: `admin_all_*` (admin_users) + `anon_read_*` (`status = 'published' AND is_archived = false`).

### 2.1 `comparison_groups`
| Coluna | Tipo | Nota |
|---|---|---|
| `slug` | TEXT UNIQUE | ex.: `gram-positivos`, `fases-tratamento` |
| `name_pt`, `name_en` | TEXT | ex.: «Gram-positivos» / «Gram-positive» |
| `kind` | TEXT CHECK | `bacteria` / `chronic` |
| `scope_class` | TEXT | classe terapêutica do `drugs.class_pt` aplicável (ex.: «Antibacterianos», «Antidiabéticos»); usado para filtrar o universo no admin |
| `sort_order` | INT | |

### 2.2 `comparison_targets`
| Coluna | Tipo | Nota |
|---|---|---|
| `group_id` | UUID FK `comparison_groups` | |
| `slug` | TEXT | único por grupo |
| `name_pt`, `name_en` | TEXT | ex.: «Staphylococcus aureus (MSSA)» |
| `note_pt`, `note_en` | TEXT | ex.: «Sensível à meticilina» |
| `sort_order` | INT | |
| `requires_second_review` | BOOLEAN DEFAULT true | infeções graves |
| `status` | TEXT CHECK `draft`/`published` | |

### 2.3 `comparison_sources`
Lista única de fontes (alimenta a secção «Fontes e referências» e o bloco «Fonte»).
| Coluna | Tipo | Nota |
|---|---|---|
| `slug` | TEXT UNIQUE | ex.: `dailymed-amoxicilina`, `eucast-2026` |
| `name` | TEXT | ex.: «DailyMed/FDA — rótulo aprovado Amoxicilina» |
| `source_type` | TEXT CHECK | `label` / `smpc` / `breakpoint` / `guideline` / `review` / `armac` / `other` |
| `url` | TEXT | https:// |
| `jurisdiction` | TEXT | `AO` / `PT` / `EU` / `US` / `CA` / `IN` / `INT` |
| `source_date` | DATE | data da fonte (versão/edição) |
| `accessed_at` | DATE | data em que foi consultada |
| `snapshot` | TEXT | texto relevante guardado (opcional; obrigatório para publicar) |
| `snapshot_hash` | TEXT | |
| `drug_id` | UUID FK `drugs` NULL | quando a fonte é específica de um fármaco |
| `is_public` | BOOLEAN DEFAULT true | fontes internas podem ficar ocultas |

### 2.4 `comparison_coverage`
| Coluna | Tipo | Nota |
|---|---|---|
| `target_id` | UUID FK `comparison_targets` | |
| `drug_id` | UUID FK `drugs` | |
| `level` | TEXT CHECK | `recommended` / `active` / `variable` / `ineffective` |
| `note_pt`, `note_en` | TEXT NOT NULL | ambas obrigatórias para publicar |
| `source_id` | UUID FK `comparison_sources` NOT NULL | obrigatório |
| `source_locator` | TEXT | secção/página do rótulo/guideline |
| `off_label` | BOOLEAN DEFAULT false | |
| `status` | TEXT CHECK `draft`/`in_review`/`published` DEFAULT `draft` | |
| `created_by`, `reviewed_by` | UUID | |
| `reviewed_at`, `next_review_at` | TIMESTAMPTZ | `next_review_at` = +12 meses |
| UNIQUE (`target_id`, `drug_id`) | | |

### 2.5 `comparison_coverage_history`
`coverage_id`, `action` (`created`/`updated`/`submitted`/`published`/`rejected`/`reopened`), `before` JSONB, `after` JSONB, `reason` TEXT, `changed_by` UUID, `changed_at`. Escrita só por trigger/ação admin.

### 2.6 `comparison_review_queue`
`coverage_id` (NULL), `kind` (`stale`/`source_changed`/`user_report`/`new_guideline`), `details` TEXT, `status` (`open`/`resolved`/`dismissed`), `created_at`, `resolved_by`, `resolved_at`. Serve para: alertas do cron, «comunicar erro» público e revisões aos 12 meses.

### 2.7 `comparison_drug_external_ids`
`drug_id` FK, `source` (`dailymed`/`openfda`/`health_canada`/`ema`/`abdm`/`infarmed`/`armed`), `external_id`, `url`, `meta` JSONB, `fetched_at`, `last_hash` TEXT. UNIQUE (`drug_id`, `source`, `external_id`).

### 2.8 Outros objetos
- Índices: `comparison_coverage (drug_id)`, `(target_id)`, parcial `WHERE status='published' AND is_archived=false`.
- RPC pública `get_public_comparison_payload()` (opcional): devolve grupos, alvos, fontes e células publicadas numa só chamada.
- Seed (sem níveis): grupos e alvos das duas famílias (4 grupos de bactérias + Fases/Comorbilidades/Situações especiais) e fontes de exemplo. **Nenhuma célula de cobertura é semeada com dados das maquetes.**

## 3. Server actions — `lib/actions/comparador.js`

Padrão: `'use server'`, `getAdminSession` (admin) e verificação de superadmin para apagar; zod em tudo; `revalidatePath('/[lang]/comparar')` + `updateTag('comparador')`.

**Público (cache `unstable_cache`, tag `comparador`, revalidate 3600):**
- `getPublicComparisonCatalog(lang)` — grupos + alvos `published` + fontes `is_public` (só as usadas).
- `getPublicComparisonCells(lang)` — células `published` com nível, notas no idioma, fonte (nome, URL, data, jurisdição). Payload enxuto.
- `getPublicComparisonForDrug(slug, lang)` — células publicadas de um fármaco + dados de perfil a partir de `drug_profiles`/`drug_pharmacology` (ou o cliente busca às actions existentes).

**Admin:**
- CRUD grupos/alvos (`createGroup`, `updateGroup`, `archiveGroup`, `createTarget`, `updateTarget`, `publishTarget`, `archiveTarget`).
- CRUD fontes (`createSource`, `updateSource`, `archiveSource`, `listSourcesAdmin`).
- Cobertura: `upsertCoverageDraft` (valida campos PT/EN + fonte), `submitCoverageForReview`, `approveCoverage` (**bloqueia se `ctx.user.id === created_by`** e `target.requires_second_review`), `rejectCoverage(id, reason)`, `archiveCoverage`, `deleteCoverage` (superadmin), `listCoverageAdmin({ groupId, drugClass, search })`, `exportCoverageCsv`, `importCoverageCsv`.
- IDs externos: `importExternalIdsBatch(drugs[], source)` (lotes de 25; DailyMed/Health Canada via fetch no servidor; ABDM quando houver credenciais).
- Fila: `listReviewQueue`, `resolveReviewItem`, `reportCoverageError` (público, rate-limited, cria item `user_report`).

## 4. Importadores e cron

- **`lib/comparador/external-ids.js`** — funções puras: DailyMed (`services/v2/spls.json?drug_name=…` → `setid`), openFDA (`drug/label`), Health Canada DPD (`api/drug/activeingredient/?ingredientname=…` → DIN/drug_code), ABDM Drug Registry (quando aprovado: `ABDM_CLIENT_ID`/`ABDM_CLIENT_SECRET`), EMA (tabela/JSON).
- **`lib/comparador/angola-list.js`** — parser da lista de Angola (LNME 2021 e decreto 2025 após OCR) para tabela de apoio à escolha dos fármacos. Uso interno, não aparece ao público.
- **`app/api/cron/comparador-fontes/route.js`** — GET protegido por `CRON_SECRET` (`Authorization: Bearer`): percorre `comparison_drug_external_ids`, compara hash do rótulo/monografia e insere `source_changed` na fila; marca células `published` desse fármaco como `revisao_pendente` (campo derivado ou entrada na fila; nunca altera níveis). Também marca `stale` quando `next_review_at < now()`.
- **`vercel.json`** — adicionar `crons`: `{ "path": "/api/cron/comparador-fontes", "schedule": "0 6 * * 1" }` (semanal, segunda).
- Env novas (opcionais): `CRON_SECRET`, `NCBI_API_KEY`, `ABDM_CLIENT_ID`, `ABDM_CLIENT_SECRET`.

## 5. Admin — `/{lang}/admin/comparador`

- Entrada «Comparador» na `AdminSidebar` (ícone `Pill`/`Atom`; grupo com subitens ou página com abas).
- **`components/admin/ComparadorAdminPage.jsx`** (shell, abas):
  1. **Alvos** — grupos e alvos (PT/EN, grupo, ordem, `requires_second_review`, publicar/arquivar). Reutiliza padrão de `AlvosAdminPage`/`AlvoForm`.
  2. **Cobertura** — escolher grupo (ex.: Gram-positivos) + filtro por classe/pesquisa de fármaco; tabela fármacos × alvos com estado da célula; abrir painel lateral `CoverageForm` (nível, nota PT, nota EN, fonte, localizador, off-label, guardar rascunho / enviar / aprovar / devolver). Mostra badges de estado e link «ver no site».
  3. **Fontes** — lista, criar/editar, ver células associadas, snapshot.
  4. **Revisão** — fila (alertas de mudança, erros reportados, revisões a expirar); abrir célula e decidir.
  5. **Importar** — IDs externos em lote, CSV de cobertura (modelo descarregável), exportar CSV.
- Todos os componentes `'use client'`, recebem dados via Server Component `page.js` (padrão de `interacoes/dimensoes/page.js`).
- Permissões: admin edita/submete; aprovar exige utilizador diferente do autor nas células com `requires_second_review`; apagar só superadmin.

## 6. Público — rotas e componentes

### 6.1 Rotas
- `app/[lang]/(public)/comparar/page.js` (PT) e `app/[lang]/(public)/compare/page.js` (EN, mirror que reexporta ou usa o mesmo componente).
- `export const revalidate = 3600`; metadata traduzida; `alternates` pt `/pt/comparar`, en `/en/compare`; JSON-LD Breadcrumb.
- Adicionar `comparar: 'compare'` em `lib/i18n-routes.js`.
- Ligação: cartão na ficha do medicamento (`medicamentoDetailClient.jsx`, como na maquete D) com `/pt/comparar?f=<slug>`; link no topo de `/medicamentos` e, se caber, no menu.

### 6.2 Componentes `components/comparador/`
- `ComparadorPageClient.jsx` — estado (modo `comparar` | `alvo`, fármacos selecionados 2–4, preset/grupo, filtro «tem de cobrir», só diferenças, detalhe aberto); lê `?f=` para pré-selecionar.
- `ComparisonCards.jsx` — vista B (cartões lado a lado; cabeçalhos de grupo; perfil rápido, indicações, espetro/fases, segurança, interações). Lê dados existentes para as secções não-curated.
- `TargetExplorer.jsx` — vista C («O que quero tratar?»): lista de alvos por grupo, resultados ordenados por nível, bandeja 2–4 → passa à vista B.
- `LevelBadge.jsx`, `SourceBlock.jsx` (bloco «Fonte» com nome, data, jurisdição e link), `SourcesSection.jsx` (lista única de fontes).
- `styles/comparador.css` — portar `shared.css` das maquetes para classes `cmp-*` com os tokens reais.

### 6.3 i18n
- Novo bloco `comparador_page` em `public/i18n/{pt,en}.json`: títulos, modos, grupos, níveis, filtros, texto do aviso, «Fontes e referências», «comunicar erro», mensagens vazias.
- Novo bloco `comparador_admin` (ou reutilizar `admin.*`): labels do admin.
- Notas de cobertura vêm da BD em PT/EN (`note_pt`/`note_en`).

### 6.4 Regras de exibição
- Só células `published`; coluna de fármaco sem células publicadas não aparece.
- Fontes: bloco «Fonte» dentro do detalhe da célula + secção «Fontes e referências» no fim; nunca em todas as linhas.
- Aviso fixo: «Ferramenta de estudo. Não substitui a RCM nem a decisão clínica.»
- «Comunicar erro» → `reportCoverageError` → fila de revisão.
- Sem «Disponível em Angola».

## 7. Fases de execução

### Fase 1 — Dados e admin (base)
1. Migração `315_comparador.sql` (tabelas, índices, RLS, trigger, seed de grupos/alvos/fontes).
2. `lib/actions/comparador.js` (zod, RLS via `getAdminSession`, cache público).
3. `ComparadorAdminPage` + abas Alvos/Fontes/Cobertura/Revisão/Importar.
4. Entrada na sidebar + chaves i18n do admin.
**Aceite:** admin cria grupo/alvo/fonte, grava célula em rascunho, submete, outro admin aprova e publica (o autor não consegue aprovar se `requires_second_review`).

### Fase 2 — Importação e cron
1. `lib/comparador/external-ids.js` + ação «Importar IDs externos» em lotes (todos os fármacos publicados).
2. Import/export CSV de cobertura (usando `lib/csv.js`).
3. `app/api/cron/comparador-fontes/route.js` + `crons` no `vercel.json`.
4. Carregador da lista de Angola (LNME 2021 + decreto 2025 após OCR). Nota: os dois PDFs são digitalizados (sem camada de texto) — é necessário passar por OCR (`ocrmypdf`) antes de extrair com `pdftotext -layout` e usar `parseAngolaListText`.
**Aceite:** lote de 25 fármacos guarda IDs DailyMed/Health Canada; CSV cria/atualiza células em rascunho; cron marca `stale`/`source_changed` sem alterar níveis.

### Fase 3 — Página pública
1. Rotas `comparar`/`compare`, `lib/i18n-routes.js`, metadata/JSON-LD, `styles/comparador.css`.
2. Componentes B e C, picker 2–4, filtros, detalhe com fonte, secção «Fontes e referências», «comunicar erro».
3. Cartão na ficha do medicamento + link em medicamentos.
4. Chaves i18n públicas.
**Aceite:** `/pt/comparar` e `/en/compare` mostram só células publicadas; fonte visível no detalhe e no fim; vista C leva à B com 2–4 fármacos; ficha pré-seleciona o fármaco.

### Fase 4 — Carga real e escala
1. Curadoria inicial com a checklist (começar por antibacterianos usando os fármacos já existentes; depois crónicas).
2. Confirmar nomes de revisores; ativar cron semanal.
3. Auditoria trimestral.

## 8. Ficheiros a criar/alterar

**Criar:** `supabase/migrations/315_comparador.sql`, `lib/actions/comparador.js`, `lib/comparador/external-ids.js`, `lib/comparador/angola-list.js`, `scripts/comparador/*` (opcional), `app/api/cron/comparador-fontes/route.js`, `app/[lang]/admin/(protected)/comparador/page.js`, `components/admin/ComparadorAdminPage.jsx` (+ `CoverageForm.jsx`, `TargetsTab.jsx`, `SourcesTab.jsx`, `ReviewTab.jsx`, `ImportTab.jsx`), `app/[lang]/(public)/comparar/page.js`, `app/[lang]/(public)/compare/page.js`, `components/comparador/*`, `styles/comparador.css`.

**Alterar:** `lib/i18n-routes.js`, `public/i18n/pt.json`, `public/i18n/en.json`, `components/layout/AdminSidebar.jsx`, `components/.../medicamentoDetailClient.jsx`, `app/[lang]/(public)/medicamentos/medicamentosPageClient.jsx`, `vercel.json`, `.env.example` (se existir).

## 9. Verificações

- Migração aplicada em local/Supabase antes do código que a usa.
- Lint apenas nos ficheiros alterados (não correr build se não for necessário).
- Teste manual: criar → submeter → aprovar (com 2 utilizadores); publicar → confirmar `/pt/comparar`, `/en/compare` e ficha; botão «comunicar erro» cria item na fila.
- Confirmar RLS: anon não vê `draft`/`in_review`; admin vê tudo.
- Não commitar sem pedido.

## 10. Fora de âmbito (nesta primeira entrega)

- Dados automáticos de disponibilidade em Angola.
- Integração completa do ABDM (só a interface de importação; credenciais quando aprovadas).
- Tradução automática de notas.
- Importação automática do PDF do decreto 2025 sem OCR validado.
