-- 316: Comparador de medicamentos — seed inicial com dados reais
-- Fontes: EUCAST 2026, IDSA/ATS CAP 2019, IDSA MRSA 2011,
-- IDSA AMR Gram-negative 2025, CDC/IDSA STI 2021, DailyMed/FDA,
-- ADA Standards of Care 2026.
-- Cobertura: 11 alvos bacterianos x 6 antibacterianos + 8 alvos
-- crónicos x 4 fármacos da diabetes (98 células publicadas).
-- Nota: dados de estudo; qualquer alteração de nível deve seguir
-- docs/CHECKLIST_REVISAO_COMPARADOR.md.

-- ============================================================
-- 1. Fontes
-- ============================================================
INSERT INTO public.comparison_sources
  (slug, name, source_type, url, jurisdiction, source_date, accessed_at, snapshot, snapshot_hash, is_public, status)
VALUES
  ('eucast-2026', 'EUCAST — Clinical breakpoints, tabelas 2026', 'breakpoint', 'https://www.eucast.org/clinical_breakpoints', 'INT', '2026-01-01', '2026-12-31', 'Tabelas de breakpoints EUCAST 2026 (v16.0): pontos de corte de sensibilidade por organismo e antimicrobiano. Os níveis do comparador são curadoria humana a partir destes breakpoints e não resultado automatico.', md5('Tabelas de breakpoints EUCAST 2026 (v16.0): pontos de corte de sensibilidade por organismo e antimicrobiano. Os níveis do comparador são curadoria humana a partir destes breakpoints e não resultado automatico.'), true, 'published'),
  ('idsa-cap-2019', 'IDSA/ATS — Community-Acquired Pneumonia Guideline 2019', 'guideline', 'https://www.idsociety.org/practice-guideline/community-acquired-pneumonia-cap-guideline/', 'US', '2019-10-01', '2026-12-31', 'IDSA/ATS CAP 2019: recomendações de terapêutica empírica e dirigida da pneumonia adquirida na comunidade em adultos.', md5('IDSA/ATS CAP 2019: recomendações de terapêutica empírica e dirigida da pneumonia adquirida na comunidade em adultos.'), true, 'published'),
  ('idsa-mrsa-2011', 'IDSA — MRSA Infection Guideline 2011', 'guideline', 'https://www.idsociety.org/practice-guideline/mrsa-infection/', 'US', '2011-01-01', '2026-12-31', 'IDSA MRSA 2011: recomendações para infeções por Staphylococcus aureus resistente a meticilina.', md5('IDSA MRSA 2011: recomendações para infeções por Staphylococcus aureus resistente a meticilina.'), true, 'published'),
  ('idsa-amr-gn-2025', 'IDSA — Guidance on Antimicrobial-Resistant Gram-Negative Infections 2025', 'guideline', 'https://www.idsociety.org/practice-guideline/amr-guidance/', 'US', '2025-03-01', '2026-12-31', 'IDSA AMR Gram-negative guidance 2025: opções terapêuticas por organismo resistente (ESBL, Pseudomonas aeruginosa, etc.).', md5('IDSA AMR Gram-negative guidance 2025: opções terapêuticas por organismo resistente (ESBL, Pseudomonas aeruginosa, etc.).'), true, 'published'),
  ('idsa-sti-2021', 'CDC/IDSA — Sexually Transmitted Infections Guideline 2021', 'guideline', 'https://www.idsociety.org/practice-guideline/sexually-transmitted-infections-sti-guideline/', 'US', '2021-07-23', '2026-12-31', 'CDC/IDSA STI 2021: esquemas recomendados para Chlamydia trachomatis e outras infeções sexualmente transmissíveis.', md5('CDC/IDSA STI 2021: esquemas recomendados para Chlamydia trachomatis e outras infeções sexualmente transmissíveis.'), true, 'published'),
  ('dailymed-label', 'DailyMed/FDA — rótulos aprovados (NIH/NLM)', 'label', 'https://dailymed.nlm.nih.gov/dailymed/', 'US', '2026-12-31', '2026-12-31', 'Rotulos aprovados pela FDA na DailyMed: indicações, contraindicações e avisos. Usado como corroboração e para usos off-label.', md5('Rotulos aprovados pela FDA na DailyMed: indicações, contraindicações e avisos. Usado como corroboração e para usos off-label.'), true, 'published'),
  ('ada-2026', 'ADA — Standards of Care in Diabetes 2026', 'guideline', 'https://professional.diabetes.org/standards-of-care/', 'US', '2026-01-01', '2026-12-31', 'ADA Standards of Care 2026: recomendações de tratamento da diabetes tipo 2 por fase, comorbilidade e situação especial.', md5('ADA Standards of Care 2026: recomendações de tratamento da diabetes tipo 2 por fase, comorbilidade e situação especial.'), true, 'published')
