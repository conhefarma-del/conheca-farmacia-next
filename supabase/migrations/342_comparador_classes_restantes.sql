-- 342: Comparador — 6 classes restantes (20 fármacos):
-- Dermatológicos (7), Antídotos (6), Urológicos e Saúde Sexual (3),
-- Antiparkinsonianos (2), Antineoplásicos (1) e Outros (1).
-- Fontes: DailyMed (setid por célula) + openFDA; ANSM (RCP) para permanganato
-- de potássio e Health Canada (monografia) para ciproterona.

INSERT INTO public.comparison_sources
  (slug, name, source_type, url, jurisdiction, source_date, accessed_at, snapshot, snapshot_hash, is_public, status)
VALUES
  ('ansm-rcp', 'ANSM — RCP (França)', 'label', 'https://agence-prd.ansm.sante.fr/php/ecodex/rcp/R0311401.htm', 'FR', '2027-01-01', '2027-01-01',
   'RCP PERMANGANATO DE POTASSIO LAFRAN 0,50 g comprimido para solucao: indicacoes e posologia.',
   md5('RCP PERMANGANATO DE POTASSIO LAFRAN 0,50 g comprimido para solucao: indicacoes e posologia.'), true, 'published')
ON CONFLICT (slug) DO UPDATE SET
  name = EXCLUDED.name, source_type = EXCLUDED.source_type, url = EXCLUDED.url,
  jurisdiction = EXCLUDED.jurisdiction, source_date = EXCLUDED.source_date, accessed_at = EXCLUDED.accessed_at,
  snapshot = EXCLUDED.snapshot, snapshot_hash = EXCLUDED.snapshot_hash, is_public = true,
  status = 'published', is_archived = false;

-- ============================================================
-- 1. Grupos
-- ============================================================
INSERT INTO public.comparison_groups (slug, name_pt, name_en, kind, scope_class, sort_order, status)
VALUES
  ('dermatologicos', 'Dermatológicos', 'Dermatologicals', 'class', 'Dermatológicos', 320, 'published'),
  ('antidotoss', 'Antídotos', 'Antidotes', 'class', 'Antídotos', 330, 'published'),
  ('urologicos', 'Urológicos e Saúde Sexual', 'Urologicals & Sexual Health', 'class', 'Urológicos e Saúde Sexual', 340, 'published'),
  ('antiparkinsonianos', 'Antiparkinsonianos', 'Anti-Parkinson Drugs', 'class', 'Antiparkinsonianos', 350, 'published'),
  ('antineoplasicos', 'Antineoplásicos', 'Antineoplastics', 'class', 'Antineoplásicos', 360, 'published'),
  ('outros', 'Outros', 'Others', 'class', 'Outros', 370, 'published')
ON CONFLICT (slug) DO UPDATE SET
  name_pt = EXCLUDED.name_pt, name_en = EXCLUDED.name_en, kind = EXCLUDED.kind,
  scope_class = EXCLUDED.scope_class, sort_order = EXCLUDED.sort_order,
  status = 'published', is_archived = false;

-- ============================================================
-- 2. Alvos
-- ============================================================
INSERT INTO public.comparison_targets
  (group_id, slug, name_pt, name_en, note_pt, note_en, sort_order, requires_second_review, status)
