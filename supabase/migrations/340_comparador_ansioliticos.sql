-- 340: Comparador — nova classe "Ansiolíticos e Hipnóticos" (ATC N05/R06/N03 na base)
-- Rotulos DailyMed (setid por célula), confirmados em openFDA drug/label.

INSERT INTO public.comparison_groups (slug, name_pt, name_en, kind, scope_class, sort_order, status)
VALUES ('ansioliticos', 'Ansiolíticos e Hipnóticos', 'Anxiolytics & Hypnotics', 'class', 'Ansiolíticos e Hipnóticos', 300, 'published')
ON CONFLICT (slug) DO UPDATE SET
  name_pt = EXCLUDED.name_pt, name_en = EXCLUDED.name_en, kind = EXCLUDED.kind,
  scope_class = EXCLUDED.scope_class, sort_order = EXCLUDED.sort_order,
  status = 'published', is_archived = false;

INSERT INTO public.comparison_targets
  (group_id, slug, name_pt, name_en, note_pt, note_en, sort_order, requires_second_review, status)
SELECT g.id, v.slug, v.name_pt, v.name_en, v.note_pt, v.note_en, v.sort_order, v.req, 'published'
FROM (VALUES
  ('ansioliticos', 'an-ansiedade', 'Ansiedade e perturbação de ansiedade generalizada', 'Anxiety and generalised anxiety disorder', '', '', 10, false),
  ('ansioliticos', 'an-panico', 'Perturbação de pânico', 'Panic disorder', '', '', 20, false),
  ('ansioliticos', 'an-insonia', 'Insónia', 'Insomnia', '', '', 30, false),
  ('ansioliticos', 'an-convulsoes', 'Convulsões e epilepsia', 'Seizures and epilepsy', '', '', 40, false),
  ('ansioliticos', 'an-alergias', 'Alergias e prurido', 'Allergies and pruritus', '', '', 50, false),
  ('ansioliticos', 'an-nausea-sedacao', 'Náuseas, vómitos e sedação', 'Nausea, vomiting and sedation', '', '', 60, false),
  ('ansioliticos', 'an-abstinencia-alcool', 'Abstinência alcoólica', 'Alcohol withdrawal', '', '', 70, false)
) AS v(group_slug, slug, name_pt, name_en, note_pt, note_en, sort_order, req)
JOIN public.comparison_groups g ON g.slug = v.group_slug
ON CONFLICT (group_id, slug) DO UPDATE SET
  name_pt = EXCLUDED.name_pt, name_en = EXCLUDED.name_en, note_pt = EXCLUDED.note_pt, note_en = EXCLUDED.note_en,
  sort_order = EXCLUDED.sort_order, requires_second_review = EXCLUDED.requires_second_review,
  status = 'published', is_archived = false;

