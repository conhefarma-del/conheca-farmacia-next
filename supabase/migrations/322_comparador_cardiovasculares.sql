-- 322: Comparador — nova classe "Cardiovasculares" (ATC C)
-- Grupo kind 'class' + 10 alvos + cobertura dos 47 fármacos ativos da classe.
-- Fontes: apenas já estabelecidas — esc-hta-2024, esc-eas-2019 e dailymed-label.

-- ============================================================
-- 1. Grupo por classe terapêutica
-- ============================================================
INSERT INTO public.comparison_groups (slug, name_pt, name_en, kind, scope_class, sort_order, status)
VALUES
  ('cardiovasculares', 'Cardiovasculares', 'Cardiovascular drugs', 'class', 'Cardiovasculares', 115, 'published')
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
  ('cardiovasculares', 'cv-hta', 'Hipertensão arterial', 'Arterial hypertension', 'Tratamento inicial e manutenção', 'Initial and maintenance therapy', 10, false),
  ('cardiovasculares', 'cv-ic', 'Insuficiência cardíaca com FE reduzida', 'Heart failure with reduced EF', 'FEVE ≤ 40%', 'LVEF ≤ 40%', 20, false),
  ('cardiovasculares', 'cv-angina', 'Angina estável', 'Stable angina', 'Doença coronária crónica', 'Chronic coronary disease', 30, false),
  ('cardiovasculares', 'cv-sca', 'Síndrome coronária aguda', 'Acute coronary syndrome', 'Fase aguda e pós-enfarte', 'Acute phase and post-infarction', 40, false),
  ('cardiovasculares', 'cv-arritmia', 'Arritmias cardíacas', 'Cardiac arrhythmias', 'FA, taquicardias supraventriculares e ventriculares', 'AF, supraventricular and ventricular tachycardias', 50, false),
  ('cardiovasculares', 'cv-dislip', 'Dislipidemia e prevenção cardiovascular', 'Dyslipidaemia and cardiovascular prevention', 'Elevação do LDL e risco cardiovascular', 'LDL elevation and cardiovascular risk', 60, false),
  ('cardiovasculares', 'cv-hipotensao', 'Hipotensão e choque', 'Hypotension and shock', 'Choque, hipotensão perioperatória e ortostática', 'Shock, perioperative and orthostatic hypotension', 70, false),
  ('cardiovasculares', 'cv-hbp', 'Sintomas urinários por HBP', 'Lower urinary tract symptoms from BPH', 'Hiperplasia benigna da próstata', 'Benign prostatic hyperplasia', 80, false),
  ('cardiovasculares', 'cv-glaucoma', 'Glaucoma e mal de altitude', 'Glaucoma and altitude sickness', '', '', 90, false),
  ('cardiovasculares', 'cv-gravidez', 'Gravidez e amamentação', 'Pregnancy and breastfeeding', '', '', 100, true)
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
-- 3. Cobertura — Cardiovasculares
-- ============================================================
WITH cells(target_slug, drug_slug, level, note_pt, note_en, source_slug) AS (
  VALUES
  -- Hipertensão arterial
  ('cv-hta', 'hidroclorotiazida', 'recommended', 'Tiazídico de primeira linha em monoterapia ou associação.', 'First-line thiazide as monotherapy or combination.', 'esc-hta-2024'),
  ('cv-hta', 'indapamida', 'recommended', 'Tiazídico de primeira linha, bem tolerado.', 'First-line thiazide-like diuretic, well tolerated.', 'esc-hta-2024'),
  ('cv-hta', 'furosemida', 'variable', 'Diurético de ansa; pouco útil na HTA sem sobrecarga de volume.', 'Loop diuretic; limited role in hypertension without volume overload.', 'esc-hta-2024'),
  ('cv-hta', 'bumetanida', 'variable', 'Diurético de ansa; pouco útil na HTA sem sobrecarga de volume.', 'Loop diuretic; limited role in hypertension without volume overload.', 'dailymed-label'),
  ('cv-hta', 'espironolactona', 'active', 'Quarto fármaco na HTA resistente; útil se hiperaldosteronismo.', 'Fourth-line drug in resistant hypertension; useful in hyperaldosteronism.', 'esc-hta-2024'),
  ('cv-hta', 'metoprolol', 'active', 'Betabloqueador útil, sobretudo com cardiopatia isquémica.', 'Useful beta-blocker, especially with ischaemic heart disease.', 'esc-hta-2024'),
  ('cv-hta', 'atenolol', 'active', 'Betabloqueador útil, sobretudo com cardiopatia isquémica.', 'Useful beta-blocker, especially with ischaemic heart disease.', 'esc-hta-2024'),
  ('cv-hta', 'bisoprolol', 'active', 'Betabloqueador útil, sobretudo com cardiopatia isquémica.', 'Useful beta-blocker, especially with ischaemic heart disease.', 'esc-hta-2024'),
  ('cv-hta', 'carvedilol', 'active', 'Betabloqueador útil, sobretudo com cardiopatia isquémica.', 'Useful beta-blocker, especially with ischaemic heart disease.', 'dailymed-label'),
  ('cv-hta', 'propranolol', 'active', 'Betabloqueador útil, sobretudo com cardiopatia isquémica.', 'Useful beta-blocker, especially with ischaemic heart disease.', 'esc-hta-2024'),
  ('cv-hta', 'amlodipina', 'recommended', 'BCC di-hidropiridínico de primeira linha.', 'First-line dihydropyridine calcium channel blocker.', 'esc-hta-2024'),
  ('cv-hta', 'nifedipina', 'recommended', 'BCC de primeira linha; usar formulação de libertação prolongada.', 'First-line calcium channel blocker; use extended-release form.', 'esc-hta-2024'),
  ('cv-hta', 'verapamilo', 'active', 'BCC não di-hidropiridínico; opção em angina ou FA; evitar na IC.', 'Non-dihydropyridine calcium channel blocker; option in angina or AF; avoid in HF.', 'dailymed-label'),
  ('cv-hta', 'diltiazem', 'active', 'BCC não di-hidropiridínico; opção em angina ou FA; evitar na IC.', 'Non-dihydropyridine calcium channel blocker; option in angina or AF; avoid in HF.', 'dailymed-label'),
  ('cv-hta', 'captopril', 'recommended', 'IECA de primeira linha; curta duração exige várias tomas.', 'First-line ACE inhibitor; short duration requires several doses.', 'esc-hta-2024'),
  ('cv-hta', 'enalapril', 'recommended', 'IECA de primeira linha, duas tomas diárias.', 'First-line ACE inhibitor, twice daily.', 'esc-hta-2024'),
  ('cv-hta', 'lisinopril', 'recommended', 'IECA de primeira linha, uma toma diária.', 'First-line ACE inhibitor, once daily.', 'esc-hta-2024'),
  ('cv-hta', 'ramipril', 'recommended', 'IECA de primeira linha; reduz eventos cardiovasculares.', 'First-line ACE inhibitor; reduces cardiovascular events.', 'esc-hta-2024'),
  ('cv-hta', 'losartana', 'recommended', 'ARA II de primeira linha; alternativa se tosse com IECA.', 'First-line ARB; alternative if cough on ACE inhibitor.', 'esc-hta-2024'),
  ('cv-hta', 'valsartana', 'recommended', 'ARA II de primeira linha; uma toma diária.', 'First-line ARB; once daily.', 'esc-hta-2024'),
  ('cv-hta', 'metildopa', 'active', 'Alfa-2 agonista central; opção na gravidez.', 'Central alpha-2 agonist; an option in pregnancy.', 'dailymed-label'),
  ('cv-hta', 'clonidina', 'active', 'Alfa-2 agonista central; opção em HTA resistente.', 'Central alpha-2 agonist; an option in resistant hypertension.', 'dailymed-label'),
  ('cv-hta', 'doxazosina', 'active', 'Alfa-bloqueador; opção em HTA com HBP.', 'Alpha-blocker; an option in hypertension with BPH.', 'dailymed-label'),
  ('cv-hta', 'hidralazina', 'active', 'Vasodilatador; usar com betabloqueador e diurético.', 'Vasodilator; use with a beta-blocker and diuretic.', 'dailymed-label'),
  ('cv-hta', 'nitroprussiato', 'variable', 'Vasodilatador intravenoso para emergência hipertensiva.', 'Intravenous vasodilator for hypertensive emergency.', 'dailymed-label'),
  ('cv-hta', 'nitroglicerina', 'variable', 'Vasodilatador; usado em emergência hipertensiva com edema agudo do pulmão.', 'Vasodilator; used in hypertensive emergency with acute pulmonary oedema.', 'dailymed-label'),
  ('cv-hta', 'acetazolamida', 'ineffective', 'Sem papel no tratamento da HTA.', 'No role in hypertension treatment.', 'dailymed-label'),
  -- Insuficiência cardíaca com FE reduzida
  ('cv-ic', 'ramipril', 'recommended', 'Reduz mortalidade e hospitalizações na IC-FER.', 'Reduces mortality and hospitalisations in HFrEF.', 'esc-hta-2024'),
  ('cv-ic', 'lisinopril', 'recommended', 'Reduz mortalidade e hospitalizações na IC-FER.', 'Reduces mortality and hospitalisations in HFrEF.', 'esc-hta-2024'),
  ('cv-ic', 'enalapril', 'recommended', 'Reduz mortalidade e hospitalizações na IC-FER.', 'Reduces mortality and hospitalisations in HFrEF.', 'esc-hta-2024'),
  ('cv-ic', 'captopril', 'active', 'IECA eficaz, mas exige várias tomas diárias.', 'Effective ACE inhibitor, but requires several daily doses.', 'dailymed-label'),
  ('cv-ic', 'losartana', 'recommended', 'Alternativa ao IECA quando não tolerado.', 'Alternative to ACE inhibitor when not tolerated.', 'esc-hta-2024'),
  ('cv-ic', 'valsartana', 'recommended', 'Alternativa ao IECA quando não tolerado.', 'Alternative to ACE inhibitor when not tolerated.', 'esc-hta-2024'),
  ('cv-ic', 'bisoprolol', 'recommended', 'Reduz mortalidade na IC-FER; iniciar em dose baixa.', 'Reduces mortality in HFrEF; start at low dose.', 'esc-hta-2024'),
  ('cv-ic', 'metoprolol', 'recommended', 'Succinato de metoprolol reduz mortalidade na IC-FER.', 'Metoprolol succinate reduces mortality in HFrEF.', 'esc-hta-2024'),
  ('cv-ic', 'carvedilol', 'recommended', 'Reduz mortalidade na IC-FER; três tomas diárias.', 'Reduces mortality in HFrEF; three daily doses.', 'dailymed-label'),
  ('cv-ic', 'propranolol', 'variable', 'Sem evidência de benefício na IC-FER.', 'No evidence of benefit in HFrEF.', 'dailymed-label'),
  ('cv-ic', 'atenolol', 'variable', 'Sem evidência de benefício na IC-FER.', 'No evidence of benefit in HFrEF.', 'dailymed-label'),
  ('cv-ic', 'espironolactona', 'recommended', 'Reduz mortalidade na IC-FER; monitorizar potássio e função renal.', 'Reduces mortality in HFrEF; monitor potassium and renal function.', 'esc-hta-2024'),
  ('cv-ic', 'furosemida', 'recommended', 'Base do alívio da congestão; ajustar à diurese.', 'Mainstay for relief of congestion; titrate to diuresis.', 'esc-hta-2024'),
  ('cv-ic', 'bumetanida', 'active', 'Diurético de ansa oral potente; ajustar à diurese.', 'Potent oral loop diuretic; titrate to diuresis.', 'dailymed-label'),
  ('cv-ic', 'hidroclorotiazida', 'variable', 'Não é diurético de escolha na IC; usar diurético de ansa se congestão.', 'Not the diuretic of choice in heart failure; use a loop diuretic if congested.', 'esc-hta-2024'),
  ('cv-ic', 'indapamida', 'variable', 'Não é diurético de escolha na IC; usar diurético de ansa se congestão.', 'Not the diuretic of choice in heart failure; use a loop diuretic if congested.', 'esc-hta-2024'),
  ('cv-ic', 'amlodipina', 'variable', 'Sem benefício de mortalidade; opção para controlo da PA.', 'No mortality benefit; an option for blood pressure control.', 'esc-hta-2024'),
  ('cv-ic', 'nifedipina', 'variable', 'Sem benefício de mortalidade; opção para controlo da PA.', 'No mortality benefit; an option for blood pressure control.', 'esc-hta-2024'),
  ('cv-ic', 'diltiazem', 'ineffective', 'Evitar na IC-FER; efeito inotrópico negativo.', 'Avoid in HFrEF; negative inotropic effect.', 'dailymed-label'),
  ('cv-ic', 'verapamilo', 'ineffective', 'Evitar na IC-FER; efeito inotrópico negativo.', 'Avoid in HFrEF; negative inotropic effect.', 'dailymed-label'),
  ('cv-ic', 'digoxina', 'active', 'Reduz hospitalizações; sem benefício de mortalidade.', 'Reduces hospitalisations; no mortality benefit.', 'dailymed-label'),
  ('cv-ic', 'amiodarona', 'active', 'Opção para arritmias na IC; vigiar tiroide e pulmão.', 'Option for arrhythmias in HF; monitor thyroid and lungs.', 'dailymed-label'),
  ('cv-ic', 'ivabradina', 'recommended', 'Reduz hospitalizações na IC-FER com ritmo sinusal e FC elevada.', 'Reduces hospitalisations in HFrEF with sinus rhythm and high HR.', 'dailymed-label'),
  ('cv-ic', 'nitroglicerina', 'active', 'Vasodilatador útil na IC aguda com tensão elevada.', 'Useful vasodilator in acute HF with high blood pressure.', 'dailymed-label'),
  ('cv-ic', 'hidralazina', 'active', 'Opção com nitrato em doentes que não toleram IECA/ARA.', 'Option with a nitrate in patients who cannot tolerate ACE inhibitor/ARB.', 'dailymed-label'),
  ('cv-ic', 'isossorbida', 'active', 'Opção com hidralazina em doentes que não toleram IECA/ARA.', 'Option with hydralazine in patients who cannot tolerate ACE inhibitor/ARB.', 'dailymed-label'),
  -- Angina estável
  ('cv-angina', 'propranolol', 'active', 'Betabloqueador de primeira linha na angina estável.', 'First-line beta-blocker in stable angina.', 'dailymed-label'),
  ('cv-angina', 'metoprolol', 'active', 'Betabloqueador de primeira linha na angina estável.', 'First-line beta-blocker in stable angina.', 'dailymed-label'),
  ('cv-angina', 'atenolol', 'active', 'Betabloqueador de primeira linha na angina estável.', 'First-line beta-blocker in stable angina.', 'dailymed-label'),
  ('cv-angina', 'bisoprolol', 'active', 'Betabloqueador de primeira linha na angina estável.', 'First-line beta-blocker in stable angina.', 'dailymed-label'),
  ('cv-angina', 'carvedilol', 'active', 'Betabloqueador de primeira linha na angina estável.', 'First-line beta-blocker in stable angina.', 'dailymed-label'),
  ('cv-angina', 'amlodipina', 'active', 'BCC útil na angina; reduz sintomas.', 'Useful calcium channel blocker in angina; reduces symptoms.', 'dailymed-label'),
  ('cv-angina', 'nifedipina', 'active', 'BCC útil na angina; reduz sintomas.', 'Useful calcium channel blocker in angina; reduces symptoms.', 'dailymed-label'),
  ('cv-angina', 'verapamilo', 'active', 'BCC útil na angina; alternativa ao betabloqueador.', 'Useful calcium channel blocker in angina; alternative to beta-blocker.', 'dailymed-label'),
  ('cv-angina', 'diltiazem', 'active', 'BCC útil na angina; alternativa ao betabloqueador.', 'Useful calcium channel blocker in angina; alternative to beta-blocker.', 'dailymed-label'),
  ('cv-angina', 'nitroglicerina', 'recommended', 'Vasodilatador de alívio rápido na crise de angina.', 'Fast-acting vasodilator for angina attacks.', 'dailymed-label'),
  ('cv-angina', 'isossorbida', 'active', 'Nitrato de longa duração; usar períodos sem nitrato.', 'Long-acting nitrate; use nitrate-free intervals.', 'dailymed-label'),
  ('cv-angina', 'ivabradina', 'active', 'Opção em angina com ritmo sinusal e FC elevada.', 'Option in angina with sinus rhythm and high HR.', 'dailymed-label'),
  ('cv-angina', 'ramipril', 'active', 'Reduz eventos em doença coronária estável.', 'Reduces events in stable coronary disease.', 'dailymed-label'),
  ('cv-angina', 'lisinopril', 'active', 'Reduz eventos em doença coronária estável.', 'Reduces events in stable coronary disease.', 'dailymed-label'),
  ('cv-angina', 'enalapril', 'active', 'Reduz eventos em doença coronária estável.', 'Reduces events in stable coronary disease.', 'dailymed-label'),
  ('cv-angina', 'captopril', 'active', 'Reduz eventos em doença coronária estável.', 'Reduces events in stable coronary disease.', 'dailymed-label'),
  ('cv-angina', 'losartana', 'active', 'Opção em doentes com cardiopatia isquémica.', 'An option in patients with ischaemic heart disease.', 'dailymed-label'),
  ('cv-angina', 'valsartana', 'active', 'Opção em doentes com cardiopatia isquémica.', 'An option in patients with ischaemic heart disease.', 'dailymed-label'),
  ('cv-angina', 'simvastatina', 'recommended', 'Estatina de base na prevenção secundária.', 'Baseline statin in secondary prevention.', 'esc-eas-2019'),
  ('cv-angina', 'atorvastatina', 'recommended', 'Estatina de alta intensidade (40–80 mg).', 'High-intensity statin (40–80 mg).', 'esc-eas-2019'),
  ('cv-angina', 'rosuvastatina', 'recommended', 'Estatina de alta intensidade (20–40 mg).', 'High-intensity statin (20–40 mg).', 'esc-eas-2019'),
  -- Síndrome coronária aguda
  ('cv-sca', 'propranolol', 'active', 'Betabloqueador na fase aguda, se estável.', 'Beta-blocker in the acute phase, if stable.', 'dailymed-label'),
  ('cv-sca', 'metoprolol', 'active', 'Betabloqueador na fase aguda, se estável.', 'Beta-blocker in the acute phase, if stable.', 'dailymed-label'),
  ('cv-sca', 'atenolol', 'active', 'Betabloqueador na fase aguda, se estável.', 'Beta-blocker in the acute phase, if stable.', 'dailymed-label'),
  ('cv-sca', 'bisoprolol', 'active', 'Betabloqueador na fase aguda, se estável.', 'Beta-blocker in the acute phase, if stable.', 'dailymed-label'),
  ('cv-sca', 'carvedilol', 'active', 'Betabloqueador na fase aguda, se estável.', 'Beta-blocker in the acute phase, if stable.', 'dailymed-label'),
  ('cv-sca', 'amlodipina', 'variable', 'Sem reduzir eventos agudos; usar se angina ou HTA.', 'Does not reduce acute events; use for angina or hypertension.', 'dailymed-label'),
  ('cv-sca', 'nifedipina', 'variable', 'Sem reduzir eventos agudos; usar se angina ou HTA.', 'Does not reduce acute events; use for angina or hypertension.', 'dailymed-label'),
  ('cv-sca', 'verapamilo', 'variable', 'Evitar na SCA; usar apenas em casos selecionados.', 'Avoid in ACS; use only in selected cases.', 'dailymed-label'),
  ('cv-sca', 'diltiazem', 'variable', 'Evitar na SCA; usar apenas em casos selecionados.', 'Avoid in ACS; use only in selected cases.', 'dailymed-label'),
  ('cv-sca', 'nitroglicerina', 'recommended', 'Vasodilatador intravenoso para angina na SCA.', 'Intravenous vasodilator for angina in ACS.', 'dailymed-label'),
  ('cv-sca', 'isossorbida', 'active', 'Nitrato oral após estabilização.', 'Oral nitrate after stabilisation.', 'dailymed-label'),
  ('cv-sca', 'dobutamina', 'active', 'Suporte inotrópico no choque cardiogénico.', 'Inotropic support in cardiogenic shock.', 'dailymed-label'),
  ('cv-sca', 'noradrenalina', 'active', 'Vasopressor no choque cardiogénico.', 'Vasopressor in cardiogenic shock.', 'dailymed-label'),
  ('cv-sca', 'dopamina', 'active', 'Vasopressor no choque cardiogénico.', 'Vasopressor in cardiogenic shock.', 'dailymed-label'),
  ('cv-sca', 'adrenalina', 'active', 'Reservada a paragem cardíaca ou choque refratário.', 'Reserved for cardiac arrest or refractory shock.', 'dailymed-label'),
  ('cv-sca', 'simvastatina', 'active', 'Estatina na SCA; preferir alta intensidade.', 'Statin in ACS; prefer high intensity.', 'esc-eas-2019'),
  ('cv-sca', 'atorvastatina', 'recommended', 'Estatina de alta intensidade na SCA.', 'High-intensity statin in ACS.', 'esc-eas-2019'),
  ('cv-sca', 'rosuvastatina', 'recommended', 'Estatina de alta intensidade na SCA.', 'High-intensity statin in ACS.', 'esc-eas-2019'),
  ('cv-sca', 'ramipril', 'active', 'IECA após SCA, sobretudo com disfunção ventricular.', 'ACE inhibitor after ACS, especially with ventricular dysfunction.', 'dailymed-label'),
  ('cv-sca', 'lisinopril', 'active', 'IECA após SCA, sobretudo com disfunção ventricular.', 'ACE inhibitor after ACS, especially with ventricular dysfunction.', 'dailymed-label'),
  ('cv-sca', 'enalapril', 'active', 'IECA após SCA, sobretudo com disfunção ventricular.', 'ACE inhibitor after ACS, especially with ventricular dysfunction.', 'dailymed-label'),
  ('cv-sca', 'losartana', 'active', 'Alternativa ao IECA após SCA.', 'Alternative to ACE inhibitor after ACS.', 'dailymed-label'),
  ('cv-sca', 'valsartana', 'active', 'Alternativa ao IECA após SCA.', 'Alternative to ACE inhibitor after ACS.', 'dailymed-label'),
  ('cv-sca', 'espironolactona', 'active', 'Benefício após EAM com disfunção ventricular e IC.', 'Benefit after MI with ventricular dysfunction and HF.', 'dailymed-label'),
  ('cv-sca', 'furosemida', 'active', 'Diurético na congestão da SCA.', 'Diuretic for congestion in ACS.', 'dailymed-label'),
  -- Arritmias cardíacas
  ('cv-arritmia', 'amiodarona', 'recommended', 'Antiarritmico de escolha em TV e em FA com IC.', 'Antiarrhythmic of choice in VT and AF with HF.', 'dailymed-label'),
  ('cv-arritmia', 'propafenona', 'active', 'Eficaz em FA e TSV em doentes sem cardiopatia estrutural.', 'Effective in AF and SVT in patients without structural heart disease.', 'dailymed-label'),
  ('cv-arritmia', 'flecainida', 'active', 'Eficaz em FA e TSV sem cardiopatia estrutural; evitar se cardiopatia isquémica.', 'Effective in AF and SVT without structural heart disease; avoid in ischaemic heart disease.', 'dailymed-label'),
  ('cv-arritmia', 'sotalol', 'active', 'Betabloqueador com ação antiarritmica; vigiar QT.', 'Beta-blocker with antiarrhythmic action; monitor QT.', 'dailymed-label'),
  ('cv-arritmia', 'digoxina', 'active', 'Controlo da frequência na FA; menos eficaz em esforço.', 'Rate control in AF; less effective on exertion.', 'dailymed-label'),
  ('cv-arritmia', 'verapamilo', 'active', 'Controlo da frequência na FA; evitar na IC-FER.', 'Rate control in AF; avoid in HFrEF.', 'dailymed-label'),
  ('cv-arritmia', 'diltiazem', 'active', 'Controlo da frequência na FA; evitar na IC-FER.', 'Rate control in AF; avoid in HFrEF.', 'dailymed-label'),
  ('cv-arritmia', 'metoprolol', 'active', 'Controlo da frequência na FA.', 'Rate control in AF.', 'dailymed-label'),
  ('cv-arritmia', 'bisoprolol', 'active', 'Controlo da frequência na FA.', 'Rate control in AF.', 'dailymed-label'),
  ('cv-arritmia', 'propranolol', 'active', 'Controlo da frequência na FA.', 'Rate control in AF.', 'dailymed-label'),
  ('cv-arritmia', 'atenolol', 'active', 'Controlo da frequência na FA.', 'Rate control in AF.', 'dailymed-label'),
  ('cv-arritmia', 'carvedilol', 'active', 'Controlo da frequência na FA.', 'Rate control in AF.', 'dailymed-label'),
  ('cv-arritmia', 'ivabradina', 'variable', 'Sem papel na FA; usar apenas em ritmo sinusal.', 'No role in AF; use only in sinus rhythm.', 'dailymed-label'),
  -- Dislipidemia e prevenção cardiovascular
  ('cv-dislip', 'atorvastatina', 'recommended', 'Estatina de alta intensidade (40–80 mg).', 'High-intensity statin (40–80 mg).', 'esc-eas-2019'),
  ('cv-dislip', 'rosuvastatina', 'recommended', 'Estatina de alta intensidade (20–40 mg).', 'High-intensity statin (20–40 mg).', 'esc-eas-2019'),
  ('cv-dislip', 'simvastatina', 'active', 'Intensidade moderada; menos potente que atorvastatina ou rosuvastatina.', 'Moderate intensity; less potent than atorvastatin or rosuvastatin.', 'esc-eas-2019'),
  -- Hipotensão e choque
  ('cv-hipotensao', 'noradrenalina', 'recommended', 'Vasopressor de primeira escolha no choque séptico e distributivo.', 'First-choice vasopressor in septic and distributive shock.', 'dailymed-label'),
  ('cv-hipotensao', 'adrenalina', 'recommended', 'Escolha na anafilaxia e na paragem cardíaca; vasopressor no choque.', 'Choice in anaphylaxis and cardiac arrest; vasopressor in shock.', 'dailymed-label'),
  ('cv-hipotensao', 'dopamina', 'active', 'Vasopressor; menos titulável que noradrenalina.', 'Vasopressor; less titratable than norepinephrine.', 'dailymed-label'),
  ('cv-hipotensao', 'dobutamina', 'active', 'Inotrópico no choque cardiogénico com baixo débito.', 'Inotrope in cardiogenic shock with low output.', 'dailymed-label'),
  ('cv-hipotensao', 'efedrina', 'active', 'Vasopressor de curta duração; sobretudo em anestesia.', 'Short-acting vasopressor; mainly in anaesthesia.', 'dailymed-label'),
  ('cv-hipotensao', 'etilefrina', 'active', 'Vasopressor de curta duração; hipotensão por anestesia.', 'Short-acting vasopressor; anaesthesia-induced hypotension.', 'dailymed-label'),
  ('cv-hipotensao', 'midodrina', 'active', 'Vasopressor oral para hipotensão ortostática.', 'Oral vasopressor for orthostatic hypotension.', 'dailymed-label'),
  -- Sintomas urinários por HBP
  ('cv-hbp', 'tansulosina', 'recommended', 'Alfa-bloqueador de primeira linha na HBP.', 'First-line alpha-blocker in BPH.', 'dailymed-label'),
  ('cv-hbp', 'finasterida', 'active', 'Reduz o volume prostático na HBP a longo prazo.', 'Reduces prostate volume in BPH in the long term.', 'dailymed-label'),
  ('cv-hbp', 'dutasterida', 'active', 'Reduz o volume prostático na HBP a longo prazo.', 'Reduces prostate volume in BPH in the long term.', 'dailymed-label'),
  ('cv-hbp', 'doxazosina', 'active', 'Alfa-bloqueador; opção em HBP com HTA.', 'Alpha-blocker; an option in BPH with hypertension.', 'dailymed-label'),
  -- Glaucoma e mal de altitude
  ('cv-glaucoma', 'acetazolamida', 'active', 'Inibidor da anidrase carbónica; glaucoma agudo e mal de altitude.', 'Carbonic anhydrase inhibitor; acute glaucoma and altitude sickness.', 'dailymed-label'),
  -- Gravidez e amamentação
  ('cv-gravidez', 'metildopa', 'recommended', 'Antihipertensivo de escolha na gravidez.', 'Antihypertensive of choice in pregnancy.', 'dailymed-label'),
  ('cv-gravidez', 'nifedipina', 'recommended', 'Opção de primeira linha na gravidez.', 'First-line option in pregnancy.', 'esc-hta-2024'),
  ('cv-gravidez', 'amlodipina', 'variable', 'Dados limitados; preferir nifedipina.', 'Limited data; prefer nifedipine.', 'dailymed-label'),
  ('cv-gravidez', 'hidroclorotiazida', 'variable', 'Evitar; depleção de volume e dados limitados de segurança.', 'Avoid; volume depletion and limited safety data.', 'dailymed-label'),
  ('cv-gravidez', 'indapamida', 'variable', 'Evitar; dados de segurança limitados.', 'Avoid; limited safety data.', 'dailymed-label'),
  ('cv-gravidez', 'furosemida', 'variable', 'Pode usar-se em edema; não é de primeira linha na HTA.', 'May be used for oedema; not first-line for hypertension.', 'dailymed-label'),
  ('cv-gravidez', 'bumetanida', 'variable', 'Pouco usada; preferir furosemida.', 'Rarely used; prefer furosemide.', 'dailymed-label'),
  ('cv-gravidez', 'espironolactona', 'ineffective', 'Evitar: efeito antiandrogénico.', 'Avoid: antiandrogenic effect.', 'dailymed-label'),
  ('cv-gravidez', 'bisoprolol', 'variable', 'Preferir labetalol; experiência limitada.', 'Prefer labetalol; limited experience.', 'dailymed-label'),
  ('cv-gravidez', 'metoprolol', 'variable', 'Preferir labetalol; uso possível se indicado.', 'Prefer labetalol; may be used if indicated.', 'dailymed-label'),
  ('cv-gravidez', 'propranolol', 'variable', 'Preferir labetalol; uso possível se indicado.', 'Prefer labetalol; may be used if indicated.', 'dailymed-label'),
  ('cv-gravidez', 'atenolol', 'ineffective', 'Evitar: atraso de crescimento fetal.', 'Avoid: fetal growth restriction.', 'dailymed-label'),
  ('cv-gravidez', 'carvedilol', 'variable', 'Dados limitados; preferir labetalol.', 'Limited data; prefer labetalol.', 'dailymed-label'),
  ('cv-gravidez', 'captopril', 'ineffective', 'Contraindicado: fetotoxicidade e nefropatia fetal.', 'Contraindicated: fetotoxicity and fetal nephropathy.', 'dailymed-label'),
  ('cv-gravidez', 'enalapril', 'ineffective', 'Contraindicado: fetotoxicidade e nefropatia fetal.', 'Contraindicated: fetotoxicity and fetal nephropathy.', 'dailymed-label'),
  ('cv-gravidez', 'lisinopril', 'ineffective', 'Contraindicado: fetotoxicidade e nefropatia fetal.', 'Contraindicated: fetotoxicity and fetal nephropathy.', 'dailymed-label'),
  ('cv-gravidez', 'ramipril', 'ineffective', 'Contraindicado: fetotoxicidade e nefropatia fetal.', 'Contraindicated: fetotoxicity and fetal nephropathy.', 'dailymed-label'),
  ('cv-gravidez', 'losartana', 'ineffective', 'Contraindicado: fetotoxicidade.', 'Contraindicated: fetotoxicity.', 'dailymed-label'),
  ('cv-gravidez', 'valsartana', 'ineffective', 'Contraindicado: fetotoxicidade.', 'Contraindicated: fetotoxicity.', 'dailymed-label'),
  ('cv-gravidez', 'atorvastatina', 'ineffective', 'Contraindicada na gravidez e amamentação.', 'Contraindicated in pregnancy and breastfeeding.', 'dailymed-label'),
  ('cv-gravidez', 'rosuvastatina', 'ineffective', 'Contraindicada na gravidez e amamentação.', 'Contraindicated in pregnancy and breastfeeding.', 'dailymed-label'),
  ('cv-gravidez', 'simvastatina', 'ineffective', 'Contraindicada na gravidez e amamentação.', 'Contraindicated in pregnancy and breastfeeding.', 'dailymed-label'),
  ('cv-gravidez', 'digoxina', 'active', 'Pode usar-se na gravidez para controlo de frequência.', 'May be used in pregnancy for rate control.', 'dailymed-label'),
  ('cv-gravidez', 'diltiazem', 'variable', 'Dados limitados; evitar se possível.', 'Limited data; avoid if possible.', 'dailymed-label'),
  ('cv-gravidez', 'verapamilo', 'active', 'Opção para arritmias ou HTA na gravidez.', 'An option for arrhythmias or hypertension in pregnancy.', 'dailymed-label'),
  ('cv-gravidez', 'amiodarona', 'ineffective', 'Evitar: disfunção tiroideia e atraso de crescimento fetal.', 'Avoid: thyroid dysfunction and fetal growth restriction.', 'dailymed-label'),
  ('cv-gravidez', 'propafenona', 'variable', 'Dados limitados.', 'Limited data.', 'dailymed-label'),
  ('cv-gravidez', 'flecainida', 'active', 'Opção em arritmias fetais e maternas.', 'An option in fetal and maternal arrhythmias.', 'dailymed-label'),
  ('cv-gravidez', 'sotalol', 'variable', 'Dados limitados; pode usar em arritmias.', 'Limited data; may be used for arrhythmias.', 'dailymed-label'),
  ('cv-gravidez', 'ivabradina', 'ineffective', 'Dados limitados; evitar.', 'Limited data; avoid.', 'dailymed-label'),
  ('cv-gravidez', 'hidralazina', 'active', 'Opção na HTA e IC da gravidez.', 'An option in hypertension and HF in pregnancy.', 'dailymed-label'),
  ('cv-gravidez', 'clonidina', 'variable', 'Dados limitados; opção em casos selecionados.', 'Limited data; option in selected cases.', 'dailymed-label'),
  ('cv-gravidez', 'nitroprussiato', 'variable', 'Apenas emergência; risco de toxicidade fetal.', 'Emergency use only; risk of fetal toxicity.', 'dailymed-label'),
  ('cv-gravidez', 'nitroglicerina', 'variable', 'Pode usar-se em indicações selecionadas.', 'May be used in selected indications.', 'dailymed-label'),
  ('cv-gravidez', 'acetazolamida', 'variable', 'Dados limitados; evitar no 1.º trimestre.', 'Limited data; avoid in the 1st trimester.', 'dailymed-label'),
  ('cv-gravidez', 'tansulosina', 'ineffective', 'Não indicada na gravidez.', 'Not indicated in pregnancy.', 'dailymed-label'),
  ('cv-gravidez', 'dutasterida', 'ineffective', 'Contraindicada.', 'Contraindicated.', 'dailymed-label'),
  ('cv-gravidez', 'finasterida', 'ineffective', 'Contraindicada.', 'Contraindicated.', 'dailymed-label'),
  ('cv-gravidez', 'doxazosina', 'variable', 'Dados limitados.', 'Limited data.', 'dailymed-label'),
  ('cv-gravidez', 'midodrina', 'ineffective', 'Evitar; dados limitados.', 'Avoid; limited data.', 'dailymed-label'),
  ('cv-gravidez', 'noradrenalina', 'active', 'Opção no choque durante a gravidez, se necessário.', 'An option in shock during pregnancy, if needed.', 'dailymed-label'),
  ('cv-gravidez', 'dopamina', 'active', 'Opção no choque durante a gravidez.', 'An option in shock during pregnancy.', 'dailymed-label'),
  ('cv-gravidez', 'dobutamina', 'active', 'Opção na IC e choque na gravidez.', 'An option in HF and shock in pregnancy.', 'dailymed-label'),
  ('cv-gravidez', 'efedrina', 'variable', 'Dados limitados; usar apenas se necessário.', 'Limited data; use only if needed.', 'dailymed-label'),
  ('cv-gravidez', 'etilefrina', 'variable', 'Dados limitados; usar apenas se necessário.', 'Limited data; use only if needed.', 'dailymed-label'),
  ('cv-gravidez', 'adrenalina', 'variable', 'Usada na anafilaxia da gravidez; monitorizar.', 'Used in anaphylaxis in pregnancy; monitor.', 'dailymed-label')
)
INSERT INTO public.comparison_coverage
  (target_id, drug_id, level, note_pt, note_en, source_id, source_locator, off_label, status, reviewed_at, next_review_at, is_archived)
SELECT
  t.id, d.id, c.level, c.note_pt, c.note_en, s.id,
  CASE c.source_slug
    WHEN 'esc-hta-2024' THEN 'ESC 2024 — HTA: recomendacoes terapeuticas'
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

-- Histórico (auditoria)
INSERT INTO public.comparison_coverage_history (coverage_id, action, after, reason)
SELECT cc.id, 'published', to_jsonb(cc), 'seed 322'
FROM public.comparison_coverage cc
JOIN public.comparison_targets t ON t.id = cc.target_id
JOIN public.comparison_groups g ON g.id = t.group_id
WHERE g.slug = 'cardiovasculares'
  AND cc.status = 'published' AND cc.is_archived = false
  AND NOT EXISTS (
    SELECT 1 FROM public.comparison_coverage_history h WHERE h.coverage_id = cc.id
  );
