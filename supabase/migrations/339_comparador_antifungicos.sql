-- 339: Comparador — nova classe "Antifúngicos" (ATC D01/J02/A07 na base)
-- Rotulos DailyMed (setid por célula), confirmados em openFDA drug/label.

INSERT INTO public.comparison_groups (slug, name_pt, name_en, kind, scope_class, sort_order, status)
VALUES ('antifungicos', 'Antifúngicos', 'Antifungals', 'class', 'Antifúngicos', 290, 'published')
ON CONFLICT (slug) DO UPDATE SET
  name_pt = EXCLUDED.name_pt, name_en = EXCLUDED.name_en, kind = EXCLUDED.kind,
  scope_class = EXCLUDED.scope_class, sort_order = EXCLUDED.sort_order,
  status = 'published', is_archived = false;

INSERT INTO public.comparison_targets
  (group_id, slug, name_pt, name_en, note_pt, note_en, sort_order, requires_second_review, status)
SELECT g.id, v.slug, v.name_pt, v.name_en, v.note_pt, v.note_en, v.sort_order, v.req, 'published'
FROM (VALUES
  ('antifungicos', 'af-dermatofites', 'Dermatofitoses (pele, cabelo, unhas)', 'Dermatophytoses (skin, hair, nails)', '', '', 10, false),
  ('antifungicos', 'af-candidias', 'Candidíase mucocutânea e sistémica', 'Mucocutaneous and systemic candidiasis', '', '', 20, false),
  ('antifungicos', 'af-infeccoes-invasivas', 'Infeções fúngicas invasivas', 'Invasive fungal infections', '', '', 30, false)
) AS v(group_slug, slug, name_pt, name_en, note_pt, note_en, sort_order, req)
JOIN public.comparison_groups g ON g.slug = v.group_slug
ON CONFLICT (group_id, slug) DO UPDATE SET
  name_pt = EXCLUDED.name_pt, name_en = EXCLUDED.name_en, note_pt = EXCLUDED.note_pt, note_en = EXCLUDED.note_en,
  sort_order = EXCLUDED.sort_order, requires_second_review = EXCLUDED.requires_second_review,
  status = 'published', is_archived = false;