SELECT g.id, v.slug, v.name_pt, v.name_en, v.note_pt, v.note_en, v.sort_order, v.req, 'published'
FROM (VALUES
  ('dermatologicos', 'de-antisepsia', 'Antissépsia e desinfeção da pele', 'Skin antisepsis and disinfection', '', '', 10, false),
  ('dermatologicos', 'de-infeccoes-cutaneas', 'Infeções cutâneas bacterianas', 'Bacterial skin infections', '', '', 20, false),
  ('dermatologicos', 'de-acne', 'Acne nodular grave', 'Severe nodular acne', '', '', 30, false),
  ('dermatologicos', 'de-psoriase', 'Psoríase grave', 'Severe psoriasis', '', '', 40, false),
  ('dermatologicos', 'de-cancer-prostata', 'Carcinoma da próstata avançado', 'Advanced prostatic carcinoma', '', '', 50, false),
  ('antidotoss', 'an-benzodiazepinas', 'Intoxicação por benzodiazepinas', 'Benzodiazepine overdose', '', '', 10, false),
  ('antidotoss', 'an-opioides', 'Depressão por opioides', 'Opioid depression', '', '', 20, false),
  ('antidotoss', 'an-heparina', 'Sobredosagem de heparina', 'Heparin overdosage', '', '', 30, false),
  ('antidotoss', 'an-paracetamol', 'Intoxicação por paracetamol', 'Paracetamol overdose', '', '', 40, false),
  ('antidotoss', 'an-ferro', 'Intoxicação e sobrecarga de ferro', 'Iron intoxication and overload', '', '', 50, false),
  ('antidotoss', 'an-alcool', 'Dependência alcoólica', 'Alcohol dependence', '', '', 60, false),
  ('urologicos', 'ur-disfuncao-eretil', 'Disfunção erétil', 'Erectile dysfunction', '', '', 10, false),
  ('urologicos', 'ur-hbp', 'Sintomas de hiperplasia benigna da próstata', 'Benign prostatic hyperplasia symptoms', '', '', 20, false),
  ('antiparkinsonianos', 'ap-parkinsonismo', 'Doença de Parkinson e parkinsonismo', 'Parkinson disease and parkinsonism', '', '', 10, false),
  ('antiparkinsonianos', 'ap-influenza-a', 'Profilaxia e tratamento da gripe A', 'Influenza A prophylaxis and treatment', '', '', 20, false),
  ('antineoplasicos', 'cn-neoplasias-malignas', 'Doenças malignas', 'Malignant diseases', '', '', 10, false),
  ('antineoplasicos', 'cn-sindrome-nefrotica', 'Síndrome nefrótica de alterações mínimas', 'Minimal change nephrotic syndrome', 'Pediatria', 'Paediatrics', 20, false),
  ('outros', 'ou-bloqueio-neuromuscular', 'Reversão do bloqueio neuromuscular não despolarizante', 'Reversal of non-depolarizing neuromuscular blockade', '', '', 10, false)
) AS v(group_slug, slug, name_pt, name_en, note_pt, note_en, sort_order, req)
JOIN public.comparison_groups g ON g.slug = v.group_slug
ON CONFLICT (group_id, slug) DO UPDATE SET
  name_pt = EXCLUDED.name_pt, name_en = EXCLUDED.name_en, note_pt = EXCLUDED.note_pt, note_en = EXCLUDED.note_en,
  sort_order = EXCLUDED.sort_order, requires_second_review = EXCLUDED.requires_second_review,
  status = 'published', is_archived = false;