ON CONFLICT (slug) DO UPDATE SET
  name = EXCLUDED.name,
  source_type = EXCLUDED.source_type,
  url = EXCLUDED.url,
  jurisdiction = EXCLUDED.jurisdiction,
  source_date = EXCLUDED.source_date,
  accessed_at = EXCLUDED.accessed_at,
  snapshot = EXCLUDED.snapshot,
  snapshot_hash = EXCLUDED.snapshot_hash,
  is_public = true,
  status = 'published',
  is_archived = false;

-- ============================================================
-- 2. Cobertura (células publicadas)
-- ============================================================
WITH cells(target_slug, drug_slug, level, note_pt, note_en, source_slug) AS (
  VALUES
  ('mssa', 'amoxicilina', 'variable', 'Ativo em estirpes sensíveis; testar suscetibilidade.', 'Active against susceptible strains; check susceptibility.', 'eucast-2026'),
  ('mssa', 'amoxicilina-acido-clavulanico', 'active', 'Ativo pela penicilina; o clavulanato não acrescenta para MSSA.', 'Active via the penicillin component; clavulanate adds no benefit for MSSA.', 'eucast-2026'),
  ('mssa', 'azitromicina', 'variable', 'Resistência frequente; não usar empíricamente.', 'Frequent resistance; do not use empírically.', 'eucast-2026'),
  ('mssa', 'ceftriaxona', 'active', 'Ativo, mas não preferido para bacteriemia grave por MSSA.', 'Active, but not preferred for severe MSSA bacteraemia.', 'idsa-mrsa-2011'),
  ('mssa', 'ciprofloxacina', 'variable', 'Atividade limitada; não é opção de eleição.', 'Limited activity; not a first-choice option.', 'eucast-2026'),
  ('mssa', 'doxiciclina', 'variable', 'Ativo em estirpes sensíveis; alternativa oral.', 'Active against susceptible strains; oral alternative.', 'dailymed-label'),
  ('mrsa', 'amoxicilina', 'ineffective', 'Intrinsecamente inativo pela PBP2a.', 'Intrinsically inactive due to PBP2a.', 'eucast-2026'),
  ('mrsa', 'amoxicilina-acido-clavulanico', 'ineffective', 'Clavulanato não inibe a PBP2a.', 'Clavulanate does not inhibit PBP2a.', 'eucast-2026'),
  ('mrsa', 'azitromicina', 'ineffective', 'Sem atividade fiável.', 'No reliable activity.', 'eucast-2026'),
  ('mrsa', 'ceftriaxona', 'ineffective', 'Sem atividade.', 'No activity.', 'eucast-2026'),
  ('mrsa', 'ciprofloxacina', 'ineffective', 'Sem atividade.', 'No activity.', 'eucast-2026'),
  ('mrsa', 'doxiciclina', 'ineffective', 'Sem atividade.', 'No activity.', 'eucast-2026'),
  ('pneumo', 'amoxicilina', 'recommended', 'Primeira escolha em dose alta.', 'First choice at high dose.', 'eucast-2026'),
  ('pneumo', 'amoxicilina-acido-clavulanico', 'recommended', 'Primeira escolha; cobre também H. influenzae.', 'First choice; also covers H. influenzae.', 'eucast-2026'),
  ('pneumo', 'azitromicina', 'variable', 'Resistência elevada em várias regiões.', 'High resistance in several regions.', 'eucast-2026'),
  ('pneumo', 'ceftriaxona', 'recommended', 'Opção preferida em doença grave.', 'Preferred option in severe disease.', 'idsa-cap-2019'),
  ('pneumo', 'ciprofloxacina', 'variable', 'Atividade fraca; não recomendado.', 'Weak activity; not recommended.', 'eucast-2026'),
  ('pneumo', 'doxiciclina', 'active', 'Ativo em estirpes sensíveis; alternativa.', 'Active against susceptible strains; alternative.', 'dailymed-label'),
  ('entero', 'amoxicilina', 'recommended', 'Ativo em infeções não complicadas.', 'Active in uncomplicated infections.', 'eucast-2026'),
  ('entero', 'amoxicilina-acido-clavulanico', 'active', 'Ativo; não preferido em bacteriemia.', 'Active; not preferred in bacteraemia.', 'eucast-2026'),
  ('entero', 'azitromicina', 'ineffective', 'Sem atividade.', 'No activity.', 'eucast-2026'),
  ('entero', 'ceftriaxona', 'variable', 'Sem atividade fiável; usar ampicilina.', 'No reliable activity; use ampicillin.', 'eucast-2026'),
  ('entero', 'ciprofloxacina', 'variable', 'Atividade variável.', 'Variable activity.', 'eucast-2026'),
  ('entero', 'doxiciclina', 'ineffective', 'Sem atividade.', 'No activity.', 'eucast-2026'),
  ('ecoli', 'amoxicilina', 'variable', 'Depende do antibiograma local.', 'Depends on the local antibiogram.', 'eucast-2026'),
  ('ecoli', 'amoxicilina-acido-clavulanico', 'recommended', 'Boa opção oral em infeções não complicadas.', 'Good oral option in uncomplicated infections.', 'eucast-2026'),
  ('ecoli', 'azitromicina', 'ineffective', 'Resistência elevada.', 'High resistance.', 'eucast-2026'),
  ('ecoli', 'ceftriaxona', 'recommended', 'Opção parenteral de primeira linha.', 'First-line parenteral option.', 'idsa-amr-gn-2025'),
  ('ecoli', 'ciprofloxacina', 'recommended', 'Boa atividade; reservar para casos indicados.', 'Good activity; reserve for indicated cases.', 'idsa-amr-gn-2025'),
  ('ecoli', 'doxiciclina', 'variable', 'Só em estirpes sensíveis.', 'Only for susceptible strains.', 'eucast-2026'),
  ('kleb', 'amoxicilina', 'ineffective', 'Inativa por β-lactamases.', 'Inactivated by beta-lactamases.', 'eucast-2026'),
  ('kleb', 'amoxicilina-acido-clavulanico', 'active', 'Ativo se não houver ESBL.', 'Active if not ESBL-producing.', 'eucast-2026'),
  ('kleb', 'azitromicina', 'ineffective', 'Sem atividade.', 'No activity.', 'eucast-2026'),
  ('kleb', 'ceftriaxona', 'recommended', 'Primeira linha se não houver ESBL.', 'First line if not ESBL-producing.', 'idsa-amr-gn-2025'),
  ('kleb', 'ciprofloxacina', 'active', 'Ativo se sensível; verificar ESBL.', 'Active if susceptible; check for ESBL.', 'eucast-2026'),
  ('kleb', 'doxiciclina', 'ineffective', 'Sem atividade.', 'No activity.', 'eucast-2026'),
  ('pseudo', 'amoxicilina', 'ineffective', 'Inativo.', 'Inactive.', 'eucast-2026'),
  ('pseudo', 'amoxicilina-acido-clavulanico', 'ineffective', 'Inativo.', 'Inactive.', 'eucast-2026'),
  ('pseudo', 'azitromicina', 'ineffective', 'Inativo.', 'Inactive.', 'eucast-2026'),
  ('pseudo', 'ceftriaxona', 'ineffective', 'Inativo.', 'Inactive.', 'eucast-2026'),
  ('pseudo', 'ciprofloxacina', 'active', 'Ativo, mas preferir antipseudomónicos dirigidos.', 'Active, but prefer targeted antipseudomonals.', 'idsa-amr-gn-2025'),
  ('pseudo', 'doxiciclina', 'ineffective', 'Inativo.', 'Inactive.', 'eucast-2026'),
  ('anaer', 'amoxicilina', 'variable', 'Cobertura oral variável.', 'Variable oral coverage.', 'eucast-2026'),
  ('anaer', 'amoxicilina-acido-clavulanico', 'recommended', 'Cobertura anaeróbia fiável.', 'Reliable anaerobic coverage.', 'idsa-amr-gn-2025'),
  ('anaer', 'azitromicina', 'variable', 'Cobertura limitada.', 'Limited coverage.', 'eucast-2026'),
  ('anaer', 'ceftriaxona', 'variable', 'Não cobre Bacteroides fragilis.', 'Does not cover Bacteroides fragilis.', 'eucast-2026'),
  ('anaer', 'ciprofloxacina', 'ineffective', 'Má cobertura anaeróbia.', 'Poor anaerobic coverage.', 'eucast-2026'),
  ('anaer', 'doxiciclina', 'active', 'Ativo acima do diafragma; menos fiável abaixo.', 'Active above the diaphragm; less reliable below.', 'dailymed-label'),
  ('cdiff', 'amoxicilina', 'variable', 'Ativo in vitro, mas não é opção prática.', 'Active in vitro, but not a practical option.', 'eucast-2026'),
  ('cdiff', 'amoxicilina-acido-clavulanico', 'active', 'Ativo, mas não é tratamento de eleição.', 'Active, but not a treatment of choice.', 'eucast-2026'),
  ('cdiff', 'azitromicina', 'ineffective', 'Sem atividade fiável.', 'No reliable activity.', 'eucast-2026'),
  ('cdiff', 'ceftriaxona', 'ineffective', 'Sem atividade.', 'No activity.', 'eucast-2026'),
  ('cdiff', 'ciprofloxacina', 'ineffective', 'Sem atividade.', 'No activity.', 'eucast-2026'),
  ('cdiff', 'doxiciclina', 'ineffective', 'Sem atividade.', 'No activity.', 'eucast-2026'),
  ('myco', 'amoxicilina', 'ineffective', 'Inativo.', 'Inactive.', 'eucast-2026'),
  ('myco', 'amoxicilina-acido-clavulanico', 'ineffective', 'Inativo.', 'Inactive.', 'eucast-2026'),
  ('myco', 'azitromicina', 'recommended', 'Primeira escolha.', 'First choice.', 'idsa-cap-2019'),
  ('myco', 'ceftriaxona', 'ineffective', 'Inativo.', 'Inactive.', 'eucast-2026'),
  ('myco', 'ciprofloxacina', 'variable', 'Atividade variável; menos fiável que macrólidos.', 'Variable activity; less reliable than macrolides.', 'eucast-2026'),
  ('myco', 'doxiciclina', 'recommended', 'Primeira escolha alternativa.', 'Alternative first choice.', 'idsa-cap-2019'),
  ('chlam', 'amoxicilina', 'ineffective', 'Inativo.', 'Inactive.', 'eucast-2026'),
  ('chlam', 'amoxicilina-acido-clavulanico', 'ineffective', 'Inativo.', 'Inactive.', 'eucast-2026'),
  ('chlam', 'azitromicina', 'recommended', 'Primeira escolha em infeção não complicada.', 'First choice in uncomplicated infection.', 'idsa-sti-2021'),
  ('chlam', 'ceftriaxona', 'ineffective', 'Inativo.', 'Inactive.', 'eucast-2026'),
  ('chlam', 'ciprofloxacina', 'variable', 'Atividade limitada; testar suscetibilidade.', 'Limited activity; check susceptibility.', 'eucast-2026'),
  ('chlam', 'doxiciclina', 'recommended', 'Primeira escolha.', 'First choice.', 'idsa-sti-2021'),
  ('dm2-inicial', 'metformina', 'recommended', 'Primeira escolha se tolerada e TFG ≥ 45.', 'First choice if tolerated and eGFR ≥ 45.', 'ada-2026'),
  ('dm2-inicial', 'gliclazida', 'active', 'Alternativa se metformina contraindicada.', 'Alternative if metformin is contraindicated.', 'ada-2026'),
  ('dm2-inicial', 'empagliflozina', 'active', 'Pode usar desde o início se DCV/DRC/IC.', 'May be used from the start with CVD/CKD/HF.', 'ada-2026'),
  ('dm2-inicial', 'insulina-nph', 'ineffective', 'Não indicada de rotina na fase inicial.', 'Not routinely indicated at the initial stage.', 'ada-2026'),
  ('dm2-intens', 'metformina', 'recommended', 'Manter como base na associação.', 'Keep as the backbone of combination therapy.', 'ada-2026'),
  ('dm2-intens', 'gliclazida', 'active', 'Associar à metformina.', 'Add to metformin.', 'ada-2026'),
  ('dm2-intens', 'empagliflozina', 'recommended', 'Associação preferida com benefício de órgão.', 'Preferred combination with organ benefit.', 'ada-2026'),
  ('dm2-intens', 'insulina-nph', 'active', 'Opção se HbA1c muito elevada.', 'Option if HbA1c is very high.', 'ada-2026'),
  ('dm2-avanc', 'metformina', 'active', 'Manter se tolerada.', 'Keep if tolerated.', 'ada-2026'),
  ('dm2-avanc', 'gliclazida', 'active', 'Opção em recursos limitados.', 'Option in resource-limited settings.', 'ada-2026'),
  ('dm2-avanc', 'empagliflozina', 'active', 'Associar, mas frequentemente insuficiente em monoterapia.', 'Add on, but often insufficient as monotherapy.', 'ada-2026'),
  ('dm2-avanc', 'insulina-nph', 'recommended', 'Insulina basal (NPH) indicada.', 'Basal insulin (NPH) indicated.', 'ada-2026'),
  ('dcv', 'metformina', 'active', 'Base terapêutica.', 'Therapeutic backbone.', 'ada-2026'),
  ('dcv', 'gliclazida', 'variable', 'Sem benefício cardiovascular demonstrado.', 'No demonstrated cardiovascular benefit.', 'ada-2026'),
  ('dcv', 'empagliflozina', 'recommended', 'Benefício cardiovascular comprovado.', 'Proven cardiovascular benefit.', 'ada-2026'),
  ('dcv', 'insulina-nph', 'active', 'Controlo glicémico; sem benefício CV específico.', 'Glycaemic control; no specific CV benefit.', 'ada-2026'),
  ('drc', 'metformina', 'active', 'Ajustar dose; parar se TFG < 30.', 'Adjust dose; stop if eGFR < 30.', 'ada-2026'),
  ('drc', 'gliclazida', 'variable', 'Usar com cautela; risco de hipoglicemia.', 'Use with caution; risk of hypoglycaemia.', 'ada-2026'),
  ('drc', 'empagliflozina', 'recommended', 'Nefroproteção demonstrada.', 'Proven nephroprotection.', 'ada-2026'),
  ('drc', 'insulina-nph', 'active', 'Necessita ajuste de dose.', 'Requires dose adjustment.', 'ada-2026'),
  ('ic', 'metformina', 'variable', 'Cautela em IC descompensada.', 'Caution in decompensated HF.', 'ada-2026'),
  ('ic', 'gliclazida', 'ineffective', 'Evitar; retenção hídrica.', 'Avoid; fluid retention.', 'ada-2026'),
  ('ic', 'empagliflozina', 'recommended', 'Reduz hospitalizações por IC.', 'Reduces HF hospitalisations.', 'ada-2026'),
  ('ic', 'insulina-nph', 'active', 'Opção se necessário; monitorizar fluidos.', 'Option if needed; monitor fluids.', 'ada-2026'),
  ('obes', 'metformina', 'active', 'Neutro ou ligeira perda de peso.', 'Neutral or slight weight loss.', 'ada-2026'),
  ('obes', 'gliclazida', 'variable', 'Ganho de peso.', 'Weight gain.', 'ada-2026'),
  ('obes', 'empagliflozina', 'recommended', 'Perda de peso moderada.', 'Moderate weight loss.', 'ada-2026'),
  ('obes', 'insulina-nph', 'variable', 'Ganho de peso.', 'Weight gain.', 'ada-2026'),
  ('gravidez', 'metformina', 'active', 'Pode ser usado em casos selecionados.', 'May be used in selected cases.', 'ada-2026'),
  ('gravidez', 'gliclazida', 'variable', 'Preferir insulina; gliclazida é opção.', 'Prefer insulin; gliclazide is an option.', 'ada-2026'),
  ('gravidez', 'empagliflozina', 'ineffective', 'Contraindicada.', 'Contraindicated.', 'ada-2026'),
  ('gravidez', 'insulina-nph', 'recommended', 'Tratamento de escolha.', 'Treatment of choice.', 'ada-2026')
)
INSERT INTO public.comparison_coverage
  (target_id, drug_id, level, note_pt, note_en, source_id, source_locator, off_label, status, reviewed_at, next_review_at, is_archived)
