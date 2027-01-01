-- 320: Comparador — completar classe Anticoagulantes e Antitrombóticos (ATC B01)
-- Adiciona aspirina, ácido tranexâmico, dabigatrano, fondaparinux, heparina e
-- varfarina (já existentes em public.drugs) aos 5 alvos da classe.
-- Fontes: apenas já estabelecidas — esc-af-2024, chest-vte-2021, dailymed-label.

WITH cells(target_slug, drug_slug, level, note_pt, note_en, source_slug) AS (
  VALUES
  -- Aspirina (antiagregante)
  ('ac-fa', 'aspirina', 'ineffective', 'Não substitui a anticoagulação na FA.', 'Does not replace anticoagulation in AF.', 'esc-af-2024'),
  ('ac-tev', 'aspirina', 'ineffective', 'Sem papel no tratamento do TEV.', 'No role in VTE treatment.', 'chest-vte-2021'),
  ('ac-sc', 'aspirina', 'recommended', 'Base do tratamento antiagregante na SCA, em dose de carga e manutenção.', 'Mainstay of antiplatelet therapy in ACS, with loading and maintenance doses.', 'dailymed-label'),
  ('ac-valvulas', 'aspirina', 'ineffective', 'Não substitui a anticoagulação em próteses mecânicas.', 'Does not replace anticoagulation in mechanical valves.', 'dailymed-label'),
  ('ac-gravidez', 'aspirina', 'variable', 'Pode usar em indicações selecionadas; evitar dose alta perto do parto.', 'May be used in selected indications; avoid high doses near delivery.', 'dailymed-label'),
  -- Ácido tranexâmico (antifibrinolítico)
  ('ac-fa', 'acido-tranexamico', 'ineffective', 'Sem papel na prevenção de AVC na FA.', 'No role in stroke prevention in AF.', 'dailymed-label'),
  ('ac-tev', 'acido-tranexamico', 'ineffective', 'Não usar antifibrinolítico no tratamento do TEV.', 'Do not use an antifibrinolytic in VTE treatment.', 'dailymed-label'),
  ('ac-sc', 'acido-tranexamico', 'variable', 'Pode usar em hemorragia associada; não é terapêutica antitrombótica.', 'May be used for associated bleeding; not an antithrombotic therapy.', 'dailymed-label'),
  ('ac-valvulas', 'acido-tranexamico', 'ineffective', 'Não é anticoagulante; usado apenas em hemorragia.', 'Not an anticoagulant; used only for bleeding.', 'dailymed-label'),
  ('ac-gravidez', 'acido-tranexamico', 'variable', 'Pode usar em hemorragia obstétrica; não é anticoagulante.', 'May be used in obstetric bleeding; not an anticoagulant.', 'dailymed-label'),
  -- Dabigatrano
  ('ac-fa', 'dabigatrano', 'recommended', 'DOAC de primeira linha; cautela se TFG < 30 ml/min.', 'First-line DOAC; caution if eGFR < 30 ml/min.', 'esc-af-2024'),
  ('ac-tev', 'dabigatrano', 'recommended', 'Tratamento e profilaxia do TEV; ajustar à função renal.', 'VTE treatment and prophylaxis; adjust to renal function.', 'chest-vte-2021'),
  ('ac-sc', 'dabigatrano', 'variable', 'Não é anticoagulante de rotina na SCA.', 'Not a routine anticoagulant in ACS.', 'dailymed-label'),
  ('ac-valvulas', 'dabigatrano', 'ineffective', 'Contraindicado em próteses mecânicas.', 'Contraindicated in mechanical valves.', 'dailymed-label'),
  ('ac-gravidez', 'dabigatrano', 'ineffective', 'Contraindicado na gravidez.', 'Contraindicated in pregnancy.', 'dailymed-label'),
  -- Fondaparinux
  ('ac-fa', 'fondaparinux', 'variable', 'Apenas em situações pontuais; não serve para uso crónico.', 'Only in selected situations; not suitable for long-term use.', 'esc-af-2024'),
  ('ac-tev', 'fondaparinux', 'recommended', 'HBPM de segunda escolha no TEV; uma toma diária.', 'Second-choice LMWH in VTE; once daily.', 'chest-vte-2021'),
  ('ac-sc', 'fondaparinux', 'variable', 'Uso limitado na SCA; preferir enoxaparina.', 'Limited use in ACS; prefer enoxaparin.', 'dailymed-label'),
  ('ac-valvulas', 'fondaparinux', 'variable', 'Ponte possível; não é anticoagulante de longa duração.', 'Possible bridging; not a long-term anticoagulant.', 'dailymed-label'),
  ('ac-gravidez', 'fondaparinux', 'variable', 'Dados limitados; preferir enoxaparina.', 'Limited data; prefer enoxaparin.', 'dailymed-label'),
  -- Heparina não fracionada
  ('ac-fa', 'heparina', 'variable', 'Apenas em situações pontuais; não serve para uso crónico.', 'Only in selected situations; not suitable for long-term use.', 'esc-af-2024'),
  ('ac-tev', 'heparina', 'recommended', 'Anticoagulação inicial intravenosa, sobretudo em doentes instáveis ou com TFG muito reduzida.', 'Initial intravenous anticoagulation, especially in unstable patients or very low eGFR.', 'chest-vte-2021'),
  ('ac-sc', 'heparina', 'recommended', 'Anticoagulação na fase aguda da SCA.', 'Anticoagulation in the acute phase of ACS.', 'dailymed-label'),
  ('ac-valvulas', 'heparina', 'variable', 'Usada como ponte peri-operatória enquanto se inicia o cumarínico.', 'Used as peri-operative bridging while starting the coumarin.', 'dailymed-label'),
  ('ac-gravidez', 'heparina', 'active', 'Opção na gravidez; preferir enoxaparina.', 'An option in pregnancy; prefer enoxaparin.', 'dailymed-label'),
  -- Varfarina
  ('ac-fa', 'warfarina', 'recommended', 'Alternativa quando o DOAC está contraindicado; exige INR.', 'Alternative when DOAC is contraindicated; INR monitoring required.', 'esc-af-2024'),
  ('ac-tev', 'warfarina', 'recommended', 'Alternativa eficaz; exige INR e maior vigilância.', 'Effective alternative; requires INR and closer monitoring.', 'chest-vte-2021'),
  ('ac-sc', 'warfarina', 'variable', 'Reservada a indicações associadas (FA, trombo intracardíaco).', 'Reserved for associated indications (AF, intracardiac thrombus).', 'dailymed-label'),
  ('ac-valvulas', 'warfarina', 'recommended', 'Anticoagulante de escolha em próteses mecânicas; alvo de INR por válvula.', 'Anticoagulant of choice in mechanical valves; valve-specific INR target.', 'dailymed-label'),
  ('ac-gravidez', 'warfarina', 'ineffective', 'Contraindicada: teratogenicidade e risco fetal.', 'Contraindicated: teratogenicity and fetal risk.', 'dailymed-label')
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

-- Histórico (auditoria)
INSERT INTO public.comparison_coverage_history (coverage_id, action, after, reason)
SELECT cc.id, 'published', to_jsonb(cc), 'seed 320'
FROM public.comparison_coverage cc
JOIN public.comparison_targets t ON t.id = cc.target_id
JOIN public.comparison_groups g ON g.id = t.group_id
WHERE g.slug = 'anticoagulantes'
  AND cc.status = 'published' AND cc.is_archived = false
  AND NOT EXISTS (
    SELECT 1 FROM public.comparison_coverage_history h WHERE h.coverage_id = cc.id
  );
