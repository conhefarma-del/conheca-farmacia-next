-- 319: Comparador — completar classe Antidepressivos (ATC N06A)
-- Adiciona imipramina e mirtazapina (já existentes em public.drugs) aos 5 alvos.
-- Corrige também a classificação da loratadina (ATC R06AX13, anti-histamínico),
-- que estava por erro na classe Antidepressivos; passa para a classe onde o site
-- agrupa os restantes R06 (respiratorios).
-- Fontes: apenas já estabelecidas — nice-ng222, dailymed-label.

-- ============================================================
-- 1. Correção de classificação ATC (R06AX13 não é antidepressivo)
-- ============================================================
UPDATE public.drugs
SET class_id = (SELECT id FROM public.drug_classes WHERE slug = 'respiratorios'),
    updated_at = now()
WHERE slug = 'loratadina'
  AND class_id = (SELECT id FROM public.drug_classes WHERE slug = 'antidepressivos');

-- ============================================================
-- 2. Cobertura — Antidepressivos (fármacos em falta)
-- ============================================================
WITH cells(target_slug, drug_slug, level, note_pt, note_en, source_slug) AS (
  VALUES
  ('ad-depressao', 'imipramina', 'active', 'Tricíclico eficaz, mas com mais efeitos adversos que os ISRS.', 'Effective tricyclic, but with more adverse effects than SSRIs.', 'nice-ng222'),
  ('ad-depressao', 'mirtazapina', 'active', 'Antidepressivo eficaz; útil com insónia ou perda de apetite.', 'Effective antidepressant; useful with insomnia or loss of appetite.', 'nice-ng222'),
  ('ad-ansiedade', 'imipramina', 'variable', 'Limitada por sedação e efeitos anticolinérgicos.', 'Limited by sedation and anticholinergic effects.', 'nice-ng222'),
  ('ad-ansiedade', 'mirtazapina', 'variable', 'Evidência limitada na ansiedade generalizada; sedação marcada.', 'Limited evidence in generalised anxiety; marked sedation.', 'nice-ng222'),
  ('ad-dor-neuropatica', 'imipramina', 'active', 'Opção em dor neuropática; amitriptilina é preferida.', 'Option in neuropathic pain; amitriptyline is preferred.', 'dailymed-label'),
  ('ad-dor-neuropatica', 'mirtazapina', 'variable', 'Evidência limitada.', 'Limited evidence.', 'dailymed-label'),
  ('ad-idosos', 'imipramina', 'variable', 'Evitar se possível: quedas, confusão e retenção urinária.', 'Avoid if possible: falls, confusion and urinary retention.', 'nice-ng222'),
  ('ad-idosos', 'mirtazapina', 'active', 'Opção; sedação e hiponatremia; iniciar em dose baixa.', 'An option; sedation and hyponatraemia; start at low dose.', 'nice-ng222'),
  ('ad-gravidez', 'imipramina', 'variable', 'Dados limitados; evitar se possível.', 'Limited data; avoid if possible.', 'dailymed-label'),
  ('ad-gravidez', 'mirtazapina', 'variable', 'Dados limitados; preferir sertralina.', 'Limited data; prefer sertraline.', 'dailymed-label')
)
INSERT INTO public.comparison_coverage
  (target_id, drug_id, level, note_pt, note_en, source_id, source_locator, off_label, status, reviewed_at, next_review_at, is_archived)
SELECT
  t.id, d.id, c.level, c.note_pt, c.note_en, s.id,
  CASE c.source_slug
    WHEN 'nice-ng222' THEN 'NICE NG222 — depressao em adultos'
    WHEN 'dailymed-label' THEN 'DailyMed — rotulo aprovado'
    ELSE ''
  END,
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

-- ============================================================
-- 3. Histórico (auditoria)
-- ============================================================
INSERT INTO public.comparison_coverage_history (coverage_id, action, after, reason)
SELECT cc.id, 'published', to_jsonb(cc), 'seed 319'
FROM public.comparison_coverage cc
JOIN public.comparison_targets t ON t.id = cc.target_id
JOIN public.comparison_groups g ON g.id = t.group_id
WHERE g.slug = 'antidepressivos'
  AND cc.status = 'published' AND cc.is_archived = false
  AND NOT EXISTS (
    SELECT 1 FROM public.comparison_coverage_history h WHERE h.coverage_id = cc.id
  );