SELECT
  t.id,
  d.id,
  c.level,
  c.note_pt,
  c.note_en,
  s.id,
  CASE c.source_slug
    WHEN 'eucast-2026' THEN 'EUCAST breakpoints 2026'
    WHEN 'idsa-cap-2019' THEN 'IDSA/ATS CAP 2019 — recomendações terapêuticas'
    WHEN 'idsa-mrsa-2011' THEN 'IDSA MRSA 2011 — recomendações terapêuticas'
    WHEN 'idsa-amr-gn-2025' THEN 'IDSA AMR Gram-negative 2025'
    WHEN 'idsa-sti-2021' THEN 'CDC/IDSA STI 2021 — esquemas recomendados'
    WHEN 'dailymed-label' THEN 'DailyMed — rotulo aprovado, secção de indicações'
    WHEN 'ada-2026' THEN 'ADA Standards of Care 2026'
    ELSE ''
  END,
  false,
  'published',
  now(),
  now() + interval '1 year',
  false
FROM cells c
JOIN public.comparison_targets t ON t.slug = c.target_slug AND t.is_archived = false
JOIN public.drugs d ON d.slug = c.drug_slug AND d.is_archived = false
JOIN public.comparison_sources s ON s.slug = c.source_slug AND s.is_archived = false
ON CONFLICT (target_id, drug_id) DO UPDATE SET
  level = EXCLUDED.level,
  note_pt = EXCLUDED.note_pt,
  note_en = EXCLUDED.note_en,
  source_id = EXCLUDED.source_id,
  source_locator = EXCLUDED.source_locator,
  off_label = EXCLUDED.off_label,
  status = 'published',
  reviewed_at = EXCLUDED.reviewed_at,
  next_review_at = EXCLUDED.next_review_at,
  is_archived = false,
  archived_at = NULL,
  archived_by = NULL,
  updated_at = now();

-- ============================================================
-- 3. Histórico inicial (auditoria)
-- ============================================================
INSERT INTO public.comparison_coverage_history (coverage_id, action, after, reason)
SELECT cc.id, 'published', to_jsonb(cc), 'seed 316'
FROM public.comparison_coverage cc
WHERE cc.status = 'published' AND cc.is_archived = false
  AND NOT EXISTS (
    SELECT 1 FROM public.comparison_coverage_history h WHERE h.coverage_id = cc.id
  );