-- ============================================================
-- 3. Cobertura — todas as células
-- ============================================================
WITH cells(target_slug, drug_slug, level, note_pt, note_en, source_slug, locator) AS (
  VALUES
  -- Dermatológicos: antissépsia
  ('de-antisepsia', 'clorexidina', 'recommended', 'Indicado em lavagem cirúrgica das mãos, lavagem higiénica das mãos dos profissionais de saúde e limpeza de feridas e pele.', 'Indicated for surgical hand scrub, healthcare personnel handwash and skin wound and general skin cleansing.', 'dailymed-label', 'DailyMed — rotulo aprovado (setid d53a01eb-7213-4f19-b74f-acbf0fd54418); confirmado em openFDA drug/label'),
  ('de-antisepsia', 'iodopovidona', 'recommended', 'Indicado em primeiros socorros para ajudar a prevenir infeção em pequenos cortes, arranhões e queimaduras.', 'Indicated for first aid to help prevent infection in minor cuts, scrapes and burns.', 'dailymed-label', 'DailyMed — rotulo aprovado (setid 3e63514a-dbb8-5bef-e063-6294a90a4008); confirmado em openFDA drug/label'),
  ('de-antisepsia', 'permanganato-potassio', 'active', 'Indicado como tratamento adjuvante de afeções da pele e mucosas de origem bacteriana ou suscetíveis de sobreinfeção.', 'Indicated as adjunct treatment of skin and mucosal conditions that are primarily bacterial or likely to become superinfected.', 'ansm-rcp', 'ANSM — RCP PERMANGANATO DE POTASSIO LAFRAN (Franca)'),
  -- Dermatológicos: infeções cutâneas
  ('de-infeccoes-cutaneas', 'mupirocina', 'recommended', 'Indicado no tratamento tópico do impetigo por estirpes suscetíveis de Staphylococcus aureus e Streptococcus pyogenes.', 'Indicated for the topical treatment of impetigo due to susceptible isolates of Staphylococcus aureus and Streptococcus pyogenes.', 'dailymed-label', 'DailyMed — rotulo aprovado (setid 62bca2f7-a1d1-da22-e063-6394a90a6af9); confirmado em openFDA drug/label'),
  -- Dermatológicos: acne
  ('de-acne', 'isotretinoina', 'recommended', 'Indicado no tratamento da acne nodular grave recalcitrante em doentes não grávidas com 12 ou mais anos.', 'Indicated for the treatment of severe recalcitrant nodular acne in non-pregnant patients 12 years of age and older.', 'dailymed-label', 'DailyMed — rotulo aprovado (setid 1cf11710-f966-4529-8e08-02175f588bca); confirmado em openFDA drug/label'),
  -- Dermatológicos: psoríase
  ('de-psoriase', 'acitretina', 'recommended', 'Indicado no tratamento da psoríase grave em adultos.', 'Indicated for the treatment of severe psoriasis in adults.', 'dailymed-label', 'DailyMed — rotulo aprovado (setid 993a5325-cd10-4450-b5ea-1c0a90510df6); confirmado em openFDA drug/label'),
  -- Dermatológicos: carcinoma da próstata
  ('de-cancer-prostata', 'ciproterona', 'recommended', 'Indicado no tratamento paliativo de doentes com carcinoma da próstata avançado.', 'Indicated for the palliative treatment of patients with advanced prostatic carcinoma.', 'health-canada-monograph', 'Health Canada — Monografia ANDROCUR (acetato de ciproterona), 2025'),
  -- Antídotos: benzodiazepinas
  ('an-benzodiazepinas', 'flumazenil', 'recommended', 'Indicado na reversão completa ou parcial dos efeitos sedativos de benzodiazepinas, incluindo após anestesia geral, sedação em procedimentos e intoxicação por benzodiazepinas.', 'Indicated for the complete or partial reversal of the sedative effects of benzodiazepines, including after general anaesthesia, procedural sedation and benzodiazepine overdose.', 'openfda-label', 'openFDA — Drug Label API (FDA): Flumazenil Injection'),
  -- Antídotos: opioides
  ('an-opioides', 'naloxona', 'recommended', 'Indicado na reversão completa ou parcial da depressão por opioides, incluindo depressão respiratória, e no diagnóstico de suspeita de sobredosagem aguda por opioides.', 'Indicated for the complete or partial reversal of opioid depression, including respiratory depression, and for diagnosis of suspected acute opioid overdosage.', 'dailymed-label', 'DailyMed — rotulo aprovado (setid 3d8813be-6d22-46f1-ac25-0d8a817a521c); confirmado em openFDA drug/label'),
  -- Antídotos: heparina
  ('an-heparina', 'protamina', 'recommended', 'Indicado no tratamento da sobredosagem de heparina.', 'Indicated for the treatment of heparin overdosage.', 'dailymed-label', 'DailyMed — rotulo aprovado (setid c76876da-b9a8-45d0-9278-7df3288d3a06); confirmado em openFDA drug/label'),
  -- Antídotos: paracetamol
  ('an-paracetamol', 'n-acetilcisteina', 'recommended', 'Indicado para prevenir ou reduzir a lesão hepática após ingestão de quantidade potencialmente hepatotóxica de paracetamol.', 'Indicated to prevent or lessen hepatic injury after ingestion of a potentially hepatotoxic quantity of paracetamol.', 'dailymed-label', 'DailyMed — rotulo aprovado (setid 277963a0-8ab2-4305-a688-28e47e87c584); confirmado em openFDA drug/label'),
  -- Antídotos: ferro
  ('an-ferro', 'deferoxamina', 'recommended', 'Indicado como adjuvante no tratamento da intoxicação aguda por ferro e no tratamento da sobrecarga de ferro transfusional em anemias crónicas.', 'Indicated as an adjunct to standard measures for acute iron intoxication and for transfusional iron overload in chronic anaemia.', 'dailymed-label', 'DailyMed — rotulo aprovado (setid f9ab6b1c-98d0-4373-0e9b-b10cb4a67543); confirmado em openFDA drug/label'),
  -- Antídotos: dependência alcoólica
  ('an-alcool', 'dissulfiram', 'active', 'Indicado como auxílio na gestão de doentes alcoólicos crónicos selecionados que pretendem manter a abstinência.', 'Indicated as an aid in the management of selected chronic alcohol patients who want to remain in a state of enforced sobriety.', 'dailymed-label', 'DailyMed — rotulo aprovado (setid b90f8ff4-4fb3-46ab-8149-cb55f24a4044); confirmado em openFDA drug/label'),
  -- Urológicos: disfunção erétil
  ('ur-disfuncao-eretil', 'sildenafil', 'recommended', 'Indicado no tratamento da disfunção erétil.', 'Indicated for the treatment of erectile dysfunction.', 'dailymed-label', 'DailyMed — rotulo aprovado (setid 0b0be196-0c62-461c-94f4-9a35339b4501); confirmado em openFDA drug/label'),
  ('ur-disfuncao-eretil', 'tadalafil', 'recommended', 'Indicado no tratamento da disfunção erétil.', 'Indicated for the treatment of erectile dysfunction.', 'dailymed-label', 'DailyMed — rotulo aprovado (setid f3092f5a-b976-91ab-e053-2995a90a9b50); confirmado em openFDA drug/label'),
  ('ur-disfuncao-eretil', 'vardenafil', 'recommended', 'Indicado no tratamento da disfunção erétil.', 'Indicated for the treatment of erectile dysfunction.', 'dailymed-label', 'DailyMed — rotulo aprovado (setid 57a0c163-a5e8-4c6e-a4ea-114cb2668407); confirmado em openFDA drug/label'),
  -- Urológicos: HBP
  ('ur-hbp', 'tadalafil', 'recommended', 'Indicado no tratamento dos sinais e sintomas da hiperplasia benigna da próstata.', 'Indicated for the treatment of the signs and symptoms of benign prostatic hyperplasia.', 'dailymed-label', 'DailyMed — rotulo aprovado (setid f3092f5a-b976-91ab-e053-2995a90a9b50); confirmado em openFDA drug/label'),
  -- Antiparkinsonianos
  ('ap-parkinsonismo', 'levodopa', 'recommended', 'Indicado no tratamento da doença de Parkinson, do parkinsonismo pós-encefalítico e do parkinsonismo sintomático após intoxicação por monóxido de carbono ou manganésio.', 'Indicated for the treatment of Parkinson disease, post-encephalitic parkinsonism and symptomatic parkinsonism that may follow carbon monoxide or manganese intoxication.', 'dailymed-label', 'DailyMed — rotulo aprovado (setid a855cdc7-9697-4048-a400-5699b07452af); confirmado em openFDA drug/label'),
  ('ap-parkinsonismo', 'amantadina', 'recommended', 'Indicado no tratamento do parkinsonismo e de reações extrapiramidais induzidas por fármacos.', 'Indicated for the treatment of parkinsonism and drug-induced extrapyramidal reactions.', 'dailymed-label', 'DailyMed — rotulo aprovado (setid 5ae327cf-8946-4682-9025-64353673e367); confirmado em openFDA drug/label'),
  ('ap-influenza-a', 'amantadina', 'recommended', 'Indicado na profilaxia e no tratamento de sinais e sintomas de infeção por estirpes do vírus da gripe A.', 'Indicated for the prophylaxis and treatment of signs and symptoms of infection caused by various strains of influenza A virus.', 'dailymed-label', 'DailyMed — rotulo aprovado (setid 5ae327cf-8946-4682-9025-64353673e367); confirmado em openFDA drug/label'),
  -- Antineoplásicos
  ('cn-neoplasias-malignas', 'ciclofosfamida', 'recommended', 'Indicado em doenças malignas: linfomas malignos, doença de Hodgkin, linfoma linfocítico, mieloma múltiplo, leucemias, micose fungoide, neuroblastoma, adenocarcinoma do ovário, retinoblastoma e carcinoma da mama.', 'Indicated for malignant diseases: malignant lymphomas, Hodgkin disease, lymphocytic lymphoma, multiple myeloma, leukaemias, mycosis fungoides, neuroblastoma, ovarian adenocarcinoma, retinoblastoma and breast carcinoma.', 'dailymed-label', 'DailyMed — rotulo aprovado (setid 0afd2cc7-09e6-481a-afea-9d2e3742da46); confirmado em openFDA drug/label'),
  ('cn-sindrome-nefrotica', 'ciclofosfamida', 'recommended', 'Indicado em crianças com síndrome nefrótica de alterações mínimas comprovada por biópsia que não responderam ou não toleram corticosteroides.', 'Indicated in paediatric patients with biopsy-proven minimal change nephrotic syndrome who failed to respond to or cannot tolerate corticosteroids.', 'dailymed-label', 'DailyMed — rotulo aprovado (setid 0afd2cc7-09e6-481a-afea-9d2e3742da46); confirmado em openFDA drug/label'),
  -- Outros
  ('ou-bloqueio-neuromuscular', 'neostigmina', 'recommended', 'Indicado na reversão dos efeitos de agentes bloqueadores neuromusculares não despolarizantes após cirurgia.', 'Indicated for the reversal of the effects of non-depolarizing neuromuscular blocking agents after surgery.', 'dailymed-label', 'DailyMed — rotulo aprovado (setid dd6ddfa4-eee7-4027-b96e-c8b7ff04c55f); confirmado em openFDA drug/label')
)
INSERT INTO public.comparison_coverage
  (target_id, drug_id, level, note_pt, note_en, source_id, source_locator, off_label, status, reviewed_at, next_review_at, is_archived)
SELECT
  t.id, d.id, c.level, c.note_pt, c.note_en, s.id, c.locator,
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
SELECT cc.id, 'published', to_jsonb(cc), 'seed 342'
FROM public.comparison_coverage cc
JOIN public.comparison_targets t ON t.id = cc.target_id
JOIN public.comparison_groups g ON g.id = t.group_id
WHERE g.slug IN ('dermatologicos', 'antidotoss', 'urologicos', 'antiparkinsonianos', 'antineoplasicos', 'outros')
  AND cc.status = 'published' AND cc.is_archived = false
  AND NOT EXISTS (SELECT 1 FROM public.comparison_coverage_history h WHERE h.coverage_id = cc.id);
