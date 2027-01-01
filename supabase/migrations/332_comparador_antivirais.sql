-- 332: Comparador — nova classe "Antivíricos" (ATC J05)
-- Grupo kind 'class' + 4 alvos + cobertura do único fármaco ativo da classe.
-- Fontes: apenas já estabelecida — dailymed-label (rótulos aprovados).

-- ============================================================
-- 1. Grupo por classe terapêutica
-- ============================================================
INSERT INTO public.comparison_groups (slug, name_pt, name_en, kind, scope_class, sort_order, status)
VALUES
  ('antivirais', 'Antivíricos', 'Antivirals', 'class', 'Antivirais', 230, 'published')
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
  ('antivirais', 'av-herpes-simplex', 'Infeção por herpes simplex', 'Herpes simplex infection', 'Cutânea, genital e encefalite', 'Cutaneous, genital and encephalitis', 10, false),
  ('antivirais', 'av-varicela-zoster', 'Varicela e herpes zoster', 'Varicella and herpes zoster', '', '', 20, false),
  ('antivirais', 'av-imunossuprimidos', 'Herpes em imunocomprometidos', 'Herpes in immunocompromised patients', 'Tratamento e profilaxia', 'Treatment and prophylaxis', 30, false),
  ('antivirais', 'av-gravidez', 'Gravidez e amamentação', 'Pregnancy and breastfeeding', '', '', 40, true)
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
-- 3. Cobertura — Antivíricos
-- ============================================================
WITH cells(target_slug, drug_slug, level, note_pt, note_en, source_slug) AS (
  VALUES
  ('av-herpes-simplex', 'aciclovir', 'recommended', 'Antiviral de primeira linha na infeção por herpes simplex.', 'First-line antiviral in herpes simplex infection.', 'dailymed-label'),
  ('av-varicela-zoster', 'aciclovir', 'recommended', 'Tratamento de varicela e herpes zoster; iniciar precocemente.', 'Treatment of varicella and herpes zoster; start early.', 'dailymed-label'),
  ('av-imunossuprimidos', 'aciclovir', 'recommended', 'Tratamento e profilaxia de infeções herpéticas em imunocomprometidos.', 'Treatment and prophylaxis of herpetic infections in immunocompromised patients.', 'dailymed-label'),
  ('av-gravidez', 'aciclovir', 'active', 'Opção no herpes genital e na varicela da gravidez.', 'An option in genital herpes and varicella in pregnancy.', 'dailymed-label')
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
SELECT cc.id, 'published', to_jsonb(cc), 'seed 332'
FROM public.comparison_coverage cc
JOIN public.comparison_targets t ON t.id = cc.target_id
JOIN public.comparison_groups g ON g.id = t.group_id
WHERE g.slug = 'antivirais'
  AND cc.status = 'published' AND cc.is_archived = false
  AND NOT EXISTS (
    SELECT 1 FROM public.comparison_coverage_history h WHERE h.coverage_id = cc.id
  );
