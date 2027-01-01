-- 333: Comparador — nova classe "Antipsicóticos" (ATC N05A)
-- Grupo kind 'class' + 6 alvos + cobertura dos 9 fármacos ativos da classe.
-- Fontes: apenas já estabelecida — dailymed-label (rótulos aprovados).

-- ============================================================
-- 1. Grupo por classe terapêutica
-- ============================================================
INSERT INTO public.comparison_groups (slug, name_pt, name_en, kind, scope_class, sort_order, status)
VALUES
  ('antipsicoticos', 'Antipsicóticos', 'Antipsychotics', 'class', 'Antipsicóticos', 240, 'published')
ON CONFLICT (slug) DO UPDATE SET
  name_pt = EXCLUDED.name_pt,
  name_en = EXCLUDED.name_en,
  kind = EXCLUDED.kind,
  scope_class = EXCLUDED.scope_class,
  sort_order = EXCLUDED.sort_order,
  status = 'published',
  is_archived = false;

-- ============================================================
-- 2. Alvos
-- ============================================================
INSERT INTO public.comparison_targets
  (group_id, slug, name_pt, name_en, note_pt, note_en, sort_order, requires_second_review, status)
SELECT g.id, v.slug, v.name_pt, v.name_en, v.note_pt, v.note_en, v.sort_order, v.req, 'published'
FROM (VALUES
  ('antipsicoticos', 'ap-esquizofrenia', 'Esquizofrenia', 'Schizophrenia', 'Fase aguda e manutenção', 'Acute phase and maintenance', 10, false),
  ('antipsicoticos', 'ap-bipolar', 'Mania e perturbação bipolar', 'Mania and bipolar disorder', '', '', 20, false),
  ('antipsicoticos', 'ap-agitacao', 'Agitação e agressividade aguda', 'Acute agitation and aggression', '', '', 30, false),
  ('antipsicoticos', 'ap-depressao-resistente', 'Depressão resistente', 'Treatment-resistant depression', 'Terapêutica adjuvante', 'Add-on therapy', 40, false),
  ('antipsicoticos', 'ap-tic', 'Tiques e síndrome de Tourette', 'Tics and Tourette syndrome', '', '', 50, false),
  ('antipsicoticos', 'ap-gravidez', 'Gravidez e amamentação', 'Pregnancy and breastfeeding', '', '', 60, true)
) AS v(group_slug, slug, name_pt, name_en, note_pt, note_en, sort_order, req)
JOIN public.comparison_groups g ON g.slug = v.group_slug
ON CONFLICT (group_id, slug) DO UPDATE SET
  name_pt = EXCLUDED.name_pt,
  name_en = EXCLUDED.name_en,
  note_pt = EXCLUDED.note_pt,
  note_en = EXCLUDED.note_en,
  sort_order = EXCLUDED.sort_order,
  requires_second_review = EXCLUDED.requires_second_review,
  status = 'published',
  is_archived = false;

