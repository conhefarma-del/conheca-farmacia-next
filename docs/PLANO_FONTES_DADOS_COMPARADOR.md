# Comparador de medicamentos — plano de fluxo de dados confiáveis

Data: 2026-12-30 · Estado: proposta (sem implementação) · País do projeto: **Angola**

Este plano responde: **de onde vêm os dados do comparador, como são obtidos, quem os valida, como são mostradas as fontes e como se mantêm atualizados?**

## 1. Princípio base

O comparador tem dois tipos de dados, com origens e regras diferentes:

| Tipo | Exemplo | Origem | Automatizável? |
|---|---|---|---|
| **Factos do fármaco** | classe, via, indicações, precauções, interações | rótulos oficiais (ARMED/Angola, INFARMED/Portugal, CDSCO/Índia, DailyMed, EMA, Health Canada) e tabelas internas existentes | Sim, com revisão humana |
| **Níveis de cobertura** (Recomendado / Ativo / Variável / Ineficaz) | *S. aureus* (MSSA) × amoxicilina = Variável | curadoria de um farmacêutico, com base em EUCAST, normas e guidelines | **Não** — é sempre decisão humana |

**Regras de ouro:**
1. Nenhum nível de cobertura é gerado por API, scraping ou IA sem revisão humana.
2. **A origem é sempre guardada**, mesmo quando não aparece no ecrã: nome da fonte, tipo, URL/identificador, data da fonte e snapshot do texto original. Sem isto não se publica a célula.
3. **Todas as notas existem em PT e EN desde o início.** São escritas e revistas em conjunto. Não há tradução automática de notas clínicas.
4. Os dados clínicos são guardados por **substância ativa (DCI)**, não por marca. As marcas (portuguesas, indianas, etc.) ligam-se à DCI. A disponibilidade em Angola não é mostrada no site.

## 2. Contexto de Angola (importante)

