-- 337: Comparador — nova classe "Antimicobacteriais" (ATC J04 na base)
-- Grupo kind 'class' + 6 alvos + cobertura dos 11 fármacos com rótulo FDA.
-- Fontes: DailyMed (rótulos FDA, setid por célula) + openFDA drug/label.
-- Faltam 4 fármacos ativos da classe sem rótulo FDA/DailyMed (etionamida,
-- protionamida, terizidona, capreomicina): sem células, para não inventar.

INSERT INTO public.comparison_groups (slug, name_pt, name_en, kind, scope_class, sort_order, status)
VALUES
  ('antimicobacteriais', 'Antimicobacteriais', 'Antimycobacterials', 'class', 'Antimicobacteriais', 280, 'published')
ON CONFLICT (slug) DO UPDATE SET
  name_pt = EXCLUDED.name_pt,
  name_en = EXCLUDED.name_en,
  kind = EXCLUDED.kind,
  scope_class = EXCLUDED.scope_class,
  sort_order = EXCLUDED.sort_order,
  status = 'published',
  is_archived = false;

INSERT INTO public.comparison_targets
  (group_id, slug, name_pt, name_en, note_pt, note_en, sort_order, requires_second_review, status)
SELECT g.id, v.slug, v.name_pt, v.name_en, v.note_pt, v.note_en, v.sort_order, v.req, 'published'
FROM (VALUES
  ('antimicobacteriais', 'am-tb-sensivel', 'Tuberculose sensível (regime de combinação)', 'Drug-susceptible tuberculosis (combination regimen)', '', '', 10, false),
  ('antimicobacteriais', 'am-tb-resistente', 'Tuberculose resistente à rifampicina e isoniazida', 'Rifampin- and isoniazid-resistant tuberculosis', '', '', 20, false),
  ('antimicobacteriais', 'am-lepra', 'Lepra', 'Leprosy', '', '', 30, false),
  ('antimicobacteriais', 'am-mac', 'Profilaxia de infeção disseminada por MAC', 'Prophylaxis of disseminated MAC infection', '', '', 40, false),
  ('antimicobacteriais', 'am-gram-positivos', 'Infeções por Gram-positivos resistentes', 'Resistant Gram-positive infections', '', '', 50, false),
  ('antimicobacteriais', 'am-gram-negativos', 'Infeções graves por Gram-negativos', 'Serious Gram-negative infections', '', '', 60, false)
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

WITH cells(target_slug, drug_slug, level, note_pt, note_en, source_slug) AS (
  VALUES
  -- Tuberculose sensível
  ('am-tb-sensivel', 'isoniazida', 'recommended', 'Indicado em todas as formas de tuberculose com organismos sensíveis, em associação com outros anti-tuberculosos.', 'Indicated for all forms of tuberculosis with susceptible organisms, in combination with other antituberculosis drugs.', 'dailymed-label'),
  ('am-tb-sensivel', 'rifampicina', 'recommended', 'Indicado no tratamento da tuberculose, em associação com outros anti-tuberculosos.', 'Indicated for the treatment of tuberculosis, in combination with other antituberculosis drugs.', 'dailymed-label'),
  ('am-tb-sensivel', 'pirazinamida', 'recommended', 'Indicado no tratamento inicial da tuberculose ativa em adultos e crianças, em associação com outros anti-tuberculosos.', 'Indicated for the initial treatment of active tuberculosis in adults and children, in combination with other antituberculosis agents.', 'dailymed-label'),
  ('am-tb-sensivel', 'etambutol', 'recommended', 'Indicado no tratamento da tuberculose pulmonar, em associação com pelo menos outro anti-tuberculoso.', 'Indicated for the treatment of pulmonary tuberculosis, in combination with at least one other antituberculosis drug.', 'dailymed-label'),
  ('am-tb-sensivel', 'estreptomicina', 'active', 'Indicado em infeções moderadas a graves por Mycobacterium tuberculosis, incluindo como quarto fármaco do regime.', 'Indicated for moderate to severe infections caused by Mycobacterium tuberculosis, including as a fourth drug in the regimen.', 'dailymed-label'),
  -- Tuberculose resistente
  ('am-tb-resistente', 'bedaquilina', 'recommended', 'Indicado em associação no tratamento de adultos e crianças (a partir dos 2 anos e 8 kg) com tuberculose pulmonar resistente a rifampicina e isoniazida.', 'Indicated as part of combination therapy in adults and children (2 years and older and at least 8 kg) with pulmonary tuberculosis resistant to rifampin and isoniazid.', 'dailymed-label'),
  ('am-tb-resistente', 'cicloserina', 'active', 'Indicado na tuberculose pulmonar e extrapulmonar ativa quando os fármacos de primeira linha são inadequados.', 'Indicated for active pulmonary and extrapulmonary tuberculosis when primary drugs have proved inadequate.', 'dailymed-label'),
  -- Lepra
  ('am-lepra', 'clofazimina', 'recommended', 'Indicado no tratamento da lepra lepromatosa, incluindo casos resistentes à dapsona e complicados por eritema nodoso leproso.', 'Indicated for the treatment of lepromatous leprosy, including dapsone-resistant cases and cases complicated by erythema nodosum leprosum.', 'dailymed-label'),
  -- Profilaxia MAC
  ('am-mac', 'rifabutina', 'recommended', 'Indicado na prevenção da doença disseminada por complexo Mycobacterium avium (MAC) em doentes com infeção avançada pelo VIH.', 'Indicated for the prevention of disseminated Mycobacterium avium complex (MAC) disease in patients with advanced HIV infection.', 'dailymed-label'),
  -- Gram-positivos
  ('am-gram-positivos', 'linezolida', 'recommended', 'Indicado em pneumonia hospitalar, pneumonia adquirida na comunidade, infeções complicadas da pele e tecidos moles e infeções por Enterococcus faecium resistente à vancomicina.', 'Indicated for nosocomial pneumonia, community-acquired pneumonia, complicated skin and skin structure infections and vancomycin-resistant Enterococcus faecium infections.', 'dailymed-label'),
  -- Gram-negativos
  ('am-gram-negativos', 'amicacina', 'recommended', 'Indicado no tratamento de curto prazo de infeções graves por Gram-negativos sensíveis, incluindo Pseudomonas, E. coli, Proteus, Klebsiella e Acinetobacter.', 'Indicated for the short-term treatment of serious infections due to susceptible Gram-negative bacteria, including Pseudomonas, E. coli, Proteus, Klebsiella and Acinetobacter.', 'dailymed-label')
)
INSERT INTO public.comparison_coverage
  (target_id, drug_id, level, note_pt, note_en, source_id, source_locator, off_label, status, reviewed_at, next_review_at, is_archived)
SELECT
  t.id, d.id, c.level, c.note_pt, c.note_en, s.id,
  'DailyMed — rotulo aprovado (setid ' ||
  CASE c.drug_slug
    WHEN 'isoniazida' THEN '312cd403-b211-64ef-e063-6394a90aab88'
    WHEN 'rifampicina' THEN '50f706f9-5003-4e15-bece-85b6213b1f5c'
    WHEN 'pirazinamida' THEN '262d8829-728c-48db-b89b-88d13b87e684'
    WHEN 'etambutol' THEN '1b9fbe16-edfc-44b6-b8d8-5c5a9d7558e1'
    WHEN 'estreptomicina' THEN 'abd1f64e-4283-4370-aae8-3666316aa36e'
    WHEN 'bedaquilina' THEN '1534c9ae-4948-4cf4-9f66-222a99db6d0e'
    WHEN 'cicloserina' THEN '8e7e2665-7a3d-3f54-9f92-5fe9845f02ef9'
    WHEN 'clofazimina' THEN '2e07448f-f888-4747-80ab-570c1b621250'
    WHEN 'rifabutina' THEN 'df7d4103-42e4-4e4f-e053-2a95a90a8ce8'
    WHEN 'linezolida' THEN 'a287cdf4-47a8-459f-8890-86181af5e836'
    WHEN 'amicacina' THEN '840ba25a-d60c-4f0d-a084-71b0c68237df'
    ELSE ''
  END || '); confirmado em openFDA drug/label',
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

INSERT INTO public.comparison_coverage_history (coverage_id, action, after, reason)
SELECT cc.id, 'published', to_jsonb(cc), 'seed 337'
FROM public.comparison_coverage cc
JOIN public.comparison_targets t ON t.id = cc.target_id
JOIN public.comparison_groups g ON g.id = t.group_id
WHERE g.slug = 'antimicobacteriais'
  AND cc.status = 'published' AND cc.is_archived = false
  AND NOT EXISTS (
    SELECT 1 FROM public.comparison_coverage_history h WHERE h.coverage_id = cc.id
  );