-- ============================================================
-- 3. Cobertura — Antipsicóticos
-- ============================================================
WITH cells(target_slug, drug_slug, level, note_pt, note_en, source_slug) AS (
  VALUES
  -- Esquizofrenia
  ('ap-esquizofrenia', 'clozapina', 'recommended', 'Antipsicótico de escolha na esquizofrenia resistente; vigiar agranulocitose.', 'Antipsychotic of choice in resistant schizophrenia; monitor for agranulocytosis.', 'dailymed-label'),
  ('ap-esquizofrenia', 'olanzapina', 'recommended', 'Antipsicótico atípico eficaz; risco metabólico.', 'Effective atypical antipsychotic; metabolic risk.', 'dailymed-label'),
  ('ap-esquizofrenia', 'quetiapina', 'recommended', 'Antipsicótico atípico eficaz; sedação frequente.', 'Effective atypical antipsychotic; frequent sedation.', 'dailymed-label'),
  ('ap-esquizofrenia', 'risperidona', 'recommended', 'Antipsicótico atípico eficaz; risco de hiperprolactinemia.', 'Effective atypical antipsychotic; risk of hyperprolactinaemia.', 'dailymed-label'),
  ('ap-esquizofrenia', 'aripiprazol', 'recommended', 'Antipsicótico atípico eficaz; menos efeitos metabólicos.', 'Effective atypical antipsychotic; fewer metabolic effects.', 'dailymed-label'),
  ('ap-esquizofrenia', 'haloperidol', 'active', 'Antipsicótico típico de referência; risco de sintomas extrapiramidais.', 'Reference typical antipsychotic; risk of extrapyramidal symptoms.', 'dailymed-label'),
  ('ap-esquizofrenia', 'clorpromazina', 'active', 'Antipsicótico típico eficaz; efeitos extrapiramidais e sedação.', 'Effective typical antipsychotic; extrapyramidal effects and sedation.', 'dailymed-label'),
  ('ap-esquizofrenia', 'pimozida', 'variable', 'Antipsicótico típico; uso restrito por risco de QT.', 'Typical antipsychotic; restricted use due to QT risk.', 'dailymed-label'),
  -- Mania e perturbação bipolar
  ('ap-bipolar', 'litio', 'recommended', 'Estabilizador do humor de primeira linha; exige monitorização sérica.', 'First-line mood stabiliser; requires serum monitoring.', 'dailymed-label'),
  ('ap-bipolar', 'olanzapina', 'recommended', 'Opção na mania e manutenção bipolar.', 'An option in mania and bipolar maintenance.', 'dailymed-label'),
  ('ap-bipolar', 'quetiapina', 'recommended', 'Opção na mania e depressão bipolar.', 'An option in mania and bipolar depression.', 'dailymed-label'),
  ('ap-bipolar', 'aripiprazol', 'recommended', 'Opção na mania e manutenção bipolar.', 'An option in mania and bipolar maintenance.', 'dailymed-label'),
  ('ap-bipolar', 'haloperidol', 'active', 'Opção na mania aguda.', 'An option in acute mania.', 'dailymed-label'),
  ('ap-bipolar', 'risperidona', 'active', 'Opção na mania aguda.', 'An option in acute mania.', 'dailymed-label'),
  ('ap-bipolar', 'clorpromazina', 'active', 'Opção na mania; efeitos adversos frequentes.', 'An option in mania; frequent adverse effects.', 'dailymed-label'),
  ('ap-bipolar', 'clozapina', 'active', 'Opção em perturbação bipolar resistente.', 'An option in resistant bipolar disorder.', 'dailymed-label'),
  -- Agitação e agressividade aguda
  ('ap-agitacao', 'haloperidol', 'recommended', 'Antipsicótico de escolha na agitação aguda.', 'Antipsychotic of choice in acute agitation.', 'dailymed-label'),
  ('ap-agitacao', 'olanzapina', 'active', 'Opção na agitação aguda.', 'An option in acute agitation.', 'dailymed-label'),
  ('ap-agitacao', 'risperidona', 'active', 'Opção na agitação aguda.', 'An option in acute agitation.', 'dailymed-label'),
  ('ap-agitacao', 'aripiprazol', 'active', 'Opção na agitação aguda.', 'An option in acute agitation.', 'dailymed-label'),
  ('ap-agitacao', 'clorpromazina', 'active', 'Sedativo em agitação psicótica.', 'Sedative in psychotic agitation.', 'dailymed-label'),
  -- Depressão resistente
  ('ap-depressao-resistente', 'quetiapina', 'active', 'Adjuvante na depressão major resistente.', 'Add-on in treatment-resistant major depression.', 'dailymed-label'),
  ('ap-depressao-resistente', 'aripiprazol', 'active', 'Adjuvante na depressão major resistente.', 'Add-on in treatment-resistant major depression.', 'dailymed-label'),
  -- Tiques e síndrome de Tourette
  ('ap-tic', 'pimozida', 'recommended', 'Opção em tiques e síndrome de Tourette.', 'An option in tics and Tourette syndrome.', 'dailymed-label'),
  ('ap-tic', 'haloperidol', 'active', 'Opção em tiques e síndrome de Tourette.', 'An option in tics and Tourette syndrome.', 'dailymed-label'),
  ('ap-tic', 'risperidona', 'active', 'Opção em tiques e síndrome de Tourette.', 'An option in tics and Tourette syndrome.', 'dailymed-label'),
  -- Gravidez e amamentação
  ('ap-gravidez', 'litio', 'ineffective', 'Evitar no 1.º trimestre; risco de anomalias cardiovasculares.', 'Avoid in the 1st trimester; risk of cardiovascular anomalies.', 'dailymed-label'),
  ('ap-gravidez', 'olanzapina', 'variable', 'Dados limitados; usar apenas se necessário.', 'Limited data; use only if needed.', 'dailymed-label'),
  ('ap-gravidez', 'quetiapina', 'variable', 'Dados limitados; usar apenas se necessário.', 'Limited data; use only if needed.', 'dailymed-label'),
  ('ap-gravidez', 'risperidona', 'variable', 'Dados limitados; usar apenas se necessário.', 'Limited data; use only if needed.', 'dailymed-label'),
  ('ap-gravidez', 'aripiprazol', 'variable', 'Dados limitados; usar apenas se necessário.', 'Limited data; use only if needed.', 'dailymed-label'),
  ('ap-gravidez', 'clozapina', 'variable', 'Dados limitados; usar apenas se necessário.', 'Limited data; use only if needed.', 'dailymed-label'),
  ('ap-gravidez', 'haloperidol', 'variable', 'Dados limitados; usar apenas se necessário.', 'Limited data; use only if needed.', 'dailymed-label'),
  ('ap-gravidez', 'clorpromazina', 'variable', 'Dados limitados; usar apenas se necessário.', 'Limited data; use only if needed.', 'dailymed-label'),
  ('ap-gravidez', 'pimozida', 'variable', 'Dados limitados; evitar.', 'Limited data; avoid.', 'dailymed-label')
)
INSERT INTO public.comparison_coverage
  (target_id, drug_id, level, note_pt, note_en, source_id, source_locator, off_label, status, reviewed_at, next_review_at, is_archived)
SELECT
  t.id, d.id, c.level, c.note_pt, c.note_en, s.id,
  'DailyMed — rotulo aprovado',
  false, 'published', now(), now() + interval '1 year', false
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

-- Histórico (auditoria)
INSERT INTO public.comparison_coverage_history (coverage_id, action, after, reason)
SELECT cc.id, 'published', to_jsonb(cc), 'seed 333'
FROM public.comparison_coverage cc
JOIN public.comparison_targets t ON t.id = cc.target_id
JOIN public.comparison_groups g ON g.id = t.group_id
WHERE g.slug = 'antipsicoticos'
  AND cc.status = 'published' AND cc.is_archived = false
  AND NOT EXISTS (
    SELECT 1 FROM public.comparison_coverage_history h WHERE h.coverage_id = cc.id
  );
