-- 336: Comparador — nova classe "Nutrição e Eletrólitos" (ATC A/B05 na base)
-- Grupo kind 'class' + 5 alvos + cobertura dos fármacos com rótulo com indicações.
-- Fontes: DailyMed (rótulos FDA, setid por célula) + openFDA drug/label.
-- Faltam 2 fármacos ativos da classe sem indicações no rótulo (sulfato-ferroso
-- e vitamina-d, rótulos de suplemento): sem células, para não inventar.

INSERT INTO public.comparison_groups (slug, name_pt, name_en, kind, scope_class, sort_order, status)
VALUES
  ('nutricao', 'Nutrição e Eletrólitos', 'Nutrition & Electrolytes', 'class', 'Nutrição e Eletrólitos', 270, 'published')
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
  ('nutricao', 'nu-deficiencia-vitaminas', 'Deficiência de vitaminas', 'Vitamin deficiency', '', '', 10, false),
  ('nutricao', 'nu-suporte-nutricional', 'Suporte nutricional parentérico', 'Parenteral nutritional support', '', '', 20, false),
  ('nutricao', 'nu-eletrolitos', 'Distúrbios eletrolíticos e acidose', 'Electrolyte disorders and acidosis', '', '', 30, false),
  ('nutricao', 'nu-hipoglicemia', 'Hipoglicemia', 'Hypoglycaemia', '', '', 40, false),
  ('nutricao', 'nu-antiacido', 'Antiácido gástrico', 'Gastric antacid', '', '', 50, false)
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
  -- Deficiência de vitaminas
  ('nu-deficiencia-vitaminas', 'tiamina', 'recommended', 'Indicado no tratamento da deficiência de tiamina ou beribéri seco/húmido, incluindo encefalopatia de Wernicke.', 'Indicated for the treatment of thiamine deficiency or dry/wet beriberi, including Wernicke encephalopathy.', 'dailymed-label'),
  ('nu-deficiencia-vitaminas', 'retinol', 'recommended', 'Indicado no tratamento da deficiência de vitamina A quando a administração oral não é possível ou não está disponível.', 'Indicated for the treatment of vitamin A deficiency when oral administration is not feasible or not available.', 'dailymed-label'),
  ('nu-deficiencia-vitaminas', 'acido-folico', 'recommended', 'Indicado no tratamento de anemias megaloblásticas por deficiência de ácido fólico e de anemias de origem nutricional.', 'Indicated for the treatment of megaloblastic anaemias due to folic acid deficiency and anaemias of nutritional origin.', 'dailymed-label'),
  ('nu-deficiencia-vitaminas', 'acido-ascorbico', 'recommended', 'Indicado no tratamento de curto prazo (até 1 semana) do escorbuto em adultos e crianças a partir dos 5 meses, quando a via oral não é possível.', 'Indicated for short-term (up to 1 week) treatment of scurvy in adults and children 5 months and older when oral administration is not feasible.', 'dailymed-label'),
  ('nu-deficiencia-vitaminas', 'cianocobalamina', 'recommended', 'Indicado nas deficiências de vitamina B12 por má absorção, incluindo anemia perniciosa de Addison.', 'Indicated for vitamin B12 deficiency due to malabsorption, including Addison pernicious anaemia.', 'dailymed-label'),
  ('nu-deficiencia-vitaminas', 'piridoxina', 'recommended', 'Indicado no tratamento da deficiência de piridoxina, incluindo deficiência induzida por isoniazida, quando a via oral não é possível.', 'Indicated for the treatment of pyridoxine deficiency, including isoniazid-induced deficiency, when oral administration is not feasible.', 'openfda-label'),
  ('nu-deficiencia-vitaminas', 'fitomenadiona', 'recommended', 'Indicado no tratamento de distúrbios da coagulação por deficiência de vitamina K ou interferência com a sua atividade, incluindo hipoprotrombinemia induzida por anticoagulantes.', 'Indicated for coagulation disorders due to vitamin K deficiency or interference with vitamin K activity, including anticoagulant-induced hypoprothrombinaemia.', 'dailymed-label'),
  -- Suporte nutricional parentérico
  ('nu-suporte-nutricional', 'aminoacidos', 'recommended', 'Indicado como fonte de aminoácidos em doentes que necessitam de nutrição parentérica, incluindo no balanço nitrogenado negativo.', 'Indicated as a source of amino acids for patients requiring parenteral nutrition, including negative nitrogen balance.', 'dailymed-label'),
  ('nu-suporte-nutricional', 'emulsao_lipidica', 'recommended', 'Indicado como fonte de calorias e ácidos gordos essenciais em nutrição parentérica e para prevenir a deficiência de ácidos gordos essenciais.', 'Indicated as a source of calories and essential fatty acids for parenteral nutrition and to prevent essential fatty acid deficiency.', 'dailymed-label'),
  ('nu-suporte-nutricional', 'sulfato-zinco', 'recommended', 'Indicado em adultos e crianças como fonte de zinco na nutrição parentérica quando a via oral ou enteral não é possível, insuficiente ou contraindicada.', 'Indicated in adults and paediatric patients as a source of zinc for parenteral nutrition when oral or enteral nutrition is not possible, insufficient or contraindicated.', 'dailymed-label'),
  ('nu-suporte-nutricional', 'zinco', 'recommended', 'Indicado em adultos e crianças como fonte de zinco na nutrição parentérica quando a via oral ou enteral não é possível, insuficiente ou contraindicada.', 'Indicated in adults and paediatric patients as a source of zinc for parenteral nutrition when oral or enteral nutrition is not possible, insufficient or contraindicated.', 'dailymed-label'),
  -- Distúrbios eletrolíticos e acidose
  ('nu-eletrolitos', 'cloreto-potassio', 'recommended', 'Indicado no tratamento de estados de deficiência de potássio quando a reposição oral não é possível.', 'Indicated for the treatment of potassium deficiency states when oral replacement is not feasible.', 'dailymed-label'),
  ('nu-eletrolitos', 'gluconato-calcio', 'recommended', 'Indicado em adultos e crianças no tratamento da hipocalcemia aguda sintomática.', 'Indicated in adults and paediatric patients for the treatment of acute symptomatic hypocalcaemia.', 'dailymed-label'),
  ('nu-eletrolitos', 'sulfato-magnesio', 'recommended', 'Indicado na prevenção e controlo de convulsões na pré-eclâmpsia e eclâmpsia.', 'Indicated for the prevention and control of seizures in pre-eclampsia and eclampsia.', 'dailymed-label'),
  ('nu-eletrolitos', 'bicarbonato-sodio', 'recommended', 'Indicado no tratamento de acidose metabólica, incluindo doença renal grave, diabetes descontrolado, choque, paragem cardíaca e acidose láctica primária grave.', 'Indicated for the treatment of metabolic acidosis, including severe renal disease, uncontrolled diabetes, shock, cardiac arrest and severe primary lactic acidosis.', 'dailymed-label'),
  -- Hipoglicemia
  ('nu-hipoglicemia', 'glicose', 'recommended', 'Indicado no tratamento da hipoglicemia induzida por insulina em adultos e crianças a partir dos 2 anos.', 'Indicated for the treatment of insulin-induced hypoglycaemia in adults and paediatric patients 2 years of age and older.', 'dailymed-label'),
  -- Antiácido gástrico
  ('nu-antiacido', 'calcio', 'active', 'Indicado como antiácido para alívio de indigestão ácida, azia e desconforto gástrico.', 'Indicated as an antacid for relief of acid indigestion, heartburn and upset stomach.', 'dailymed-label'),
  ('nu-antiacido', 'carbonato_calcio', 'active', 'Indicado como antiácido para alívio de indigestão ácida, azia e desconforto gástrico.', 'Indicated as an antacid for relief of acid indigestion, heartburn and upset stomach.', 'dailymed-label')
)
INSERT INTO public.comparison_coverage
  (target_id, drug_id, level, note_pt, note_en, source_id, source_locator, off_label, status, reviewed_at, next_review_at, is_archived)
