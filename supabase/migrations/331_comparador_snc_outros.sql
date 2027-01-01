-- 331: Comparador — nova classe "Outros do Sistema Nervoso" (SNC outros)
-- Grupo kind 'class' + 3 alvos + cobertura dos 2 fármacos ativos da classe.
-- Fontes: apenas já estabelecida — dailymed-label (rótulos aprovados).

-- ============================================================
-- 1. Grupo por classe terapêutica
-- ============================================================
INSERT INTO public.comparison_groups (slug, name_pt, name_en, kind, scope_class, sort_order, status)
VALUES
  ('snc_outros', 'Outros do Sistema Nervoso', 'Other nervous system drugs', 'class', 'Outros do Sistema Nervoso', 220, 'published')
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
  ('snc_outros', 'snc-alzheimer-leve', 'Doença de Alzheimer leve a moderada', 'Mild to moderate Alzheimer disease', '', '', 10, false),
  ('snc_outros', 'snc-alzheimer-moderada-grave', 'Doença de Alzheimer moderada a grave', 'Moderate to severe Alzheimer disease', '', '', 20, false),
  ('snc_outros', 'snc-gravidez', 'Gravidez e amamentação', 'Pregnancy and breastfeeding', '', '', 30, true)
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
-- 3. Cobertura — Outros do Sistema Nervoso
-- ============================================================
WITH cells(target_slug, drug_slug, level, note_pt, note_en, source_slug) AS (
  VALUES
  ('snc-alzheimer-leve', 'donepezilo', 'recommended', 'Inibidor da colinesterase de primeira linha na doença de Alzheimer leve a moderada.', 'First-line cholinesterase inhibitor in mild to moderate Alzheimer disease.', 'dailymed-label'),
  ('snc-alzheimer-leve', 'memantina', 'variable', 'Menos útil em doença leve; reservar para moderada a grave.', 'Less useful in mild disease; reserve for moderate to severe.', 'dailymed-label'),
  ('snc-alzheimer-moderada-grave', 'memantina', 'recommended', 'Antagonista do NMDA na doença de Alzheimer moderada a grave.', 'NMDA antagonist in moderate to severe Alzheimer disease.', 'dailymed-label'),
  ('snc-alzheimer-moderada-grave', 'donepezilo', 'active', 'Pode manter-se em doença moderada; rever benefício.', 'May be continued in moderate disease; review benefit.', 'dailymed-label'),
  ('snc-gravidez', 'donepezilo', 'variable', 'Dados limitados; não indicado na gravidez.', 'Limited data; not indicated in pregnancy.', 'dailymed-label'),
  ('snc-gravidez', 'memantina', 'variable', 'Dados limitados; não indicado na gravidez.', 'Limited data; not indicated in pregnancy.', 'dailymed-label')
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
SELECT cc.id, 'published', to_jsonb(cc), 'seed 331'
FROM public.comparison_coverage cc
JOIN public.comparison_targets t ON t.id = cc.target_id
JOIN public.comparison_groups g ON g.id = t.group_id
WHERE g.slug = 'snc_outros'
  AND cc.status = 'published' AND cc.is_archived = false
  AND NOT EXISTS (
    SELECT 1 FROM public.comparison_coverage_history h WHERE h.coverage_id = cc.id
  );
