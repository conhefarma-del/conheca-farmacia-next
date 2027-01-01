-- 323: Comparador — nova classe "Hormonas e Endocrinologia" (ATC H na base)
-- Grupo kind 'class' + 12 alvos + cobertura dos 27 fármacos ativos da classe.
-- Fontes: apenas já estabelecida — dailymed-label (rótulos aprovados).

-- ============================================================
-- 1. Grupo por classe terapêutica
-- ============================================================
INSERT INTO public.comparison_groups (slug, name_pt, name_en, kind, scope_class, sort_order, status)
VALUES
  ('hormonas', 'Hormonas e Endocrinologia', 'Hormones and Endocrinology', 'class', 'Hormonas e Endocrinologia', 140, 'published')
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
  ('hormonas', 'hn-hipotiroidismo', 'Hipotiroidismo', 'Hypothyroidism', 'Substituição hormonal', 'Hormone replacement', 10, false),
  ('hormonas', 'hn-hipertiroidismo', 'Hipertiroidismo', 'Hyperthyroidism', 'Terapêutica antitiroideia', 'Antithyroid therapy', 20, false),
  ('hormonas', 'hn-suprarrenal', 'Insuficiência suprarrenal e inflamação', 'Adrenal insufficiency and inflammation', 'Corticosteroides', 'Corticosteroids', 30, false),
  ('hormonas', 'hn-contracecao', 'Contraceção hormonal', 'Hormonal contraception', '', '', 40, false),
  ('hormonas', 'hn-menopausa', 'Terapêutica hormonal da menopausa', 'Menopausal hormone therapy', 'Sintomas e proteção do endométrio', 'Symptoms and endometrial protection', 50, false),
  ('hormonas', 'hn-hipogonadismo', 'Hipogonadismo masculino', 'Male hypogonadism', 'Défice de testosterona', 'Testosterone deficiency', 60, false),
  ('hormonas', 'hn-infertilidade', 'Infertilidade e indução da ovulação', 'Infertility and ovulation induction', '', '', 70, false),
  ('hormonas', 'hn-obstetricia', 'Obstetrícia', 'Obstetrics', 'Trabalho de parto e hemorragia pós-parto', 'Labour and postpartum haemorrhage', 80, false),
  ('hormonas', 'hn-cancro', 'Cancro hormono-dependente', 'Hormone-dependent cancer', 'Mama, próstata e endométrio', 'Breast, prostate and endometrium', 90, false),
  ('hormonas', 'hn-hematologia', 'Anemia, neutropenia e suporte', 'Anaemia, neutropenia and support', 'Suporte hematológico e ósseo', 'Haematological and bone support', 100, false),
  ('hormonas', 'hn-diabetes-insipida', 'Diabetes insípida', 'Diabetes insipidus', '', '', 110, false),
  ('hormonas', 'hn-gravidez', 'Gravidez e amamentação', 'Pregnancy and breastfeeding', '', '', 120, true)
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
-- 3. Cobertura — Hormonas e Endocrinologia
-- ============================================================
WITH cells(target_slug, drug_slug, level, note_pt, note_en, source_slug) AS (
  VALUES
  -- Hipotiroidismo
  ('hn-hipotiroidismo', 'levotiroxina', 'recommended', 'Tratamento de substituição de escolha.', 'Replacement treatment of choice.', 'dailymed-label'),
  -- Hipertiroidismo
  ('hn-hipertiroidismo', 'tiamazol', 'recommended', 'Antitiroideu de primeira linha; vigiar hemograma e fígado.', 'First-line antithyroid drug; monitor blood count and liver.', 'dailymed-label'),
  ('hn-hipertiroidismo', 'carbimazol', 'recommended', 'Pró-fármaco do tiamazol; primeira linha.', 'Prodrug of methimazole; first line.', 'dailymed-label'),
  ('hn-hipertiroidismo', 'propiltiouracilo', 'active', 'Alternativa; preferido no 1.º trimestre da gravidez e na crise tirotóxica.', 'Alternative; preferred in the 1st trimester and thyroid storm.', 'dailymed-label'),
  -- Insuficiência suprarrenal e inflamação
  ('hn-suprarrenal', 'dexametasona', 'recommended', 'Corticoide potente sem retenção de sódio; várias indicações.', 'Potent corticosteroid without sodium retention; several indications.', 'dailymed-label'),
  ('hn-suprarrenal', 'prednisolona', 'recommended', 'Corticoide de escolha na substituição da insuficiência suprarrenal.', 'Corticosteroid of choice for adrenal insufficiency replacement.', 'dailymed-label'),
  -- Contraceção hormonal
  ('hn-contracecao', 'levonorgestrel', 'recommended', 'Progestagénio em contraceção oral, implante e contraceção de emergência.', 'Progestin in oral contraception, implant and emergency contraception.', 'dailymed-label'),
  ('hn-contracecao', 'levonorgestrel-etinilestradiol', 'recommended', 'Contraceção oral combinada de uso diário.', 'Combined oral contraception for daily use.', 'dailymed-label'),
  ('hn-contracecao', 'medroxiprogesterona', 'active', 'Progestagénio injetável de longa duração.', 'Long-acting injectable progestin.', 'dailymed-label'),
  ('hn-contracecao', 'noreisterona', 'active', 'Progestagénio para contraceção oral.', 'Progestin for oral contraception.', 'dailymed-label'),
  ('hn-contracecao', 'progesterona', 'active', 'Opção em contraceção e suporte lúteo.', 'An option in contraception and luteal support.', 'dailymed-label'),
  -- Terapêutica hormonal da menopausa
  ('hn-menopausa', 'estradiol', 'recommended', 'Estrogénio de escolha na terapêutica hormonal da menopausa.', 'Oestrogen of choice in menopausal hormone therapy.', 'dailymed-label'),
  ('hn-menopausa', 'progesterona', 'active', 'Progestagénio associado para proteger o endométrio.', 'Added progestin to protect the endometrium.', 'dailymed-label'),
  ('hn-menopausa', 'medroxiprogesterona', 'active', 'Progestagénio associado para proteger o endométrio.', 'Added progestin to protect the endometrium.', 'dailymed-label'),
  ('hn-menopausa', 'noreisterona', 'active', 'Progestagénio associado em terapêutica combinada.', 'Added progestin in combined therapy.', 'dailymed-label'),
  -- Hipogonadismo masculino
  ('hn-hipogonadismo', 'testosterona', 'recommended', 'Tratamento de substituição no hipogonadismo masculino.', 'Replacement treatment in male hypogonadism.', 'dailymed-label'),
  -- Infertilidade e indução da ovulação
  ('hn-infertilidade', 'clomifeno', 'recommended', 'Indutor da ovulação de primeira linha em anovulação.', 'First-line ovulation inducer in anovulation.', 'dailymed-label'),
  -- Obstetrícia
  ('hn-obstetricia', 'oxitocina', 'recommended', 'Indução do trabalho de parto e prevenção da hemorragia pós-parto.', 'Induction of labour and prevention of postpartum haemorrhage.', 'dailymed-label'),
  ('hn-obstetricia', 'metilergometrina', 'active', 'Prevenção e tratamento da hemorragia pós-parto.', 'Prevention and treatment of postpartum haemorrhage.', 'dailymed-label'),
  ('hn-obstetricia', 'misoprostol', 'recommended', 'Prevenção e tratamento da hemorragia pós-parto e indução do parto.', 'Prevention and treatment of postpartum haemorrhage and induction of labour.', 'dailymed-label'),
  -- Cancro hormono-dependente
  ('hn-cancro', 'tamoxifeno', 'recommended', 'Terapêutica hormonal de escolha no cancro da mama hormono-dependente.', 'Hormonal therapy of choice in hormone-dependent breast cancer.', 'dailymed-label'),
  ('hn-cancro', 'anastrozol', 'recommended', 'Inibidor da aromatase de primeira linha no cancro da mama pós-menopausa.', 'First-line aromatase inhibitor in postmenopausal breast cancer.', 'dailymed-label'),
  ('hn-cancro', 'flutamida', 'active', 'Antiandrogénio no cancro da próstata.', 'Antiandrogen in prostate cancer.', 'dailymed-label'),
  ('hn-cancro', 'degarelix', 'active', 'Antagonista da GnRH no cancro da próstata avançado.', 'GnRH antagonist in advanced prostate cancer.', 'dailymed-label'),
  ('hn-cancro', 'megestrol', 'active', 'Progestagénio no cancro avançado da mama e do endométrio.', 'Progestin in advanced breast and endometrial cancer.', 'dailymed-label'),
  -- Anemia, neutropenia e suporte
  ('hn-hematologia', 'epoetina_alfa', 'recommended', 'Tratamento da anemia na DRC e quimioterapia; vigiar tensão e trombose.', 'Treatment of anaemia in CKD and chemotherapy; monitor blood pressure and thrombosis.', 'dailymed-label'),
  ('hn-hematologia', 'filgrastim', 'recommended', 'Estimula neutrófilos na neutropenia induzida por quimioterapia.', 'Stimulates neutrophils in chemotherapy-induced neutropenia.', 'dailymed-label'),
  ('hn-hematologia', 'folinato_calcio', 'recommended', 'Resgate após metotrexato e suporte na anemia megaloblástica.', 'Rescue after methotrexate and support in megaloblastic anaemia.', 'dailymed-label'),
  ('hn-hematologia', 'calcitriol', 'active', 'Suplemento ativo de vitamina D na DRC e hipoparatiroidismo.', 'Active vitamin D supplement in CKD and hypoparathyroidism.', 'dailymed-label'),
  -- Diabetes insípida
  ('hn-diabetes-insipida', 'desmopressina', 'recommended', 'Tratamento de escolha na diabetes insípida central e na enurese noturna.', 'Treatment of choice in central diabetes insipidus and nocturnal enuresis.', 'dailymed-label'),
  -- Gravidez e amamentação
  ('hn-gravidez', 'levotiroxina', 'recommended', 'Manter; a dose habitual aumenta na gravidez.', 'Continue; the usual dose increases in pregnancy.', 'dailymed-label'),
  ('hn-gravidez', 'propiltiouracilo', 'recommended', 'Antitiroideu preferido no 1.º trimestre.', 'Preferred antithyroid drug in the 1st trimester.', 'dailymed-label'),
  ('hn-gravidez', 'tiamazol', 'variable', 'Evitar no 1.º trimestre; usar no 2.º e 3.º.', 'Avoid in the 1st trimester; use in the 2nd and 3rd.', 'dailymed-label'),
  ('hn-gravidez', 'carbimazol', 'variable', 'Evitar no 1.º trimestre; usar no 2.º e 3.º.', 'Avoid in the 1st trimester; use in the 2nd and 3rd.', 'dailymed-label'),
  ('hn-gravidez', 'prednisolona', 'active', 'Pode usar-se na gravidez; monitorizar.', 'May be used in pregnancy; monitor.', 'dailymed-label'),
  ('hn-gravidez', 'dexametasona', 'variable', 'Usada em situações selecionadas; atravessa a placenta.', 'Used in selected situations; crosses the placenta.', 'dailymed-label'),
  ('hn-gravidez', 'estradiol', 'variable', 'Dados limitados; evitar se possível.', 'Limited data; avoid if possible.', 'dailymed-label'),
  ('hn-gravidez', 'levonorgestrel', 'active', 'Opção em contraceção de emergência e implante durante a amamentação.', 'An option in emergency contraception and implant during breastfeeding.', 'dailymed-label'),
  ('hn-gravidez', 'levonorgestrel-etinilestradiol', 'ineffective', 'Contraindicada na gravidez e no pós-parto imediato.', 'Contraindicated in pregnancy and the immediate postpartum period.', 'dailymed-label'),
  ('hn-gravidez', 'medroxiprogesterona', 'active', 'Pode usar-se na amamentação.', 'May be used during breastfeeding.', 'dailymed-label'),
  ('hn-gravidez', 'progesterona', 'recommended', 'Utilizada no suporte lúteo e ameaça de aborto.', 'Used for luteal support and threatened miscarriage.', 'dailymed-label'),
  ('hn-gravidez', 'noreisterona', 'active', 'Pode usar-se na amamentação.', 'May be used during breastfeeding.', 'dailymed-label'),
  ('hn-gravidez', 'clomifeno', 'ineffective', 'Contraindicado na gravidez.', 'Contraindicated in pregnancy.', 'dailymed-label'),
  ('hn-gravidez', 'oxitocina', 'recommended', 'Usada no trabalho de parto e pós-parto.', 'Used in labour and postpartum.', 'dailymed-label'),
  ('hn-gravidez', 'metilergometrina', 'active', 'Usada no pós-parto para hemorragia.', 'Used postpartum for haemorrhage.', 'dailymed-label'),
  ('hn-gravidez', 'misoprostol', 'variable', 'Uso obstétrico rigoroso; risco fetal fora de indicação.', 'Strict obstetric use; fetal risk outside the indication.', 'dailymed-label'),
  ('hn-gravidez', 'tamoxifeno', 'ineffective', 'Contraindicado na gravidez.', 'Contraindicated in pregnancy.', 'dailymed-label'),
  ('hn-gravidez', 'anastrozol', 'ineffective', 'Contraindicado na gravidez.', 'Contraindicated in pregnancy.', 'dailymed-label'),
  ('hn-gravidez', 'flutamida', 'ineffective', 'Contraindicado na gravidez.', 'Contraindicated in pregnancy.', 'dailymed-label'),
  ('hn-gravidez', 'degarelix', 'ineffective', 'Contraindicado na gravidez.', 'Contraindicated in pregnancy.', 'dailymed-label'),
  ('hn-gravidez', 'megestrol', 'ineffective', 'Contraindicado na gravidez.', 'Contraindicated in pregnancy.', 'dailymed-label'),
  ('hn-gravidez', 'desmopressina', 'active', 'Pode usar-se na diabetes insípida da gravidez.', 'May be used in diabetes insipidus in pregnancy.', 'dailymed-label'),
  ('hn-gravidez', 'epoetina_alfa', 'variable', 'Dados limitados; usar apenas se necessário.', 'Limited data; use only if needed.', 'dailymed-label'),
  ('hn-gravidez', 'filgrastim', 'variable', 'Dados limitados; usar apenas se necessário.', 'Limited data; use only if needed.', 'dailymed-label'),
  ('hn-gravidez', 'folinato_calcio', 'active', 'Pode usar-se na gravidez.', 'May be used in pregnancy.', 'dailymed-label'),
  ('hn-gravidez', 'calcitriol', 'active', 'Pode usar-se na gravidez, conforme indicação.', 'May be used in pregnancy, as indicated.', 'dailymed-label'),
  ('hn-gravidez', 'testosterona', 'ineffective', 'Contraindicada na gravidez.', 'Contraindicated in pregnancy.', 'dailymed-label')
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
SELECT cc.id, 'published', to_jsonb(cc), 'seed 323'
FROM public.comparison_coverage cc
JOIN public.comparison_targets t ON t.id = cc.target_id
JOIN public.comparison_groups g ON g.id = t.group_id
WHERE g.slug = 'hormonas'
  AND cc.status = 'published' AND cc.is_archived = false
  AND NOT EXISTS (
    SELECT 1 FROM public.comparison_coverage_history h WHERE h.coverage_id = cc.id
  );