SELECT
  t.id, d.id, c.level, c.note_pt, c.note_en, s.id,
  CASE WHEN c.source_slug = 'openfda-label'
    THEN 'openFDA — Drug Label API (FDA): Pyridoxine Hydrochloride Injection'
    ELSE 'DailyMed — rotulo aprovado (setid ' ||
      CASE c.drug_slug
        WHEN 'tiamina' THEN 'c4896996-cac8-44df-aa36-82e2b567c3b6'
        WHEN 'retinol' THEN '1abd66eb-6ac8-4a9e-a609-251e46ea1a27'
        WHEN 'acido-folico' THEN 'a4fd896d-0a44-4e53-bbb0-d716765e58b1'
        WHEN 'acido-ascorbico' THEN '388aad52-fc01-4784-9791-1dbc80c69306'
        WHEN 'cianocobalamina' THEN 'c6436212-9246-4e29-8540-9af992b667eb'
        WHEN 'fitomenadiona' THEN '3d571642-3d3a-41ae-855e-304ae4fff459'
        WHEN 'aminoacidos' THEN '8543b5be-0f43-4891-9e56-d7c39fe839b5'
        WHEN 'emulsao_lipidica' THEN '48c12fbe-c5e8-a1fc-e063-6294a90a15ae'
        WHEN 'sulfato-zinco' THEN 'e95134b0-a126-4d66-b2df-f1792a9589ff'
        WHEN 'zinco' THEN 'e95134b0-a126-4d66-b2df-f1792a9589ff'
        WHEN 'cloreto-potassio' THEN 'bf8e8ac7-e6a8-4571-a0ea-7bcab89290f6'
        WHEN 'gluconato-calcio' THEN '0522051a-d044-4cee-acbc-378a607b4855'
        WHEN 'sulfato-magnesio' THEN 'ea05b8f9-6e11-45c3-824a-4a78818019df'
        WHEN 'bicarbonato-sodio' THEN 'da484a2f-154f-48b4-8467-7a86729204c3'
        WHEN 'glicose' THEN '8cf6943f-16e8-4521-863c-09bb0b55e2a9'
        WHEN 'calcio' THEN 'f21c8cf7-45cb-492b-bf4a-462024a54569'
        WHEN 'carbonato_calcio' THEN 'f21c8cf7-45cb-492b-bf4a-462024a54569'
        ELSE ''
      END || '); confirmado em openFDA drug/label'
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

INSERT INTO public.comparison_coverage_history (coverage_id, action, after, reason)
SELECT cc.id, 'published', to_jsonb(cc), 'seed 336'
FROM public.comparison_coverage cc
JOIN public.comparison_targets t ON t.id = cc.target_id
JOIN public.comparison_groups g ON g.id = t.group_id
WHERE g.slug = 'nutricao'
  AND cc.status = 'published' AND cc.is_archived = false
  AND NOT EXISTS (
    SELECT 1 FROM public.comparison_coverage_history h WHERE h.coverage_id = cc.id
  );
