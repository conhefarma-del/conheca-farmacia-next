-- 341: Comparador — nova classe "Anti-helmínticos e Antiparasitários" (ATC P02/J01 na base)
-- Rotulos DailyMed (setid por célula), confirmados em openFDA drug/label.

INSERT INTO public.comparison_groups (slug, name_pt, name_en, kind, scope_class, sort_order, status)
VALUES ('anti_helminticos', 'Anti-helmínticos e Antiparasitários', 'Anthelmintics & Antiparasitics', 'class', 'Anti-helmínticos e Antiparasitários', 310, 'published')
ON CONFLICT (slug) DO UPDATE SET
  name_pt = EXCLUDED.name_pt, name_en = EXCLUDED.name_en, kind = EXCLUDED.kind,
  scope_class = EXCLUDED.scope_class, sort_order = EXCLUDED.sort_order,
  status = 'published', is_archived = false;

INSERT INTO public.comparison_targets
  (group_id, slug, name_pt, name_en, note_pt, note_en, sort_order, requires_second_review, status)
SELECT g.id, v.slug, v.name_pt, v.name_en, v.note_pt, v.note_en, v.sort_order, v.req, 'published'
FROM (VALUES
  ('anti_helminticos', 'ah-nematelmintes', 'Infeções por nemátodos intestinais', 'Intestinal nematode infections', '', '', 10, false),
  ('anti_helminticos', 'ah-helmintoses-tissulares', 'Helmintoses sistémicas e dos tecidos', 'Systemic and tissue helminthiases', '', '', 20, false),
  ('anti_helminticos', 'ah-tricomoniase-anaerobios', 'Tricomoníase e infeções anaeróbias', 'Trichomoniasis and anaerobic infections', '', '', 30, false),
  ('anti_helminticos', 'ah-amebiase', 'Amebíase', 'Amoebiasis', '', '', 40, false),
  ('anti_helminticos', 'ah-bacterianas-pneumocystis', 'Infeções bacterianas e Pneumocystis jirovecii', 'Bacterial infections and Pneumocystis jirovecii', '', '', 50, false)
) AS v(group_slug, slug, name_pt, name_en, note_pt, note_en, sort_order, req)
JOIN public.comparison_groups g ON g.slug = v.group_slug
ON CONFLICT (group_id, slug) DO UPDATE SET
  name_pt = EXCLUDED.name_pt, name_en = EXCLUDED.name_en, note_pt = EXCLUDED.note_pt, note_en = EXCLUDED.note_en,
  sort_order = EXCLUDED.sort_order, requires_second_review = EXCLUDED.requires_second_review,
  status = 'published', is_archived = false;

