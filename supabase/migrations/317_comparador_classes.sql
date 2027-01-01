-- 317: Comparador — novas classes terapêuticas com fármacos já existentes
-- Anti-hipertensores, estatinas, anticoagulantes/antiagregantes e antidepressivos.
-- Fontes: ESC 2024 (HTA), ESC/EAS 2019 (dislipidemias), ESC 2024 (FA),
-- CHEST 2021 (TEV), NICE NG222 (depressão), DailyMed/FDA (rótulos).
-- Segue o fluxo de 315/316: grupos + alvos + fontes + células published + histórico.

ALTER TABLE public.comparison_groups DROP CONSTRAINT IF EXISTS comparison_groups_kind_check;
ALTER TABLE public.comparison_groups
  ADD CONSTRAINT comparison_groups_kind_check CHECK (kind IN ('bacteria', 'chronic', 'class'));

-- ============================================================
-- 1. Fontes
-- ============================================================
INSERT INTO public.comparison_sources
  (slug, name, source_type, url, jurisdiction, source_date, accessed_at, snapshot, snapshot_hash, is_public, status)
VALUES
  ('esc-hta-2024', 'ESC — Guidelines for the management of elevated blood pressure and hypertension 2024', 'guideline', 'https://www.escardio.org/Guidelines/Clinical-Practice-Guidelines/Elevated-Blood-Pressure-and-Hypertension', 'INT', '2024-08-30', '2026-12-31', 'ESC 2024: recomendacoes para o tratamento da hipertensao arterial, incluindo primeira linha, comorbilidades e gravidez.', md5('ESC 2024 HTA'), true, 'published'),
  ('esc-eas-2019', 'ESC/EAS — Guidelines for the management of dyslipidaemias 2019', 'guideline', 'https://www.escardio.org/Guidelines/Clinical-Practice-Guidelines/Dyslipidaemias', 'INT', '2019-08-31', '2026-12-31', 'ESC/EAS 2019: estratificacao de risco cardiovascular e intensidade da terapêutica com estatinas.', md5('ESC EAS 2019'), true, 'published'),
  ('esc-af-2024', 'ESC — Guidelines for the management of atrial fibrillation 2024', 'guideline', 'https://www.escardio.org/Guidelines/Clinical-Practice-Guidelines/Atrial-Fibrillation', 'INT', '2024-08-30', '2026-12-31', 'ESC 2024: prevencao de AVC na fibrilhacao auricular e escolha de anticoagulante.', md5('ESC AF 2024'), true, 'published'),
  ('chest-vte-2021', 'CHEST — Antithrombotic Therapy for VTE Disease 2021', 'guideline', 'https://journal.chestnet.org/article/S0012-3692(21)01506-3/fulltext', 'INT', '2021-12-01', '2026-12-31', 'CHEST 2021: tratamento e profilaxia do tromboembolismo venoso em adultos.', md5('CHEST VTE 2021'), true, 'published'),
  ('nice-ng222', 'NICE — Depression in adults: treatment and management (NG222)', 'guideline', 'https://www.nice.org.uk/guidance/ng222', 'UK', '2022-06-29', '2026-12-31', 'NICE NG222: escolha de antidepressivo, duracao e situacoes especiais.', md5('NICE NG222'), true, 'published')
ON CONFLICT (slug) DO UPDATE SET
  name = EXCLUDED.name,
  source_type = EXCLUDED.source_type,
  url = EXCLUDED.url,
  jurisdiction = EXCLUDED.jurisdiction,
  source_date = EXCLUDED.source_date,
  accessed_at = EXCLUDED.accessed_at,
  snapshot = EXCLUDED.snapshot,
  snapshot_hash = EXCLUDED.snapshot_hash,
  is_public = true,
  status = 'published',
  is_archived = false;

-- ============================================================
-- 2. Grupos por classe terapêutica
-- ============================================================
INSERT INTO public.comparison_groups (slug, name_pt, name_en, kind, scope_class, sort_order, status)
VALUES
  ('anti-hipertensores', 'Anti-hipertensores', 'Antihypertensives', 'class', 'Anti-hipertensores', 100, 'published'),
  ('estatinas', 'Estatinas', 'Statins', 'class', 'Hipolipemiantes', 110, 'published'),
  ('anticoagulantes', 'Anticoagulantes e antiagregantes', 'Anticoagulants and antiplatelets', 'class', 'Anticoagulantes / Antiagregantes', 120, 'published'),
  ('antidepressivos', 'Antidepressivos', 'Antidepressants', 'class', 'Antidepressivos', 130, 'published')
ON CONFLICT (slug) DO UPDATE SET
  name_pt = EXCLUDED.name_pt,
  name_en = EXCLUDED.name_en,
  kind = EXCLUDED.kind,
  scope_class = EXCLUDED.scope_class,
  sort_order = EXCLUDED.sort_order,
  status = 'published',
  is_archived = false;