WITH cells(target_slug, drug_slug, level, note_pt, note_en, source_slug) AS (
  VALUES
  -- Dermatofitoses
  ('af-dermatofites', 'terbinafina', 'recommended', 'Indicado no tratamento da onicomicose das unhas dos pés ou das mãos por dermatófitos (tinea unguium).', 'Indicated for the treatment of toenail or fingernail onychomycosis due to dermatophytes (tinea unguium).', 'dailymed-label'),
  ('af-dermatofites', 'griseofulvina', 'recommended', 'Indicado em infeções dermatofíticas da pele, cabelo e unhas (tinea corporis, pedis, cruris, barbae, capitis e unguium) não tratadas adequadamente com terapia tópica.', 'Indicated for dermatophyte infections of the skin, hair and nails (tinea corporis, pedis, cruris, barbae, capitis and unguium) not adequately treated by topical therapy.', 'dailymed-label'),
  ('af-dermatofites', 'clotrimazol', 'recommended', 'Indicado no tratamento do pé de atleta (tinea pedis), tinha crural (tinea cruris) e tinha do corpo (tinea corporis).', 'Indicated for the treatment of athlete foot (tinea pedis), jock itch (tinea cruris) and ringworm (tinea corporis).', 'dailymed-label'),
  ('af-dermatofites', 'miconazol', 'active', 'Indicado no tratamento do pé de atleta (tinea pedis) e da tinha do corpo (tinea corporis).', 'Indicated for the treatment of athlete foot (tinea pedis) and ringworm (tinea corporis).', 'dailymed-label'),
  -- Candidíase
  ('af-candidias', 'fluconazol', 'recommended', 'Indicado em candidíase vaginal, orofaríngea e esofágica e em candidíase sistémica, incluindo candidemia.', 'Indicated for vaginal, oropharyngeal and oesophageal candidiasis and for systemic Candida infections, including candidemia.', 'dailymed-label'),
  ('af-candidias', 'voriconazol', 'recommended', 'Indicado em candidemia em não neutropénicos, outras infeções profundas por Candida e candidíase esofágica.', 'Indicated for candidemia in non-neutropenic patients, other deep tissue Candida infections and oesophageal candidiasis.', 'dailymed-label'),
  ('af-candidias', 'nistatina', 'active', 'Indicado no tratamento da candidíase gastrointestinal da mucosa não esofágica.', 'Indicated for the treatment of non-oesophageal mucus membrane gastrointestinal candidiasis.', 'dailymed-label'),
  -- Infeções invasivas
  ('af-infeccoes-invasivas', 'itraconazol', 'recommended', 'Indicado em blastomicose, histoplasmose pulmonar e extrapulmonar e aspergilose em doentes intolerantes ou refratários à anfotericina B.', 'Indicated for blastomycosis, pulmonary and extrapulmonary histoplasmosis and aspergillosis in patients intolerant of or refractory to amphotericin B.', 'dailymed-label'),
  ('af-infeccoes-invasivas', 'voriconazol', 'recommended', 'Indicado em aspergilose invasiva e em infeções graves por Scedosporium apiospermum e Fusarium em doentes intolerantes ou refratários a outra terapêutica.', 'Indicated for invasive aspergillosis and serious infections caused by Scedosporium apiospermum and Fusarium in patients intolerant of or refractory to other therapy.', 'dailymed-label'),
  ('af-infeccoes-invasivas', 'cetoconazol', 'active', 'Indicado em infeções fúngicas sistémicas (blastomicose, coccidioidomicose, histoplasmose, cromomicose e paracoccidioidomicose) em doentes que falharam ou não toleraram outras terapêuticas.', 'Indicated for systemic fungal infections (blastomycosis, coccidioidomycosis, histoplasmosis, chromomycosis and paracoccidioidomycosis) in patients who failed or are intolerant to other therapies.', 'dailymed-label'),
  ('af-infeccoes-invasivas', 'fluconazol', 'recommended', 'Indicado no tratamento da meningite criptocócica.', 'Indicated for the treatment of cryptococcal meningitis.', 'dailymed-label')
)
INSERT INTO public.comparison_coverage
  (target_id, drug_id, level, note_pt, note_en, source_id, source_locator, off_label, status, reviewed_at, next_review_at, is_archived)
SELECT t.id, d.id, c.level, c.note_pt, c.note_en, s.id,
  'DailyMed — rotulo aprovado (setid ' ||
  CASE c.drug_slug
    WHEN 'terbinafina' THEN '584d1fae-0120-49a0-e063-6394a90a36fc'
    WHEN 'griseofulvina' THEN '98829d90-b289-4bec-a625-7af412a5cb2d'
    WHEN 'clotrimazol' THEN '62f978f9-76ca-445b-e063-6294a90acb9d'
    WHEN 'miconazol' THEN 'ccfef81b-f271-4551-e053-2a95a90a8ac4'
    WHEN 'fluconazol' THEN '63dbe808-c6ce-5495-e063-6394a90a4a0b'
    WHEN 'voriconazol' THEN 'fb5aa249-bd25-4132-b0ee-179780dfc1bd'
    WHEN 'nistatina' THEN '30175930-f5fa-403d-a3ac-3bdbbe723641'
    WHEN 'itraconazol' THEN '2ab38a8a-3708-4b97-9f7f-8e554a15348d'
    WHEN 'cetoconazol' THEN '1d598696-c6f3-4b7c-ad73-949d2089df35'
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
SELECT cc.id, 'published', to_jsonb(cc), 'seed 339'
FROM public.comparison_coverage cc
JOIN public.comparison_targets t ON t.id = cc.target_id
JOIN public.comparison_groups g ON g.id = t.group_id
WHERE g.slug = 'antifungicos' AND cc.status = 'published' AND cc.is_archived = false
  AND NOT EXISTS (SELECT 1 FROM public.comparison_coverage_history h WHERE h.coverage_id = cc.id);