WITH cells(target_slug, drug_slug, level, note_pt, note_en, source_slug) AS (
  VALUES
  -- Nemátodos intestinais
  ('ah-nematelmintes', 'mebendazol', 'recommended', 'Indicado em enterobíase (oxiúros), tricuríase, ascariíase e ancilostomíase, em infeções únicas ou mistas.', 'Indicated for Enterobius vermicularis (pinworm), Trichuris trichiura (whipworm), Ascaris lumbricoides (roundworm) and hookworm infections, single or mixed.', 'dailymed-label'),
  ('ah-nematelmintes', 'pirantel', 'recommended', 'Indicado no tratamento de oxiúros.', 'Indicated for the treatment of pinworms.', 'dailymed-label'),
  ('ah-nematelmintes', 'ivermectina', 'recommended', 'Indicado no tratamento da estrongiloidíase intestinal por Strongyloides stercoralis.', 'Indicated for the treatment of intestinal strongyloidiasis due to Strongyloides stercoralis.', 'dailymed-label'),
  -- Helmintoses sistémicas e dos tecidos
  ('ah-helmintoses-tissulares', 'ivermectina', 'recommended', 'Indicado no tratamento da oncocercose por Onchocerca volvulus.', 'Indicated for the treatment of onchocerciasis due to Onchocerca volvulus.', 'dailymed-label'),
  ('ah-helmintoses-tissulares', 'albendazol', 'recommended', 'Indicado em neurocisticercose parenquimatosa por Taenia solium e em doença hidática cística do fígado, pulmão e peritoneu por Echinococcus granulosus.', 'Indicated for parenchymal neurocysticercosis due to Taenia solium and cystic hydatid disease of the liver, lung and peritoneum due to Echinococcus granulosus.', 'dailymed-label'),
  ('ah-helmintoses-tissulares', 'praziquantel', 'recommended', 'Indicado em esquistossomíase por todas as espécies de Schistosoma, e em clonorquíase e opistorquíase por Clonorchis sinensis ou Opisthorchis viverrini.', 'Indicated for schistosomiasis due to all species of Schistosoma, and for clonorchiasis and opisthorchiasis due to Clonorchis sinensis or Opisthorchis viverrini.', 'dailymed-label'),
  -- Tricomoníase e anaeróbios
  ('ah-tricomoniase-anaerobios', 'metronidazol', 'recommended', 'Indicado na tricomoníase sintomática e assintomática e em infeções graves por bactérias anaeróbias suscetíveis, incluindo intra-abdominais, da pele, ginecológicas, séticas e osteoarticulares.', 'Indicated for symptomatic and asymptomatic trichomoniasis and for serious infections caused by susceptible anaerobic bacteria, including intra-abdominal, skin, gynaecologic, septic and bone and joint infections.', 'dailymed-label'),
  -- Amebíase
  ('ah-amebiase', 'metronidazol', 'recommended', 'Indicado no tratamento da amebíase intestinal aguda (disenteria amebiana) e do abcesso hepático amebiano.', 'Indicated for the treatment of acute intestinal amoebiasis (amoebic dysentery) and amoebic liver abscess.', 'dailymed-label'),
  -- Infeções bacterianas e Pneumocystis jirovecii
  ('ah-bacterianas-pneumocystis', 'cotrimoxazol', 'recommended', 'Indicado em infeções urinárias, otite média aguda, exacerbações de bronquite crónica, shigelose, diarreia do viajante e no tratamento e profilaxia da pneumonia por Pneumocystis jirovecii.', 'Indicated for urinary tract infections, acute otitis media, acute exacerbations of chronic bronchitis, shigellosis, traveller diarrhoea and treatment and prophylaxis of Pneumocystis jirovecii pneumonia.', 'dailymed-label')
)
INSERT INTO public.comparison_coverage
  (target_id, drug_id, level, note_pt, note_en, source_id, source_locator, off_label, status, reviewed_at, next_review_at, is_archived)
SELECT t.id, d.id, c.level, c.note_pt, c.note_en, s.id,
  'DailyMed — rotulo aprovado (setid ' ||
  CASE c.drug_slug
    WHEN 'mebendazol' THEN 'fa778759-2b9a-4446-ba06-d3c486019e79'
    WHEN 'pirantel' THEN 'e862b337-2991-4b56-8584-fd80dccd725f'
    WHEN 'ivermectina' THEN 'c8005642-3bf0-41b9-8a53-8b933c68c073'
    WHEN 'albendazol' THEN 'f5c7b8cb-a81f-4b13-b3c4-f6edaf880d3b'
    WHEN 'praziquantel' THEN '94d57d36-c20b-4cc8-a8cb-3a6ea7bfcfac'
    WHEN 'metronidazol' THEN '60689b96-cb58-925a-e053-2a91aa0a32a3'
    WHEN 'cotrimoxazol' THEN '6d8710dd-2412-4d2a-acf4-06718b7409b7'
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
SELECT cc.id, 'published', to_jsonb(cc), 'seed 341'
FROM public.comparison_coverage cc
JOIN public.comparison_targets t ON t.id = cc.target_id
JOIN public.comparison_groups g ON g.id = t.group_id
WHERE g.slug = 'anti_helminticos' AND cc.status = 'published' AND cc.is_archived = false
  AND NOT EXISTS (SELECT 1 FROM public.comparison_coverage_history h WHERE h.coverage_id = cc.id);