-- ============================================================
-- 3. Alvos
-- ============================================================
INSERT INTO public.comparison_targets
  (group_id, slug, name_pt, name_en, note_pt, note_en, sort_order, requires_second_review, status)
SELECT g.id, v.slug, v.name_pt, v.name_en, v.note_pt, v.note_en, v.sort_order, v.req, 'published'
FROM (VALUES
  ('anti-hipertensores', 'hta-essencial', 'Hipertensão arterial essencial', 'Essential hypertension', 'Tratamento inicial e manutenção', 'Initial and maintenance therapy', 10, false),
  ('anti-hipertensores', 'hta-ic-fer', 'Hipertensão com IC FE reduzida', 'Hypertension with HFrEF', 'FEVE ≤ 40%', 'LVEF ≤ 40%', 20, false),
  ('anti-hipertensores', 'hta-drc', 'Hipertensão com DRC', 'Hypertension with CKD', 'Albuminúria ou TFG reduzida', 'Albuminuria or reduced eGFR', 30, false),
  ('anti-hipertensores', 'hta-gravidez', 'Hipertensão na gravidez', 'Hypertension in pregnancy', 'Pré-eclâmpsia e hipertensão gestacional', 'Pre-eclampsia and gestational hypertension', 40, true),
  ('estatinas', 'est-secundaria', 'Prevenção cardiovascular secundária', 'Secondary cardiovascular prevention', 'Após EAM ou AVC isquémico', 'After MI or ischaemic stroke', 10, false),
  ('estatinas', 'est-primaria', 'Prevenção primária — risco elevado', 'Primary prevention — high risk', 'Risco cardiovascular elevado', 'High cardiovascular risk', 20, false),
  ('estatinas', 'est-drc', 'Doença renal crónica', 'Chronic kidney disease', 'Inclui doentes em diálise', 'Includes dialysis patients', 30, false),
  ('estatinas', 'est-gravidez', 'Gravidez e amamentação', 'Pregnancy and breastfeeding', '', '', 40, true),
  ('anticoagulantes', 'ac-fa', 'Fibrilhação auricular — prevenção de AVC', 'Atrial fibrillation — stroke prevention', 'FA não valvular, CHA2DS2-VASc ≥ 2', 'Non-valvular AF, CHA2DS2-VASc ≥ 2', 10, true),
  ('anticoagulantes', 'ac-tev', 'Tromboembolismo venoso — tratamento', 'Venous thromboembolism — treatment', 'TVP ou EP aguda', 'Acute DVT or PE', 20, false),
  ('anticoagulantes', 'ac-sc', 'Síndrome coronária aguda', 'Acute coronary syndrome', 'Fase aguda e pós-SCI', 'Acute phase and post-ACS', 30, false),
  ('anticoagulantes', 'ac-valvulas', 'Próteses valvulares mecânicas', 'Mechanical heart valves', 'Anticoagulação de longa duração', 'Long-term anticoagulation', 40, true),
  ('anticoagulantes', 'ac-gravidez', 'Gravidez', 'Pregnancy', '', '', 50, true),
  ('antidepressivos', 'ad-depressao', 'Episódio depressivo major', 'Major depressive episode', 'Tratamento de primeira linha', 'First-line treatment', 10, false),
  ('antidepressivos', 'ad-ansiedade', 'Depressão com ansiedade', 'Depression with anxiety', 'Com perturbação de ansiedade generalizada', 'With generalised anxiety disorder', 20, false),
  ('antidepressivos', 'ad-dor-neuropatica', 'Dor neuropática', 'Neuropathic pain', 'Polineuropatia diabética, nevralgia pós-herpética', 'Diabetic polyneuropathy, post-herpetic neuralgia', 30, false),
  ('antidepressivos', 'ad-idosos', 'Depressão em idosos', 'Depression in older adults', 'Risco de quedas, hiponatremia e anticolinérgicos', 'Falls, hyponatraemia and anticholinergic risk', 40, false),
  ('antidepressivos', 'ad-gravidez', 'Gravidez e amamentação', 'Pregnancy and breastfeeding', '', '', 50, true)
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
-- 4. Cobertura — Anti-hipertensores
-- ============================================================
WITH cells(target_slug, drug_slug, level, note_pt, note_en, source_slug) AS (
  VALUES
  ('hta-essencial', 'ramipril', 'recommended', 'IECA de primeira linha; reduz eventos cardiovasculares.', 'First-line ACE inhibitor; reduces cardiovascular events.', 'esc-hta-2024'),
  ('hta-essencial', 'lisinopril', 'recommended', 'IECA de primeira linha, uma toma diária.', 'First-line ACE inhibitor, once daily.', 'esc-hta-2024'),
  ('hta-essencial', 'enalapril', 'recommended', 'IECA de primeira linha, duas tomas diárias.', 'First-line ACE inhibitor, twice daily.', 'esc-hta-2024'),
  ('hta-essencial', 'losartana', 'recommended', 'ARA II de primeira linha; alternativa se tosse com IECA.', 'First-line ARB; alternative if cough on ACE inhibitor.', 'esc-hta-2024'),
  ('hta-essencial', 'valsartana', 'recommended', 'ARA II de primeira linha; uma toma diária.', 'First-line ARB; once daily.', 'esc-hta-2024'),
  ('hta-essencial', 'amlodipina', 'recommended', 'BCC di-hidropiridínico de primeira linha.', 'First-line dihydropyridine calcium channel blocker.', 'esc-hta-2024'),
  ('hta-essencial', 'nifedipina', 'recommended', 'BCC de primeira linha; usar formulação de libertação prolongada.', 'First-line calcium channel blocker; use extended-release form.', 'esc-hta-2024'),
  ('hta-essencial', 'hidroclorotiazida', 'recommended', 'Tiazídico de primeira linha em monoterapia ou associação.', 'First-line thiazide as monotherapy or combination.', 'esc-hta-2024'),
  ('hta-essencial', 'indapamida', 'recommended', 'Tiazídico de primeira linha, bem tolerado.', 'First-line thiazide-like diuretic, well tolerated.', 'esc-hta-2024'),
  ('hta-essencial', 'furosemida', 'variable', 'Diurético de ansa; pouco útil na HTA sem sobrecarga de volume.', 'Loop diuretic; limited role in hypertension without volume overload.', 'esc-hta-2024'),
  ('hta-essencial', 'espironolactona', 'active', 'Quarto fármaco na HTA resistente; útil se hiperaldosteronismo.', 'Fourth-line drug in resistant hypertension; useful in hyperaldosteronism.', 'esc-hta-2024'),
  ('hta-essencial', 'bisoprolol', 'active', 'Betabloqueador útil, sobretudo com cardiopatia isquémica.', 'Useful beta-blocker, especially with ischaemic heart disease.', 'esc-hta-2024'),
  ('hta-essencial', 'metoprolol', 'active', 'Betabloqueador útil, sobretudo com cardiopatia isquémica.', 'Useful beta-blocker, especially with ischaemic heart disease.', 'esc-hta-2024'),
  ('hta-ic-fer', 'ramipril', 'recommended', 'Reduz mortalidade e hospitalizações na IC-FER.', 'Reduces mortality and hospitalisations in HFrEF.', 'esc-hta-2024'),
  ('hta-ic-fer', 'lisinopril', 'recommended', 'Reduz mortalidade e hospitalizações na IC-FER.', 'Reduces mortality and hospitalisations in HFrEF.', 'esc-hta-2024'),
  ('hta-ic-fer', 'enalapril', 'recommended', 'Reduz mortalidade e hospitalizações na IC-FER.', 'Reduces mortality and hospitalisations in HFrEF.', 'esc-hta-2024'),
  ('hta-ic-fer', 'losartana', 'recommended', 'Alternativa ao IECA quando não tolerado.', 'Alternative to ACE inhibitor when not tolerated.', 'esc-hta-2024'),
  ('hta-ic-fer', 'valsartana', 'recommended', 'Alternativa ao IECA quando não tolerado.', 'Alternative to ACE inhibitor when not tolerated.', 'esc-hta-2024'),
  ('hta-ic-fer', 'amlodipina', 'variable', 'Sem benefício de mortalidade; opção para controlo da PA.', 'No mortality benefit; an option for blood pressure control.', 'esc-hta-2024'),
  ('hta-ic-fer', 'nifedipina', 'variable', 'Sem benefício de mortalidade; opção para controlo da PA.', 'No mortality benefit; an option for blood pressure control.', 'esc-hta-2024'),
  ('hta-ic-fer', 'hidroclorotiazida', 'variable', 'Não é diurético de escolha na IC; usar diurético de ansa se congestão.', 'Not the diuretic of choice in heart failure; use a loop diuretic if congested.', 'esc-hta-2024'),
  ('hta-ic-fer', 'indapamida', 'variable', 'Não é diurético de escolha na IC; usar diurético de ansa se congestão.', 'Not the diuretic of choice in heart failure; use a loop diuretic if congested.', 'esc-hta-2024'),
  ('hta-ic-fer', 'furosemida', 'recommended', 'Base do alívio da congestão; ajustar à diurese.', 'Mainstay for relief of congestion; titrate to diuresis.', 'esc-hta-2024'),
  ('hta-ic-fer', 'espironolactona', 'recommended', 'Reduz mortalidade na IC-FER; monitorizar potássio e função renal.', 'Reduces mortality in HFrEF; monitor potassium and renal function.', 'esc-hta-2024'),
  ('hta-ic-fer', 'bisoprolol', 'recommended', 'Reduz mortalidade na IC-FER; iniciar em dose baixa.', 'Reduces mortality in HFrEF; start at low dose.', 'esc-hta-2024'),
  ('hta-ic-fer', 'metoprolol', 'recommended', 'Succinato de metoprolol reduz mortalidade na IC-FER.', 'Metoprolol succinate reduces mortality in HFrEF.', 'esc-hta-2024'),
  ('hta-drc', 'ramipril', 'recommended', 'Nefroproteção, sobretudo com albuminúria; vigiar creatinina e potássio.', 'Nephroprotection, especially with albuminuria; check creatinine and potassium.', 'esc-hta-2024'),
  ('hta-drc', 'lisinopril', 'recommended', 'Nefroproteção com albuminúria; vigiar creatinina e potássio.', 'Nephroprotection with albuminuria; check creatinine and potassium.', 'esc-hta-2024'),
  ('hta-drc', 'enalapril', 'recommended', 'Nefroproteção com albuminúria; vigiar creatinina e potássio.', 'Nephroprotection with albuminuria; check creatinine and potassium.', 'esc-hta-2024'),
  ('hta-drc', 'losartana', 'recommended', 'Alternativa ao IECA com efeito nefroprotetor.', 'Alternative to ACE inhibitor with nephroprotective effect.', 'esc-hta-2024'),
  ('hta-drc', 'valsartana', 'recommended', 'Alternativa ao IECA com efeito nefroprotetor.', 'Alternative to ACE inhibitor with nephroprotective effect.', 'esc-hta-2024'),
  ('hta-drc', 'amlodipina', 'active', 'Opção para controlo da PA; sem nefroproteção.', 'Option for blood pressure control; no nephroprotection.', 'esc-hta-2024'),
  ('hta-drc', 'nifedipina', 'active', 'Opção para controlo da PA; sem nefroproteção.', 'Option for blood pressure control; no nephroprotection.', 'esc-hta-2024'),
  ('hta-drc', 'hidroclorotiazida', 'variable', 'Menos eficaz com TFG < 30 ml/min.', 'Less effective when eGFR is below 30 ml/min.', 'esc-hta-2024'),
  ('hta-drc', 'indapamida', 'variable', 'Menos eficaz com TFG < 30 ml/min.', 'Less effective when eGFR is below 30 ml/min.', 'esc-hta-2024'),
  ('hta-drc', 'furosemida', 'active', 'Útil com TFG < 30 ml/min ou sobrecarga de volume.', 'Useful when eGFR is below 30 ml/min or with volume overload.', 'esc-hta-2024'),
  ('hta-drc', 'espironolactona', 'variable', 'Risco de hipercalemia; monitorizar potássio.', 'Risk of hyperkalaemia; monitor potassium.', 'esc-hta-2024'),
  ('hta-drc', 'bisoprolol', 'active', 'Uso com cautela; ajustar pela função renal.', 'Use with caution; adjust to renal function.', 'esc-hta-2024'),
  ('hta-drc', 'metoprolol', 'active', 'Uso com cautela; ajustar pela função renal.', 'Use with caution; adjust to renal function.', 'esc-hta-2024'),
  ('hta-gravidez', 'ramipril', 'ineffective', 'Contraindicado: fetotoxicidade e nefropatia fetal.', 'Contraindicated: fetotoxicity and fetal nephropathy.', 'dailymed-label'),
  ('hta-gravidez', 'lisinopril', 'ineffective', 'Contraindicado: fetotoxicidade e nefropatia fetal.', 'Contraindicated: fetotoxicity and fetal nephropathy.', 'dailymed-label'),
  ('hta-gravidez', 'enalapril', 'ineffective', 'Contraindicado: fetotoxicidade e nefropatia fetal.', 'Contraindicated: fetotoxicity and fetal nephropathy.', 'dailymed-label'),
  ('hta-gravidez', 'losartana', 'ineffective', 'Contraindicado: fetotoxicidade.', 'Contraindicated: fetotoxicity.', 'dailymed-label'),
  ('hta-gravidez', 'valsartana', 'ineffective', 'Contraindicado: fetotoxicidade.', 'Contraindicated: fetotoxicity.', 'dailymed-label'),
  ('hta-gravidez', 'amlodipina', 'variable', 'Dados limitados; preferir nifedipina.', 'Limited data; prefer nifedipine.', 'dailymed-label'),
  ('hta-gravidez', 'nifedipina', 'recommended', 'Opção de primeira linha na gravidez.', 'First-line option in pregnancy.', 'esc-hta-2024'),
  ('hta-gravidez', 'hidroclorotiazida', 'variable', 'Evitar; depleção de volume e dados limitados de segurança.', 'Avoid; volume depletion and limited safety data.', 'dailymed-label'),
  ('hta-gravidez', 'indapamida', 'variable', 'Evitar; dados de segurança limitados.', 'Avoid; limited safety data.', 'dailymed-label'),
  ('hta-gravidez', 'furosemida', 'variable', 'Pode usar-se em edema; não é de primeira linha na HTA.', 'May be used for oedema; not first-line for hypertension.', 'dailymed-label'),
  ('hta-gravidez', 'espironolactona', 'ineffective', 'Evitar: efeito antiandrogénico.', 'Avoid: antiandrogenic effect.', 'dailymed-label'),
  ('hta-gravidez', 'bisoprolol', 'variable', 'Preferir labetalol; experiencia limitada.', 'Prefer labetalol; limited experience.', 'dailymed-label'),
  ('hta-gravidez', 'metoprolol', 'variable', 'Preferir labetalol; uso possível se indicado.', 'Prefer labetalol; may be used if indicated.', 'dailymed-label')
)
INSERT INTO public.comparison_coverage
  (target_id, drug_id, level, note_pt, note_en, source_id, source_locator, off_label, status, reviewed_at, next_review_at, is_archived)
SELECT
  t.id, d.id, c.level, c.note_pt, c.note_en, s.id,
  CASE c.source_slug
    WHEN 'esc-hta-2024' THEN 'ESC 2024 — HTA: recomendacoes terapeuticas'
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
-- 5. Cobertura — Estatinas
-- ============================================================
WITH cells(target_slug, drug_slug, level, note_pt, note_en, source_slug) AS (
  VALUES
  ('est-secundaria', 'atorvastatina', 'recommended', 'Estatina de alta intensidade (40–80 mg).', 'High-intensity statin (40–80 mg).', 'esc-eas-2019'),
  ('est-secundaria', 'rosuvastatina', 'recommended', 'Estatina de alta intensidade (20–40 mg).', 'High-intensity statin (20–40 mg).', 'esc-eas-2019'),
  ('est-secundaria', 'simvastatina', 'active', 'Intensidade moderada; menos potente que atorvastatina ou rosuvastatina.', 'Moderate intensity; less potent than atorvastatin or rosuvastatin.', 'esc-eas-2019'),
  ('est-primaria', 'atorvastatina', 'recommended', 'Primeira escolha em risco elevado; reduz o LDL em 40–50%.', 'First choice in high risk; lowers LDL by 40–50%.', 'esc-eas-2019'),
  ('est-primaria', 'rosuvastatina', 'recommended', 'Primeira escolha em risco elevado; maior potência por mg.', 'First choice in high risk; greater potency per mg.', 'esc-eas-2019'),
  ('est-primaria', 'simvastatina', 'active', 'Opção em risco moderado; menos potente.', 'Option in moderate risk; less potent.', 'esc-eas-2019'),
  ('est-drc', 'atorvastatina', 'recommended', 'Nao requer ajuste de dose na DRC; manter na dialise.', 'No dose adjustment in CKD; continue on dialysis.', 'esc-eas-2019'),
  ('est-drc', 'rosuvastatina', 'active', 'Ajustar dose: maximo 10 mg/dia em DRC grave; evitar em dialise.', 'Adjust dose: maximum 10 mg/day in severe CKD; avoid on dialysis.', 'esc-eas-2019'),
  ('est-drc', 'simvastatina', 'active', 'Ajustar dose em DRC grave; evitar em dialise.', 'Adjust dose in severe CKD; avoid on dialysis.', 'esc-eas-2019'),
  ('est-gravidez', 'atorvastatina', 'ineffective', 'Contraindicada na gravidez e amamentacao.', 'Contraindicated in pregnancy and breastfeeding.', 'dailymed-label'),
  ('est-gravidez', 'rosuvastatina', 'ineffective', 'Contraindicada na gravidez e amamentacao.', 'Contraindicated in pregnancy and breastfeeding.', 'dailymed-label'),
  ('est-gravidez', 'simvastatina', 'ineffective', 'Contraindicada na gravidez e amamentacao.', 'Contraindicated in pregnancy and breastfeeding.', 'dailymed-label')
)
INSERT INTO public.comparison_coverage
  (target_id, drug_id, level, note_pt, note_en, source_id, source_locator, off_label, status, reviewed_at, next_review_at, is_archived)
SELECT
  t.id, d.id, c.level, c.note_pt, c.note_en, s.id,
  CASE c.source_slug
    WHEN 'esc-eas-2019' THEN 'ESC/EAS 2019 — dislipidemias'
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
-- 6. Cobertura — Anticoagulantes e antiagregantes
-- ============================================================
WITH cells(target_slug, drug_slug, level, note_pt, note_en, source_slug) AS (
  VALUES
  ('ac-fa', 'apixabano', 'recommended', 'DOAC de primeira linha; sem ajuste renal até TFG 15 ml/min.', 'First-line DOAC; no renal adjustment down to eGFR 15 ml/min.', 'esc-af-2024'),
  ('ac-fa', 'rivaroxabano', 'recommended', 'DOAC de primeira linha; uma toma diária.', 'First-line DOAC; once daily.', 'esc-af-2024'),
  ('ac-fa', 'acenocumarol', 'recommended', 'Alternativa quando o DOAC esta contraindicado; exige INR.', 'Alternative when DOAC is contraindicated; INR monitoring required.', 'esc-af-2024'),
  ('ac-fa', 'enoxaparina', 'variable', 'Apenas em situacoes pontuais; nao serve para uso cronico.', 'Only in selected situations; not suitable for long-term use.', 'esc-af-2024'),
  ('ac-fa', 'clopidogrel', 'ineffective', 'Nao substitui a anticoagulacao na FA.', 'Does not replace anticoagulation in AF.', 'esc-af-2024'),
  ('ac-fa', 'ticagrelor', 'ineffective', 'Nao substitui a anticoagulacao na FA.', 'Does not replace anticoagulation in AF.', 'esc-af-2024'),
  ('ac-tev', 'apixabano', 'recommended', 'Tratamento de primeira linha do TEV; nao usar em sindrome antifosfolipidica.', 'First-line VTE treatment; avoid in antiphospholipid syndrome.', 'chest-vte-2021'),
  ('ac-tev', 'rivaroxabano', 'recommended', 'Tratamento de primeira linha; 2 tomas por dia nas primeiras 3 semanas.', 'First-line treatment; twice daily for the first 3 weeks.', 'chest-vte-2021'),
  ('ac-tev', 'acenocumarol', 'recommended', 'Alternativa eficaz; exige INR e maior vigilancia.', 'Effective alternative; requires INR and closer monitoring.', 'chest-vte-2021'),
  ('ac-tev', 'enoxaparina', 'recommended', 'Base do tratamento inicial; continuar em doentes com cancro.', 'Mainstay of initial treatment; continue in patients with cancer.', 'chest-vte-2021'),
  ('ac-tev', 'clopidogrel', 'ineffective', 'Sem papel no tratamento do TEV.', 'No role in VTE treatment.', 'chest-vte-2021'),
  ('ac-tev', 'ticagrelor', 'ineffective', 'Sem papel no tratamento do TEV.', 'No role in VTE treatment.', 'chest-vte-2021'),
  ('ac-sc', 'apixabano', 'variable', 'Nao e anticoagulante de rotina na SCA.', 'Not a routine anticoagulant in ACS.', 'dailymed-label'),
  ('ac-sc', 'rivaroxabano', 'variable', 'Dose baixa adjuvante em doentes selecionados; risco hemorragico.', 'Low-dose adjunct in selected patients; bleeding risk.', 'dailymed-label'),
  ('ac-sc', 'acenocumarol', 'variable', 'Reservado a indicacoes associadas (FA, trombo intracardiaco).', 'Reserved for associated indications (AF, intracardiac thrombus).', 'dailymed-label'),
  ('ac-sc', 'enoxaparina', 'recommended', 'Anticoagulacao na fase aguda da SCA.', 'Anticoagulation in the acute phase of ACS.', 'dailymed-label'),
  ('ac-sc', 'clopidogrel', 'recommended', 'Antiagregante de escolha, sobretudo com alto risco hemorragico.', 'Antiplatelet of choice, especially at high bleeding risk.', 'dailymed-label'),
  ('ac-sc', 'ticagrelor', 'recommended', 'Antiagregante potente preferido na SCA.', 'Preferred potent antiplatelet in ACS.', 'dailymed-label'),
  ('ac-valvulas', 'apixabano', 'ineffective', 'Contraindicado em proteses mecanicas.', 'Contraindicated in mechanical valves.', 'dailymed-label'),
  ('ac-valvulas', 'rivaroxabano', 'ineffective', 'Contraindicado em proteses mecanicas.', 'Contraindicated in mechanical valves.', 'dailymed-label'),
  ('ac-valvulas', 'acenocumarol', 'recommended', 'Anticoagulante de escolha em proteses mecanicas; alvo de INR por valvula.', 'Anticoagulant of choice in mechanical valves; valve-specific INR target.', 'dailymed-label'),
  ('ac-valvulas', 'enoxaparina', 'variable', 'Usada como ponte enquanto se inicia o cumarinico.', 'Used as bridging while starting the coumarin.', 'dailymed-label'),
  ('ac-valvulas', 'clopidogrel', 'ineffective', 'Nao substitui a anticoagulacao em proteses mecanicas.', 'Does not replace anticoagulation in mechanical valves.', 'dailymed-label'),
  ('ac-valvulas', 'ticagrelor', 'ineffective', 'Nao substitui a anticoagulacao em proteses mecanicas.', 'Does not replace anticoagulation in mechanical valves.', 'dailymed-label'),
  ('ac-gravidez', 'apixabano', 'ineffective', 'Contraindicado na gravidez.', 'Contraindicated in pregnancy.', 'dailymed-label'),
  ('ac-gravidez', 'rivaroxabano', 'ineffective', 'Contraindicado na gravidez.', 'Contraindicated in pregnancy.', 'dailymed-label'),
  ('ac-gravidez', 'acenocumarol', 'ineffective', 'Contraindicado: teratogenicidade e risco fetal.', 'Contraindicated: teratogenicity and fetal risk.', 'dailymed-label'),
  ('ac-gravidez', 'enoxaparina', 'recommended', 'Anticoagulante de escolha na gravidez.', 'Anticoagulant of choice in pregnancy.', 'dailymed-label'),
  ('ac-gravidez', 'clopidogrel', 'variable', 'Evitar; dados limitados e risco hemorragico no parto.', 'Avoid; limited data and bleeding risk at delivery.', 'dailymed-label'),
  ('ac-gravidez', 'ticagrelor', 'variable', 'Evitar; dados limitados.', 'Avoid; limited data.', 'dailymed-label')
)
INSERT INTO public.comparison_coverage
  (target_id, drug_id, level, note_pt, note_en, source_id, source_locator, off_label, status, reviewed_at, next_review_at, is_archived)
SELECT
  t.id, d.id, c.level, c.note_pt, c.note_en, s.id,
  CASE c.source_slug
    WHEN 'esc-af-2024' THEN 'ESC 2024 — FA: prevencao de AVC'
    WHEN 'chest-vte-2021' THEN 'CHEST 2021 — terapêutica antitrombótica no TEV'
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
-- 7. Cobertura — Antidepressivos
-- ============================================================
WITH cells(target_slug, drug_slug, level, note_pt, note_en, source_slug) AS (
  VALUES
  ('ad-depressao', 'citalopram', 'recommended', 'ISRS de primeira linha; vigiar QT em doses altas.', 'First-line SSRI; monitor QT at high doses.', 'nice-ng222'),
  ('ad-depressao', 'escitalopram', 'recommended', 'ISRS de primeira linha; boa tolerabilidade.', 'First-line SSRI; good tolerability.', 'nice-ng222'),
  ('ad-depressao', 'paroxetina', 'recommended', 'ISRS eficaz; evitar na gravidez e em idosos.', 'Effective SSRI; avoid in pregnancy and older adults.', 'nice-ng222'),
  ('ad-depressao', 'fluoxetina', 'recommended', 'ISRS de primeira linha; meia-vida longa.', 'First-line SSRI; long half-life.', 'nice-ng222'),
  ('ad-depressao', 'sertralina', 'recommended', 'ISRS de primeira linha; perfil de interacoes favoravel.', 'First-line SSRI; favourable interaction profile.', 'nice-ng222'),
  ('ad-depressao', 'duloxetina', 'recommended', 'IRSN de primeira linha; util se dor cronica associada.', 'First-line SNRI; useful with comorbid chronic pain.', 'nice-ng222'),
  ('ad-depressao', 'venlafaxina', 'recommended', 'IRSN eficaz; vigiar pressao arterial.', 'Effective SNRI; monitor blood pressure.', 'nice-ng222'),
  ('ad-depressao', 'amitriptilina', 'active', 'Triciclico eficaz, mas com mais efeitos adversos que os ISRS.', 'Effective tricyclic, but with more adverse effects than SSRIs.', 'nice-ng222'),
  ('ad-ansiedade', 'citalopram', 'active', 'Opcao; preferir escitalopram ou sertralina.', 'An option; prefer escitalopram or sertraline.', 'nice-ng222'),
  ('ad-ansiedade', 'escitalopram', 'recommended', 'Primeira escolha na perturbacao de ansiedade generalizada.', 'First choice in generalised anxiety disorder.', 'nice-ng222'),
  ('ad-ansiedade', 'paroxetina', 'recommended', 'Eficaz; usar a dose minima eficaz para limitar abstinencia.', 'Effective; use the lowest effective dose to limit withdrawal.', 'nice-ng222'),
  ('ad-ansiedade', 'fluoxetina', 'active', 'Opcao; inicio de acao lento.', 'An option; slow onset.', 'nice-ng222'),
  ('ad-ansiedade', 'sertralina', 'recommended', 'Primeira escolha; util com comorbilidade cardiaca.', 'First choice; useful with cardiac comorbidity.', 'nice-ng222'),
  ('ad-ansiedade', 'duloxetina', 'recommended', 'Aprovada na perturbacao de ansiedade generalizada.', 'Approved for generalised anxiety disorder.', 'nice-ng222'),
  ('ad-ansiedade', 'venlafaxina', 'recommended', 'Eficaz na ansiedade generalizada; titular devagar.', 'Effective in generalised anxiety; titrate slowly.', 'nice-ng222'),
  ('ad-ansiedade', 'amitriptilina', 'variable', 'Limitada por sedacao e efeitos anticolinergicos.', 'Limited by sedation and anticholinergic effects.', 'nice-ng222'),
  ('ad-dor-neuropatica', 'citalopram', 'variable', 'Evidencia limitada; nao e opcao de primeira linha.', 'Limited evidence; not a first-line option.', 'dailymed-label'),
  ('ad-dor-neuropatica', 'escitalopram', 'variable', 'Evidencia limitada; nao e opcao de primeira linha.', 'Limited evidence; not a first-line option.', 'dailymed-label'),
  ('ad-dor-neuropatica', 'paroxetina', 'variable', 'Evidencia limitada.', 'Limited evidence.', 'dailymed-label'),
  ('ad-dor-neuropatica', 'fluoxetina', 'variable', 'Evidencia limitada.', 'Limited evidence.', 'dailymed-label'),
  ('ad-dor-neuropatica', 'sertralina', 'variable', 'Evidencia limitada.', 'Limited evidence.', 'dailymed-label'),
  ('ad-dor-neuropatica', 'duloxetina', 'recommended', 'Primeira linha na polineuropatia diabetica.', 'First line in diabetic polyneuropathy.', 'dailymed-label'),
  ('ad-dor-neuropatica', 'venlafaxina', 'active', 'Opcao de segunda linha.', 'Second-line option.', 'dailymed-label'),
  ('ad-dor-neuropatica', 'amitriptilina', 'recommended', 'Primeira linha; dose baixa ao deitar.', 'First line; low dose at bedtime.', 'dailymed-label'),
  ('ad-idosos', 'citalopram', 'variable', 'Cautela: QT longo e hiponatremia.', 'Caution: QT prolongation and hyponatraemia.', 'nice-ng222'),
  ('ad-idosos', 'escitalopram', 'recommended', 'Preferido em idosos; iniciar em dose baixa.', 'Preferred in older adults; start at low dose.', 'nice-ng222'),
  ('ad-idosos', 'paroxetina', 'variable', 'Evitar: efeito anticolinergico e sintomas de abstinencia.', 'Avoid: anticholinergic effects and withdrawal symptoms.', 'nice-ng222'),
  ('ad-idosos', 'fluoxetina', 'variable', 'Meia-vida longa; risco de acumulacao e interacoes.', 'Long half-life; risk of accumulation and interactions.', 'nice-ng222'),
  ('ad-idosos', 'sertralina', 'recommended', 'Perfil favoravel em idosos; poucas interacoes.', 'Favourable profile in older adults; few interactions.', 'nice-ng222'),
  ('ad-idosos', 'duloxetina', 'active', 'Opcao; monitorizar pressao arterial e quedas.', 'An option; monitor blood pressure and falls.', 'nice-ng222'),
  ('ad-idosos', 'venlafaxina', 'variable', 'Cautela: hipertensao e hiponatremia.', 'Caution: hypertension and hyponatraemia.', 'nice-ng222'),
  ('ad-idosos', 'amitriptilina', 'variable', 'Evitar se possivel: quedas, confusao e retencao urinaria.', 'Avoid if possible: falls, confusion and urinary retention.', 'nice-ng222'),
  ('ad-gravidez', 'citalopram', 'variable', 'Opcao; preferir sertralina.', 'An option; prefer sertraline.', 'dailymed-label'),
  ('ad-gravidez', 'escitalopram', 'active', 'Opcao; dados crescentes de seguranca.', 'An option; growing safety data.', 'dailymed-label'),
  ('ad-gravidez', 'paroxetina', 'ineffective', 'Evitar: risco de malformacoes cardiacas.', 'Avoid: risk of cardiac malformations.', 'dailymed-label'),
  ('ad-gravidez', 'fluoxetina', 'variable', 'Dados contraditorios; preferir sertralina.', 'Conflicting data; prefer sertraline.', 'dailymed-label'),
  ('ad-gravidez', 'sertralina', 'recommended', 'ISRS preferido na gravidez e amamentacao.', 'Preferred SSRI in pregnancy and breastfeeding.', 'dailymed-label'),
  ('ad-gravidez', 'duloxetina', 'variable', 'Dados limitados; preferir sertralina.', 'Limited data; prefer sertraline.', 'dailymed-label'),
  ('ad-gravidez', 'venlafaxina', 'variable', 'Evitar no 3.o trimestre se possivel.', 'Avoid in the 3rd trimester if possible.', 'dailymed-label'),
  ('ad-gravidez', 'amitriptilina', 'variable', 'Dados limitados; evitar se possivel.', 'Limited data; avoid if possible.', 'dailymed-label')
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
-- 8. Histórico inicial (auditoria)
-- ============================================================
INSERT INTO public.comparison_coverage_history (coverage_id, action, after, reason)
SELECT cc.id, 'published', to_jsonb(cc), 'seed 317'
FROM public.comparison_coverage cc
WHERE cc.status = 'published' AND cc.is_archived = false
  AND cc.note_pt IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM public.comparison_coverage_history h WHERE h.coverage_id = cc.id
  );