WITH cells(target_slug, drug_slug, level, note_pt, note_en, source_slug) AS (
  VALUES
  -- Ansiedade
  ('an-ansiedade', 'hidroxizina', 'recommended', 'Indicado no alívio sintomático da ansiedade e tensão associadas a psiconeurose e como adjuvante em doenças orgânicas com ansiedade.', 'Indicated for symptomatic relief of anxiety and tension associated with psychoneurosis and as an adjunct in organic disease states in which anxiety is manifested.', 'dailymed-label'),
  ('an-ansiedade', 'lorazepam', 'recommended', 'Indicado na gestão de perturbações de ansiedade ou no alívio de curta duração dos sintomas de ansiedade.', 'Indicated for the management of anxiety disorders or for the short-term relief of the symptoms of anxiety.', 'dailymed-label'),
  ('an-ansiedade', 'alprazolam', 'recommended', 'Indicado no tratamento agudo da perturbação de ansiedade generalizada em adultos.', 'Indicated for the acute treatment of generalised anxiety disorder in adults.', 'dailymed-label'),
  ('an-ansiedade', 'diazepam', 'recommended', 'Indicado na gestão de perturbações de ansiedade ou no alívio de curta duração dos sintomas de ansiedade.', 'Indicated for the management of anxiety disorders or for the short-term relief of the symptoms of anxiety.', 'dailymed-label'),
  -- Perturbação de pânico
  ('an-panico', 'alprazolam', 'recommended', 'Indicado no tratamento da perturbação de pânico, com ou sem agorafobia, em adultos.', 'Indicated for the treatment of panic disorder, with or without agoraphobia, in adults.', 'dailymed-label'),
  ('an-panico', 'clonazepam', 'recommended', 'Indicado no tratamento da perturbação de pânico, com ou sem agorafobia.', 'Indicated for the treatment of panic disorder, with or without agoraphobia.', 'dailymed-label'),
  -- Insónia
  ('an-insonia', 'zolpidem', 'recommended', 'Indicado no tratamento de curta duração da insónia caracterizada por dificuldade em adormecer e/ou em manter o sono.', 'Indicated for the short-term treatment of insomnia characterised by difficulties with sleep onset and/or sleep maintenance.', 'dailymed-label'),
  -- Convulsões
  ('an-convulsoes', 'clonazepam', 'recommended', 'Indicado isoladamente ou em associação em crises de ausência, mioclónicas e atónicas, incluindo o síndrome de Lennox-Gastaut.', 'Indicated alone or as an adjunct for absence, myoclonic and akinetic seizures, including Lennox-Gastaut syndrome.', 'dailymed-label'),
  -- Alergias e prurido
  ('an-alergias', 'hidroxizina', 'active', 'Indicado no prurido devido a condições alérgicas e no prurido mediado por histamina.', 'Indicated for pruritus due to allergic conditions and histamine-mediated pruritus.', 'dailymed-label'),
  ('an-alergias', 'prometazina', 'recommended', 'Indicado em rinite alérgica, conjuntivite alérgica, urticária e angioedema, e como adjuvante em reações anafiláticas.', 'Indicated for allergic rhinitis, allergic conjunctivitis, urticaria and angioedema, and as an adjunct in anaphylactic reactions.', 'dailymed-label'),
  ('an-alergias', 'difenidramina', 'active', 'Indicado no alívio temporário de sintomas de alergia respiratória e do resfriado comum (rinorreia, espirros, olhos lacrimejantes e prurido nasal ou da garganta).', 'Indicated for temporary relief of symptoms of upper respiratory allergy and the common cold (runny nose, sneezing, itchy watery eyes and itching of the nose or throat).', 'dailymed-label'),
  -- Náuseas, vómitos e sedação
  ('an-nausea-sedacao', 'prometazina', 'recommended', 'Indicado na prevenção e controlo de náuseas e vómitos e na sedação pré-operatória, pós-operatória e obstétrica.', 'Indicated for the prevention and control of nausea and vomiting and for preoperative, postoperative and obstetric sedation.', 'dailymed-label'),
  ('an-nausea-sedacao', 'hidroxizina', 'active', 'Indicado como sedativo em pré-medicação e após anestesia geral.', 'Indicated as a sedative for premedication and following general anaesthesia.', 'dailymed-label'),
  -- Abstinência alcoólica
  ('an-abstinencia-alcool', 'diazepam', 'recommended', 'Indicado na abstinência alcoólica aguda para alívio sintomático.', 'Indicated in acute alcohol withdrawal for symptomatic relief.', 'dailymed-label')
)
INSERT INTO public.comparison_coverage
  (target_id, drug_id, level, note_pt, note_en, source_id, source_locator, off_label, status, reviewed_at, next_review_at, is_archived)
SELECT t.id, d.id, c.level, c.note_pt, c.note_en, s.id,
  'DailyMed — rotulo aprovado (setid ' ||
  CASE c.drug_slug
    WHEN 'hidroxizina' THEN '54af47cd-65c2-4bc9-95cd-7883e56ed035'
    WHEN 'lorazepam' THEN '32fb5628-bf80-0135-e063-6294a90aa3ab'
    WHEN 'alprazolam' THEN '64baa0cd-5ca2-486e-979d-fe7bc222107c'
    WHEN 'diazepam' THEN 'ec433be5-d84d-425f-9edf-71263f885eec'
    WHEN 'clonazepam' THEN 'b1582eb7-af35-45d5-a52e-0e380d08527d'
    WHEN 'zolpidem' THEN '72e19b8e-d13a-4824-aee4-11778eba552c'
    WHEN 'prometazina' THEN 'd9cb1a44-d646-d9e9-e053-2995a90a24ff'
    WHEN 'difenidramina' THEN '9382c976-3067-4923-a38f-101d1c481e97'
    ELSE ''
  END || '); confirmado em openFDA drug/label',
  false, 'published', now(), now() + interval '1 year', false
FROM cells c
JOIN public.comparison_targets t ON t.slug = c.target_slug AND t.is_archived = false
JOIN public.drugs d ON d.slug = c.drug_slug AND d.is_archived = false
JOIN public.comparison_sources s ON s.slug = c.source_slug AND s.is_archived = false
ON CONFLICT (target_id, drug_id) DO UPDATE SET
  level = EXCLUDED.level, note_pt = EXCLUDED.note_pt, note_en = EXCLUDED.note_en,
  source_id = EXCLUDED.source_id, source_locator = EXCLUDED.source_locator, off_label = EXCLUDED.off_label,
  status = 'published', reviewed_at = EXCLUDED.reviewed_at, next_review_at = EXCLUDED.next_review_at,
  is_archived = false, archived_at = NULL, archived_by = NULL, updated_at = now();

INSERT INTO public.comparison_coverage_history (coverage_id, action, after, reason)
SELECT cc.id, 'published', to_jsonb(cc), 'seed 340'
FROM public.comparison_coverage cc
JOIN public.comparison_targets t ON t.id = cc.target_id
JOIN public.comparison_groups g ON g.id = t.group_id
WHERE g.slug = 'ansioliticos' AND cc.status = 'published' AND cc.is_archived = false
  AND NOT EXISTS (SELECT 1 FROM public.comparison_coverage_history h WHERE h.coverage_id = cc.id);