O projeto é para Angola. Os medicamentos usados em Angola são, na sua maioria, de **origem portuguesa** (ex.: laboratórios portugueses, genéricos) e de **origem indiana** (ex.: Cipla, Sun, Dr. Reddy's e outros), havendo também outras origens.

Consequências para os dados:

- **Fonte nacional principal: ARMED** (Agência Reguladora de Medicamentos e Tecnologias de Saúde). Tem a base de dados de medicamentos registados em Angola: nome de marca, DCI e dosagem, apresentação, área terapêutica, fabricante, titular de AIM, número de registo, data de registo, nota informativa e documento «Correspondente a RCM». Existe também a «Lista de medicamentos registados em Angola» (atualização até fev. 2025) e a Lista Nacional de Medicamentos Essenciais (LNME 2021, Decreto Executivo 426/21).
- **A RCM (informação de produto) disponível em Angola pode vir da ARMED**, e para a maioria dos fármacos também há RCM/FI em português de origem portuguesa (INFARMED) ou SmPC europeu. Para os genéricos indianos, a informação de produto costuma estar no próprio rótulo/folheto do fabricante e nas fontes europeias/americanas da mesma DCI.
- **Decisão prática:** os factos clínicos (indicações, precauções, interações) apoiam-se na fonte mais forte para a DCI — **SmPC UE (EMA/EMC) ou rótulo EUA (DailyMed/openFDA) ou Health Canada** — e a RCM portuguesa (INFARMED) e a RCM da ARMED servem de verificação em português, quando existirem.
- **A lista de medicamentos de Angola já está no projeto:** `lista de medicamentos essencias em Angola 2021.pdf` (LNME 2021) e `Decreto Executivo n.º 683-25.pdf` (2025, PDF digitalizado). Esta lista serve para escolher e validar os fármacos cobertos. **Não se mostra «Disponível em Angola» no site.**
- **Lista de Angola desatualizada:** a LNME 2021 e o decreto de 2025 são a base; o curador confirma na base de dados pública da ARMED (`armed.gov.ao/medicamentos/aprovado`) quando houver dúvida. Não é preciso pedir acesso à ARMED.
- **As notas do comparador não dependem da marca.** Um produto indiano e um português com a mesma DCI têm o mesmo nível de cobertura. A diferença de marca entra só no campo de disponibilidade/registo.

## 3. Fontes e papel de cada uma

### 3.1 Angola (mercado principal)
| Fonte | O que dá | Como aceder | Licença / condições | Uso no comparador |
|---|---|---|---|---|
| **ARMED — base de dados de medicamentos** (`armed.gov.ao/medicamentos/aprovado`) | Marca, DCI+dosagem, apresentação, área terapêutica, fabricante, titular de AIM, nº e data de registo, nota informativa, «Correspondente a RCM» | Site com tabela paginada; **sem API pública documentada** | Conteúdo público do regulador | Consulta manual pelo curador para confirmar um fármaco ou marca (não é importada nem mostrada ao público) |
| **Lista de Angola no projeto** — `lista de medicamentos essencias em Angola 2021.pdf` (LNME 2021) e `Decreto Executivo n.º 683-25.pdf` (2025, digitalizado) | Lista de medicamentos essenciais e decreto de 2025 | PDFs já no repositório | Documento público | Base para escolher e validar os fármacos do comparador. O decreto de 2025 precisa de OCR antes de uso automático |

### 3.2 Portugal e Índia (origens mais frequentes dos produtos)
| Fonte | O que dá | Como aceder | Licença / condições | Uso no comparador |
|---|---|---|---|---|
| **INFARMED — INFOMED** | RCM e FI em português, AIM, preço, comparticipação | Base de dados oficial; cedência ao CITS **€150 + IVA/ano** para entidades não públicas; sem API aberta | Licenciado | Link manual no admin + RCM de referência em PT (sem scraping) |
| **Prontuário Terapêutico (INFARMED)** | Informação terapêutica em PT | PDF/página pública | Público, citar edição | Referência adicional, como já feito nas interações |
| **EMC-UK / EMC Portugal** | SmPC/PIL | EMC-UK tem API comercial (Datapharm); EMC Portugal só site | Acesso comercial / autorização | Link manual; sem scraping |
| **CDSCO (Índia)** | Aprovações de novos fármacos, combinações, lista de aprovações | Listas PDF e consulta online; sem API JSON oficial estável | Público | Verificação de produtos indianos; sem carga automática |
| **ABDM Drug Registry (Índia)** — novo (jun. 2026) | 123 000+ marcas, 10 000+ genéricos, 29 000+ substâncias; códigos padronizados (SNOMED CT); pesquisa por nome genérico, marca, substância e fabricante | Portal `drugregistry.abdm.gov.in` com APIs abertas (FHIR). Acesso às APIs pelo ABDM Sandbox (pedido sujeito a aprovação, 7–10 dias) | Confirmar termos de utilização | **Usar** como fonte automática para produtos indianos (marca ↔ DCI, substância, fabricante) |
| **Indian Pharmacopoeia (IPC)** | Monografias e padrões de referência (PDF) | PDFs públicos | Público | Verificação de qualidade; não dá níveis |

### 3.3 Fontes internacionais abertas (factos e evidência)
| Fonte | O que dá | Como aceder | Licença / condições | Uso no comparador |
|---|---|---|---|---|
| **DailyMed** (NLM, EUA) | Rótulo FDA: indicações, contraindicações, avisos, interações | API REST v2 (`dailymed.nlm.nih.gov/dailymed/services/v2`), JSON/XML, sem chave; ficheiros em bloco | Domínio público (EUA) | Factos do fármaco + fonte citável por célula |
| **openFDA** (`drug/label`) | Mesmos rótulos, JSON fácil de filtrar | API REST, chave gratuita opcional | Domínio público | Alternativa/complemento ao DailyMed |
| **Health Canada — DPD** | Produtos aprovados, ingredientes ativos, classes, vias; monografias em PDF | API REST (`health-products.canada.ca/api/drug/`), JSON/XML, sem chave; extratos CSV/TXT | Open Government Licence – Canada 2.0 (uso comercial com crédito) | Verificação cruzada; link para monografia |
| **EMA** | Medicamentos autorizados na UE, EPAR, dados Article 57, info de produto | Ficheiros JSON/Excel sem registo; API PMS pública em beta (registo + OAuth2) | Reutilização com crédito | Verificação UE; autorizações e info de produto |
| **PubMed** | Artigos, revisões sistemáticas, guidelines | E-utilities, sem chave (3 ped./s); chave gratuita sobe a 10/s | Público | Referências (PMID) nas notas |
| **MedlinePlus** | Informação para doentes | Web Service (XML), ficheiros XML diários, MedlinePlus Connect | Gratuito; crédito obrigatório; páginas de fármacos licenciadas (AHFS) | Bloco «para doentes» só com link |
| **EUCAST** | Tabelas de breakpoints | Excel gratuitos no site | Termos próprios; citar versão e ano | Base técnica dos níveis de espetro (não dá o nível final) |
| **Guidelines** (DGS, IDSA, ESCMID, ADA, ESC, KDIGO) | Recomendação terapêutica por síndrome/doença/fase | Documentos públicos/PDF | Citar versão e ano | Base dos níveis de síndromes e crónicas |

Notas de licença: DailyMed e openFDA são domínio público; Health Canada exige crédito OGL-Canada; EMA e MedlinePlus exigem crédito; INFARMED, EMC, Sanford e UpToDate **nunca são copiados** — só link. ARMED: confirmar termos antes de importação automática.

## 4. Fluxo de obtenção (pipeline)

```
Fontes oficiais ──► Importador ──► Snapshot ──► Proposta de rascunho ──► Curador ──► Revisor ──► Publicado
(ARMED, DailyMed,    (scripts)     (texto       (apenas factos e links;    (escolhe     (2.º olho    (na matriz
 INFARMED, CDSCO,                   original,     nunca níveis)             o nível,     em células   pública,
 EMA, PubMed)                        URL, data)                              escreve     sensíveis)   fontes
                                                                             nota PT+EN)               visíveis)
```

### 4.1 Importação automática (factos)
- **Ligação do fármaco:** cada DCI interna recebe identificadores externos (`RxCUI`/`UNII` DailyMed, `DIN` Health Canada, nº UE/EMA). Guardar em `drug_external_ids`.
- **Lista de Angola (PDFs no projeto):** extrair a lista da LNME 2021 e o decreto de 2025 (OCR) para uma tabela interna de fármacos/DCI. Serve para seleção dos fármacos. A base ARMED só é consultada manualmente pelo curador, sem importação em massa e sem pedido de acesso.
- **ABDM Drug Registry (Índia):** pedir acesso ao sandbox ABDM e ligar as marcas/DCI indianas aos fármacos internos. Guardar substância, marca e fabricante.
- **DailyMed / openFDA:** script por nome genérico (DCI); separar secções do rótulo (indicações, contraindicações, avisos, reações adversas, interações). Guardar o texto original em inglês; a nota PT+EN é escrita pelo curador.
- **Health Canada DPD / EMA:** pesquisa por DCI; guardar link da monografia/EPAR.
- **PubMed:** para cada fármaco, procurar revisões sistemáticas/guidelines dos últimos 5 anos; guardar até 5 PMIDs por alvo/fármaco. Não copiar texto.
- **Snapshot:** cada importação grava data, URL exato e hash do conteúdo relevante. Serve para detetar mudanças e para auditoria.

### 4.2 Curadoria humana (níveis e notas)
- Curador: farmacêutico (idealmente 2: um redige, outro revê).
- Para cada par **alvo × fármaco** regista:
  - nível (Recomendado / Ativo / Variável / Ineficaz);
  - **nota em PT e nota em EN** (ex.: «Ativo em estirpes sensíveis; testar suscetibilidade» / «Active against susceptible strains; check susceptibility»);
  - fonte principal: tipo (RCM/rótulo, breakpoint, guideline, revisão), nome, URL/PMID, data da fonte;
  - data da revisão e responsável.
- **Hierarquia em caso de conflito:** norma nacional (Angola/DGS quando exista) → EUCAST (versão do ano) → guideline internacional (IDSA/ESCMID/ADA/ESC) → rótulo. O rótulo marca o que é aprovado vs. uso off-label.
- **Nível nunca é automático.** O importador pode sugerir «o rótulo menciona X», mas o nível só existe depois de gravado pelo curador.
- Estados da célula: `rascunho` → `em_revisao` → `publicado`. Só `publicado` aparece no site. Infeções graves exigem revisor diferente de quem redigiu.
- Alterar um nível nunca apaga o anterior: tabela de histórico.
- Validação PT/EN: ambas as notas são obrigatórias para publicar (campos não vazios).

### 4.3 Exposição das fontes (padrão da página de interações)
As fontes **não se colam em todo o lado**, mas ficam sempre expostas, como nas interações:

1. **Na célula / detalhe de cada nível:** bloco «Fonte», igual ao da página de interações (`detail.source` + link `detail.sourceUrl` quando exista) — nome curto da fonte, data e link.
2. **No fim da página do comparador:** secção «Fontes e referências» com a lista única de fontes (nome + link), como `SOURCES` em `interacoesPageClient.jsx`.
3. **Na ficha do medicamento:** link para a RCM/fonte de referência quando existir.
4. **No admin:** todos os campos de origem (nome, tipo, URL/ID, data, snapshot, jurisdição) ficam visíveis e editáveis, mesmo os que não vão para o ecrã.

Campos de origem guardados por célula: `source_type`, `source_name`, `source_url`, `source_id` (setid/PMID/DIN/nº registo ARMED), `source_date`, `jurisdiction`, `snapshot_id`, `reviewed_by`, `reviewed_at`.

### 4.4 Publicação
- Cada célula mostra: nível, nota (PT ou EN conforme idioma), bloco «Fonte» com data e link.
- Secção final «Fontes e referências» + aviso fixo: ferramenta de estudo, não substitui a RCM nem decisão clínica.
- Link «comunicar erro» em cada célula → fila de revisão no admin.

## 5. Atualização e frescura

| Trabalho | Frequência | Ação |
|---|---|---|
| Verificar mudanças nos rótulos (DailyMed/openFDA) e no DPD | Semanal (cron) | Se o hash mudar, marcar células desse fármaco como `revisao_pendente`; nunca alterar nível |
| Atualizar lista de Angola (LNME/decreto de 2025) e confirmar na base pública ARMED | Mensal (curador, manual) | Registar data da confirmação no admin |
| Atualizar EMA / Article 57 | Mensal | Diff e marcação |
| Novas guidelines/revisões (PubMed) | Mensal | Lista para o curador; marcação manual |
| Revisão clínica completa | 12 meses ou antes se a fonte mudar | Reassinar célula; data de revisão atualizada |
| Auditoria por amostra | Trimestral | 10% das células revistas por terceiro |

## 6. Papéis e dados mínimos (visão geral)

- **Curador (admin/superadmin):** cria/edita alvos (grupos: Gram-positivos, Gram-negativos, Anaeróbios, Atípicos / Fases, Comorbilidades, Situações especiais), níveis, notas PT+EN e fontes; exporta/importa CSV para carga inicial.
- **Revisor:** aprova células sensíveis; pode devolver ao curador.
- **Sistema (cron):** importa, guarda snapshots, deteta mudanças, marca revisões pendentes.
- **Público:** lê; comunica erros.

Tabelas previstas (detalhe no plano de implementação):
`sources`, `source_snapshots`, `drug_external_ids`, `drug_products_ao` (marca ↔ DCI, fabricante, titular, nº registo, link ARMED), `coverage_groups`, `coverage_targets`, `coverage_levels` (+ histórico), `coverage_review_queue`.

## 7. Riscos e controlos

| Risco | Controlo |
|---|---|
| Nível errado publicado | Dupla revisão em infeções graves + auditoria trimestral + histórico |
| Fonte não guardada / link perdido | Origem obrigatória para publicar + snapshot com data e hash |
| Dados desatualizados | Marcação automática por mudança de fonte + revisão anual + data visível |
| Marca indiana/portuguesa sem dados | Níveis por DCI (não por marca); marcas ligadas à DCI via ABDM/lista de Angola no admin |
| Lista de Angola incompleta ou desatualizada (LNME 2021 / decreto 2025) | Usar a lista do projeto como base; confirmar caso a caso na base pública da ARMED; registar no admin a data da confirmação |
| Texto de fonte paga copiado | Proibido; só link. Fontes abertas e guidelines públicas para o texto |
| Tradução PT/EN divergente | Notas escritas e revistas nos dois idiomas; ambas obrigatórias para publicar |
| Fonte removida / URL quebrado | Snapshot guardado + data no snapshot; link alternativo (setid, PMID, nº registo) |
| Viés de uma só jurisdição | Mostrar a jurisdição da fonte na nota (Angola/UE/EUA/Canadá/Índia) |

## 8. Fases

O universo são **todos os fármacos já existentes na tabela `drugs` (≈300)**. O admin disponibiliza-os desde o início; a curadoria é feita por grupos e só o que estiver `published` aparece ao público.

1. **Fase 1 — dados e admin:** tabelas curadas, biblioteca de fontes, editor de cobertura, fila de revisão, importação de IDs externos e CSV.
2. **Fase 2 — importação e cron:** IDs externos (DailyMed, Health Canada, ABDM, EMA), snapshot, deteção semanal de mudanças.
3. **Fase 3 — página pública:** `/pt/comparar` + `/en/compare` com vista B (comparação) e vista C («o que quero tratar?»), botão na ficha, bloco «Fonte» por célula e secção «Fontes e referências».
4. **Fase 4 — curadoria e escala:** carga real por grupos (primeiro antibacterianos, depois crónicas), auditoria trimestral.

Detalhe técnico (tabelas, ficheiros, ações, aceitação): `docs/PLANO_IMPLEMENTACAO_COMPARADOR.md`.

## 9. Decisões fechadas

- **Não mostrar** «Disponível em Angola» no site.
- **Não pedir acesso** à ARMED; usar a lista de Angola já no projeto e a base pública ARMED só para confirmação manual.
- **Usar o ABDM Drug Registry** (Índia) como fonte automática para produtos indianos (via sandbox ABDM).
- Notas em **PT e EN desde o início**.
- Fontes guardadas sempre e expostas como nas interações (bloco «Fonte» por célula + secção «Fontes e referências»).
- Revisores e cadência definidos em `docs/CHECKLIST_REVISAO_COMPARADOR.md`.

## 10. Decisão que falta apenas confirmar

- Nome do curador e do revisor que vão usar a checklist (o papel e a cadência já estão definidos).
