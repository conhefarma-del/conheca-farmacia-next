-- 321: Comparador — nova classe "Antidiabéticos" (ATC A10)
-- Grupo kind 'class' + 8 alvos + cobertura dos 16 fármacos A10 existentes em
-- public.drugs (4 já no comparador em grupos chronic + 12 novos).
-- Fontes: apenas já estabelecidas — ada-2026 e dailymed-label.

-- ============================================================
-- 1. Grupo por classe terapêutica
-- ============================================================
INSERT INTO public.comparison_groups (slug, name_pt, name_en, kind, scope_class, sort_order, status)
VALUES
  ('antidiabeticos', 'Antidiabéticos', 'Antidiabetics', 'class', 'Antidiabéticos', 95, 'published')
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
  ('antidiabeticos', 'dm-inicial', 'Diabetes tipo 2 — fase inicial', 'Type 2 diabetes — initial stage', 'Monoterapia inicial', 'Initial monotherapy', 10, false),
  ('antidiabeticos', 'dm-intens', 'Diabetes tipo 2 — intensificação', 'Type 2 diabetes — intensification', 'Associação à metformina', 'Add-on to metformin', 20, false),
  ('antidiabeticos', 'dm-avanc', 'Diabetes tipo 2 — doença avançada', 'Type 2 diabetes — advanced disease', 'Insulinização e controlo frágil', 'Insulinisation and fragile control', 30, false),
  ('antidiabeticos', 'dm-dcv', 'Doença cardiovascular', 'Cardiovascular disease', 'Prevenção de eventos cardiovasculares', 'Cardiovascular event prevention', 40, false),
  ('antidiabeticos', 'dm-drc', 'Doença renal crónica', 'Chronic kidney disease', 'Nefroproteção e ajuste de dose', 'Nephroprotection and dose adjustment', 50, false),
  ('antidiabeticos', 'dm-ic', 'Insuficiência cardíaca', 'Heart failure', 'Hospitalizações e sintomas', 'Hospitalisations and symptoms', 60, false),
  ('antidiabeticos', 'dm-obes', 'Obesidade', 'Obesity', 'Efeito no peso', 'Effect on weight', 70, false),
  ('antidiabeticos', 'dm-gravidez', 'Gravidez e amamentação', 'Pregnancy and breastfeeding', '', '', 80, true)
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
-- 3. Cobertura — Antidiabéticos (16 fármacos x 8 alvos)
-- ============================================================
WITH cells(target_slug, drug_slug, level, note_pt, note_en, source_slug) AS (
  VALUES
  -- Fase inicial
  ('dm-inicial', 'metformina', 'recommended', 'Primeira escolha se tolerada e TFG ≥ 45.', 'First choice if tolerated and eGFR ≥ 45.', 'ada-2026'),
  ('dm-inicial', 'gliclazida', 'active', 'Alternativa se metformina contraindicada.', 'Alternative if metformin is contraindicated.', 'ada-2026'),
  ('dm-inicial', 'glibenclamida', 'variable', 'Evitar em idosos e DRC; hipoglicemia prolongada.', 'Avoid in older adults and CKD; prolonged hypoglycaemia.', 'ada-2026'),
  ('dm-inicial', 'glimepirida', 'active', 'Alternativa se metformina contraindicada.', 'Alternative if metformin is contraindicated.', 'ada-2026'),
  ('dm-inicial', 'pioglitazona', 'active', 'Opção em esteatose hepática ou risco de AVC; cautela em IC.', 'Option in hepatic steatosis or stroke risk; caution in HF.', 'ada-2026'),
  ('dm-inicial', 'acarbose', 'active', 'Opção em hiperglicemia pós-prandial; pouca adesão por efeitos GI.', 'Option for postprandial hyperglycaemia; poor adherence due to GI effects.', 'ada-2026'),
  ('dm-inicial', 'sitagliptina', 'active', 'Opção com baixo risco de hipoglicemia; menor eficácia que metformina.', 'Option with low hypoglycaemia risk; less effective than metformin.', 'ada-2026'),
  ('dm-inicial', 'saxagliptina', 'active', 'Opção com baixo risco de hipoglicemia; cautela em IC.', 'Option with low hypoglycaemia risk; caution in HF.', 'ada-2026'),
  ('dm-inicial', 'vildagliptina', 'active', 'Opção com baixo risco de hipoglicemia.', 'Option with low hypoglycaemia risk.', 'ada-2026'),
  ('dm-inicial', 'empagliflozina', 'active', 'Pode usar desde o início se DCV/DRC/IC.', 'May be used from the start with CVD/CKD/HF.', 'ada-2026'),
  ('dm-inicial', 'dapagliflozina', 'active', 'Pode usar desde o início se DCV/DRC/IC.', 'May be used from the start with CVD/CKD/HF.', 'ada-2026'),
  ('dm-inicial', 'canagliflozina', 'active', 'Pode usar desde o início se DCV/DRC.', 'May be used from the start with CVD/CKD.', 'ada-2026'),
  ('dm-inicial', 'dulaglutida', 'active', 'Opção preferida com obesidade ou risco cardiovascular.', 'Preferred option with obesity or cardiovascular risk.', 'ada-2026'),
  ('dm-inicial', 'liraglutida', 'active', 'Opção preferida com obesidade ou risco cardiovascular.', 'Preferred option with obesity or cardiovascular risk.', 'ada-2026'),
  ('dm-inicial', 'insulina-nph', 'ineffective', 'Não indicada de rotina na fase inicial.', 'Not routinely indicated at the initial stage.', 'ada-2026'),
  ('dm-inicial', 'insulina-regular', 'ineffective', 'Não indicada de rotina na fase inicial.', 'Not routinely indicated at the initial stage.', 'ada-2026'),
  -- Intensificação
  ('dm-intens', 'metformina', 'recommended', 'Manter como base na associação.', 'Keep as the backbone of combination therapy.', 'ada-2026'),
  ('dm-intens', 'gliclazida', 'active', 'Associar à metformina.', 'Add to metformin.', 'ada-2026'),
  ('dm-intens', 'glibenclamida', 'variable', 'Evitar; hipoglicemia prolongada em associação.', 'Avoid; prolonged hypoglycaemia in combination.', 'ada-2026'),
  ('dm-intens', 'glimepirida', 'active', 'Associar à metformina.', 'Add to metformin.', 'ada-2026'),
  ('dm-intens', 'pioglitazona', 'active', 'Associação útil; cautela com IC e fraturas.', 'Useful combination; caution with HF and fractures.', 'ada-2026'),
  ('dm-intens', 'acarbose', 'variable', 'Associação com efeito modesto na HbA1c.', 'Combination with modest effect on HbA1c.', 'ada-2026'),
  ('dm-intens', 'sitagliptina', 'active', 'Associar à metformina; neutro no peso.', 'Add to metformin; weight neutral.', 'ada-2026'),
  ('dm-intens', 'saxagliptina', 'active', 'Associar à metformina; cautela em IC.', 'Add to metformin; caution in HF.', 'ada-2026'),
  ('dm-intens', 'vildagliptina', 'active', 'Associar à metformina; neutro no peso.', 'Add to metformin; weight neutral.', 'ada-2026'),
  ('dm-intens', 'empagliflozina', 'recommended', 'Associação preferida com benefício de órgão.', 'Preferred combination with organ benefit.', 'ada-2026'),
  ('dm-intens', 'dapagliflozina', 'recommended', 'Associação preferida com benefício de órgão.', 'Preferred combination with organ benefit.', 'ada-2026'),
  ('dm-intens', 'canagliflozina', 'recommended', 'Associação preferida com benefício de órgão.', 'Preferred combination with organ benefit.', 'ada-2026'),
  ('dm-intens', 'dulaglutida', 'recommended', 'Associação preferida; benefício cardiovascular e perda de peso.', 'Preferred combination; cardiovascular benefit and weight loss.', 'ada-2026'),
  ('dm-intens', 'liraglutida', 'recommended', 'Associação preferida; benefício cardiovascular e perda de peso.', 'Preferred combination; cardiovascular benefit and weight loss.', 'ada-2026'),
  ('dm-intens', 'insulina-nph', 'active', 'Opção se HbA1c muito elevada.', 'Option if HbA1c is very high.', 'ada-2026'),
  ('dm-intens', 'insulina-regular', 'active', 'Opção se HbA1c muito elevada; cobertura prandial.', 'Option if HbA1c is very high; prandial coverage.', 'ada-2026'),
  -- Doença avançada
  ('dm-avanc', 'metformina', 'active', 'Manter se tolerada.', 'Keep if tolerated.', 'ada-2026'),
  ('dm-avanc', 'gliclazida', 'active', 'Opção em recursos limitados.', 'Option in resource-limited settings.', 'ada-2026'),
  ('dm-avanc', 'glibenclamida', 'variable', 'Risco elevado de hipoglicemia; evitar.', 'High hypoglycaemia risk; avoid.', 'ada-2026'),
  ('dm-avanc', 'glimepirida', 'active', 'Opção em recursos limitados.', 'Option in resource-limited settings.', 'ada-2026'),
  ('dm-avanc', 'pioglitazona', 'variable', 'Pouco útil em doença avançada; cautela.', 'Little use in advanced disease; caution.', 'ada-2026'),
  ('dm-avanc', 'acarbose', 'variable', 'Pouco útil em doença avançada.', 'Little use in advanced disease.', 'ada-2026'),
  ('dm-avanc', 'sitagliptina', 'variable', 'Pouco potente em monoterapia.', 'Low potency as monotherapy.', 'ada-2026'),
  ('dm-avanc', 'saxagliptina', 'variable', 'Pouco potente em monoterapia.', 'Low potency as monotherapy.', 'ada-2026'),
  ('dm-avanc', 'vildagliptina', 'variable', 'Pouco potente em monoterapia.', 'Low potency as monotherapy.', 'ada-2026'),
  ('dm-avanc', 'empagliflozina', 'active', 'Associar, mas frequentemente insuficiente em monoterapia.', 'Add on, but often insufficient as monotherapy.', 'ada-2026'),
  ('dm-avanc', 'dapagliflozina', 'active', 'Associar, mas frequentemente insuficiente em monoterapia.', 'Add on, but often insufficient as monotherapy.', 'ada-2026'),
  ('dm-avanc', 'canagliflozina', 'active', 'Associar, mas frequentemente insuficiente em monoterapia.', 'Add on, but often insufficient as monotherapy.', 'ada-2026'),
  ('dm-avanc', 'dulaglutida', 'active', 'Opção, mas frequentemente insuficiente em monoterapia.', 'An option, but often insufficient as monotherapy.', 'ada-2026'),
  ('dm-avanc', 'liraglutida', 'active', 'Opção, mas frequentemente insuficiente em monoterapia.', 'An option, but often insufficient as monotherapy.', 'ada-2026'),
  ('dm-avanc', 'insulina-nph', 'recommended', 'Insulina basal (NPH) indicada.', 'Basal insulin (NPH) indicated.', 'ada-2026'),
  ('dm-avanc', 'insulina-regular', 'active', 'Insulina prandial em associação à basal, se necessário.', 'Prandial insulin added to basal, if needed.', 'ada-2026'),
  -- Doença cardiovascular
  ('dm-dcv', 'metformina', 'active', 'Base terapêutica.', 'Therapeutic backbone.', 'ada-2026'),
  ('dm-dcv', 'gliclazida', 'variable', 'Sem benefício cardiovascular demonstrado.', 'No demonstrated cardiovascular benefit.', 'ada-2026'),
  ('dm-dcv', 'glibenclamida', 'variable', 'Sem benefício cardiovascular; risco de hipoglicemia.', 'No cardiovascular benefit; hypoglycaemia risk.', 'ada-2026'),
  ('dm-dcv', 'glimepirida', 'variable', 'Sem benefício cardiovascular demonstrado.', 'No demonstrated cardiovascular benefit.', 'ada-2026'),
  ('dm-dcv', 'pioglitazona', 'active', 'Pode reduzir eventos em doentes selecionados; cautela em IC.', 'May reduce events in selected patients; caution in HF.', 'ada-2026'),
  ('dm-dcv', 'acarbose', 'variable', 'Sem benefício cardiovascular demonstrado.', 'No demonstrated cardiovascular benefit.', 'ada-2026'),
  ('dm-dcv', 'sitagliptina', 'variable', 'Neutra nos eventos cardiovasculares.', 'Neutral for cardiovascular events.', 'ada-2026'),
  ('dm-dcv', 'saxagliptina', 'variable', 'Aumenta hospitalização por IC; evitar.', 'Increases HF hospitalisation; avoid.', 'ada-2026'),
  ('dm-dcv', 'vildagliptina', 'variable', 'Sem benefício cardiovascular demonstrado.', 'No demonstrated cardiovascular benefit.', 'ada-2026'),
  ('dm-dcv', 'empagliflozina', 'recommended', 'Benefício cardiovascular comprovado.', 'Proven cardiovascular benefit.', 'ada-2026'),
  ('dm-dcv', 'dapagliflozina', 'recommended', 'Benefício cardiovascular comprovado.', 'Proven cardiovascular benefit.', 'ada-2026'),
  ('dm-dcv', 'canagliflozina', 'recommended', 'Benefício cardiovascular comprovado.', 'Proven cardiovascular benefit.', 'ada-2026'),
  ('dm-dcv', 'dulaglutida', 'recommended', 'Benefício cardiovascular comprovado.', 'Proven cardiovascular benefit.', 'ada-2026'),
  ('dm-dcv', 'liraglutida', 'recommended', 'Benefício cardiovascular comprovado.', 'Proven cardiovascular benefit.', 'ada-2026'),
  ('dm-dcv', 'insulina-nph', 'active', 'Controlo glicémico; sem benefício CV específico.', 'Glycaemic control; no specific CV benefit.', 'ada-2026'),
  ('dm-dcv', 'insulina-regular', 'active', 'Controlo glicémico; sem benefício CV específico.', 'Glycaemic control; no specific CV benefit.', 'ada-2026'),
  -- Doença renal crónica
  ('dm-drc', 'metformina', 'active', 'Ajustar dose; parar se TFG < 30.', 'Adjust dose; stop if eGFR < 30.', 'ada-2026'),
  ('dm-drc', 'gliclazida', 'variable', 'Usar com cautela; risco de hipoglicemia.', 'Use with caution; risk of hypoglycaemia.', 'ada-2026'),
  ('dm-drc', 'glibenclamida', 'variable', 'Evitar em DRC; hipoglicemia prolongada.', 'Avoid in CKD; prolonged hypoglycaemia.', 'ada-2026'),
  ('dm-drc', 'glimepirida', 'variable', 'Usar com cautela; ajustar dose.', 'Use with caution; adjust dose.', 'ada-2026'),
  ('dm-drc', 'pioglitazona', 'active', 'Não requer ajuste renal; cautela em IC.', 'No renal adjustment; caution in HF.', 'ada-2026'),
  ('dm-drc', 'acarbose', 'variable', 'Evitar se TFG < 30.', 'Avoid if eGFR < 30.', 'ada-2026'),
  ('dm-drc', 'sitagliptina', 'active', 'Ajustar dose por TFG.', 'Adjust dose by eGFR.', 'ada-2026'),
  ('dm-drc', 'saxagliptina', 'active', 'Ajustar dose por TFG.', 'Adjust dose by eGFR.', 'ada-2026'),
  ('dm-drc', 'vildagliptina', 'active', 'Ajustar dose por TFG.', 'Adjust dose by eGFR.', 'ada-2026'),
  ('dm-drc', 'empagliflozina', 'recommended', 'Nefroproteção demonstrada.', 'Proven nephroprotection.', 'ada-2026'),
  ('dm-drc', 'dapagliflozina', 'recommended', 'Nefroproteção demonstrada.', 'Proven nephroprotection.', 'ada-2026'),
  ('dm-drc', 'canagliflozina', 'recommended', 'Nefroproteção demonstrada.', 'Proven nephroprotection.', 'ada-2026'),
  ('dm-drc', 'dulaglutida', 'active', 'Opção na DRC; sem ajuste renal.', 'An option in CKD; no renal adjustment.', 'ada-2026'),
  ('dm-drc', 'liraglutida', 'active', 'Opção na DRC; sem ajuste renal.', 'An option in CKD; no renal adjustment.', 'ada-2026'),
  ('dm-drc', 'insulina-nph', 'active', 'Necessita ajuste de dose.', 'Requires dose adjustment.', 'ada-2026'),
  ('dm-drc', 'insulina-regular', 'active', 'Necessita ajuste de dose.', 'Requires dose adjustment.', 'ada-2026'),
  -- Insuficiência cardíaca
  ('dm-ic', 'metformina', 'variable', 'Cautela em IC descompensada.', 'Caution in decompensated HF.', 'ada-2026'),
  ('dm-ic', 'gliclazida', 'ineffective', 'Evitar; risco de hipoglicemia e aumento de peso.', 'Avoid; hypoglycaemia and weight gain.', 'ada-2026'),
  ('dm-ic', 'glibenclamida', 'ineffective', 'Evitar; risco de hipoglicemia e aumento de peso.', 'Avoid; hypoglycaemia and weight gain.', 'ada-2026'),
  ('dm-ic', 'glimepirida', 'ineffective', 'Evitar; risco de hipoglicemia e aumento de peso.', 'Avoid; hypoglycaemia and weight gain.', 'ada-2026'),
  ('dm-ic', 'pioglitazona', 'ineffective', 'Contraindicada em IC; retenção hídrica.', 'Contraindicated in HF; fluid retention.', 'dailymed-label'),
  ('dm-ic', 'acarbose', 'variable', 'Pouco estudada em IC.', 'Little studied in HF.', 'ada-2026'),
  ('dm-ic', 'sitagliptina', 'active', 'Neutra em IC; sem ajuste.', 'Neutral in HF; no adjustment.', 'ada-2026'),
  ('dm-ic', 'saxagliptina', 'ineffective', 'Aumenta hospitalização por IC; evitar.', 'Increases HF hospitalisation; avoid.', 'ada-2026'),
  ('dm-ic', 'vildagliptina', 'active', 'Opção; dados limitados em IC.', 'An option; limited data in HF.', 'ada-2026'),
  ('dm-ic', 'empagliflozina', 'recommended', 'Reduz hospitalizações por IC.', 'Reduces HF hospitalisations.', 'ada-2026'),
  ('dm-ic', 'dapagliflozina', 'recommended', 'Reduz hospitalizações por IC.', 'Reduces HF hospitalisations.', 'ada-2026'),
  ('dm-ic', 'canagliflozina', 'active', 'Benefício em IC menos estabelecido.', 'HF benefit less established.', 'ada-2026'),
  ('dm-ic', 'dulaglutida', 'active', 'Opção; sem ajuste na IC.', 'An option; no adjustment in HF.', 'ada-2026'),
  ('dm-ic', 'liraglutida', 'active', 'Opção; sem ajuste na IC.', 'An option; no adjustment in HF.', 'ada-2026'),
  ('dm-ic', 'insulina-nph', 'active', 'Opção se necessário; monitorizar fluidos.', 'Option if needed; monitor fluids.', 'ada-2026'),
  ('dm-ic', 'insulina-regular', 'active', 'Opção se necessário; monitorizar fluidos.', 'Option if needed; monitor fluids.', 'ada-2026'),
  -- Obesidade
  ('dm-obes', 'metformina', 'active', 'Neutra ou ligeira perda de peso.', 'Neutral or slight weight loss.', 'ada-2026'),
  ('dm-obes', 'gliclazida', 'variable', 'Ganho de peso.', 'Weight gain.', 'ada-2026'),
  ('dm-obes', 'glibenclamida', 'variable', 'Ganho de peso.', 'Weight gain.', 'ada-2026'),
  ('dm-obes', 'glimepirida', 'variable', 'Ganho de peso.', 'Weight gain.', 'ada-2026'),
  ('dm-obes', 'pioglitazona', 'variable', 'Ganho de peso e edema.', 'Weight gain and oedema.', 'ada-2026'),
  ('dm-obes', 'acarbose', 'variable', 'Neutra no peso; pouca adesão.', 'Weight neutral; poor adherence.', 'ada-2026'),
  ('dm-obes', 'sitagliptina', 'active', 'Neutra no peso.', 'Weight neutral.', 'ada-2026'),
  ('dm-obes', 'saxagliptina', 'active', 'Neutra no peso.', 'Weight neutral.', 'ada-2026'),
  ('dm-obes', 'vildagliptina', 'active', 'Neutra no peso.', 'Weight neutral.', 'ada-2026'),
  ('dm-obes', 'empagliflozina', 'recommended', 'Perda de peso moderada.', 'Moderate weight loss.', 'ada-2026'),
  ('dm-obes', 'dapagliflozina', 'recommended', 'Perda de peso moderada.', 'Moderate weight loss.', 'ada-2026'),
  ('dm-obes', 'canagliflozina', 'recommended', 'Perda de peso moderada.', 'Moderate weight loss.', 'ada-2026'),
  ('dm-obes', 'dulaglutida', 'recommended', 'Perda de peso significativa.', 'Significant weight loss.', 'ada-2026'),
  ('dm-obes', 'liraglutida', 'recommended', 'Perda de peso significativa.', 'Significant weight loss.', 'ada-2026'),
  ('dm-obes', 'insulina-nph', 'variable', 'Ganho de peso.', 'Weight gain.', 'ada-2026'),
  ('dm-obes', 'insulina-regular', 'variable', 'Ganho de peso.', 'Weight gain.', 'ada-2026'),
  -- Gravidez e amamentação
  ('dm-gravidez', 'metformina', 'active', 'Pode ser usada em casos selecionados.', 'May be used in selected cases.', 'ada-2026'),
  ('dm-gravidez', 'gliclazida', 'variable', 'Preferir insulina; gliclazida é opção.', 'Prefer insulin; gliclazide is an option.', 'ada-2026'),
  ('dm-gravidez', 'glibenclamida', 'variable', 'Atravessa a placenta; preferir insulina.', 'Crosses the placenta; prefer insulin.', 'dailymed-label'),
  ('dm-gravidez', 'glimepirida', 'variable', 'Dados limitados; preferir insulina.', 'Limited data; prefer insulin.', 'dailymed-label'),
  ('dm-gravidez', 'pioglitazona', 'ineffective', 'Dados limitados; evitar na gravidez.', 'Limited data; avoid in pregnancy.', 'dailymed-label'),
  ('dm-gravidez', 'acarbose', 'variable', 'Dados limitados; preferir insulina.', 'Limited data; prefer insulin.', 'dailymed-label'),
  ('dm-gravidez', 'sitagliptina', 'variable', 'Dados limitados; preferir insulina.', 'Limited data; prefer insulin.', 'dailymed-label'),
  ('dm-gravidez', 'saxagliptina', 'variable', 'Dados limitados; preferir insulina.', 'Limited data; prefer insulin.', 'dailymed-label'),
  ('dm-gravidez', 'vildagliptina', 'variable', 'Dados limitados; preferir insulina.', 'Limited data; prefer insulin.', 'dailymed-label'),
  ('dm-gravidez', 'empagliflozina', 'ineffective', 'Contraindicada.', 'Contraindicated.', 'dailymed-label'),
  ('dm-gravidez', 'dapagliflozina', 'ineffective', 'Contraindicada.', 'Contraindicated.', 'dailymed-label'),
  ('dm-gravidez', 'canagliflozina', 'ineffective', 'Contraindicada.', 'Contraindicated.', 'dailymed-label'),
  ('dm-gravidez', 'dulaglutida', 'variable', 'Dados limitados; preferir insulina.', 'Limited data; prefer insulin.', 'dailymed-label'),
  ('dm-gravidez', 'liraglutida', 'variable', 'Dados limitados; preferir insulina.', 'Limited data; prefer insulin.', 'dailymed-label'),
  ('dm-gravidez', 'insulina-nph', 'recommended', 'Tratamento de escolha.', 'Treatment of choice.', 'ada-2026'),
  ('dm-gravidez', 'insulina-regular', 'recommended', 'Tratamento de escolha; insulina prandial.', 'Treatment of choice; prandial insulin.', 'ada-2026')
)
INSERT INTO public.comparison_coverage
  (target_id, drug_id, level, note_pt, note_en, source_id, source_locator, off_label, status, reviewed_at, next_review_at, is_archived)
SELECT
  t.id, d.id, c.level, c.note_pt, c.note_en, s.id,
  CASE c.source_slug
    WHEN 'ada-2026' THEN 'ADA Standards of Care 2026'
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

-- Histórico (auditoria)
INSERT INTO public.comparison_coverage_history (coverage_id, action, after, reason)
SELECT cc.id, 'published', to_jsonb(cc), 'seed 321'
FROM public.comparison_coverage cc
JOIN public.comparison_targets t ON t.id = cc.target_id
JOIN public.comparison_groups g ON g.id = t.group_id
WHERE g.slug = 'antidiabeticos'
  AND cc.status = 'published' AND cc.is_archived = false
  AND NOT EXISTS (
    SELECT 1 FROM public.comparison_coverage_history h WHERE h.coverage_id = cc.id
  );
