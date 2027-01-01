-- 318: Comparador — classe "Antibacterianos"
-- Maior classe terapêutica do comparador, com fármacos já existentes em public.drugs.
-- Fontes: apenas fontes já estabelecidas em comparison_sources:
-- eucast-2026, idsa-cap-2019, idsa-mrsa-2011, idsa-amr-gn-2025,
-- idsa-sti-2021 e dailymed-label. Nenhuma fonte nova.
-- Segue o fluxo de 317: grupo kind 'class' + alvos + células published + histórico.

-- ============================================================
-- 1. Grupo por classe terapêutica
-- ============================================================
INSERT INTO public.comparison_groups (slug, name_pt, name_en, kind, scope_class, sort_order, status)
VALUES
  ('antibacterianos', 'Antibacterianos', 'Antibacterials', 'class', 'Antibacterianos', 90, 'published')
ON CONFLICT (slug) DO UPDATE SET
  name_pt = EXCLUDED.name_pt,
  name_en = EXCLUDED.name_en,
  kind = EXCLUDED.kind,
  scope_class = EXCLUDED.scope_class,
  sort_order = EXCLUDED.sort_order,
  status = 'published',
  is_archived = false;

-- ============================================================
-- 2. Alvos por síndrome / indicação
-- ============================================================
INSERT INTO public.comparison_targets
  (group_id, slug, name_pt, name_en, note_pt, note_en, sort_order, requires_second_review, status)
SELECT g.id, v.slug, v.name_pt, v.name_en, v.note_pt, v.note_en, v.sort_order, v.req, 'published'
FROM (VALUES
  ('antibacterianos', 'ab-itu-nao-complicada', 'Infeção urinária não complicada', 'Uncomplicated urinary tract infection', 'Mulher adulta não grávida, cistite aguda', 'Non-pregnant adult woman, acute cystitis', 10, false),
  ('antibacterianos', 'ab-pielonefrite', 'Pielonefrite e ITU complicada', 'Pyelonephritis and complicated UTI', 'Febre, dor lombar ou fatores de risco', 'Fever, flank pain or risk factors', 20, false),
  ('antibacterianos', 'ab-pac', 'Pneumonia adquirida na comunidade', 'Community-acquired pneumonia', 'Adulto, ambulatório ou internamento', 'Adult, outpatient or inpatient', 30, false),
  ('antibacterianos', 'ab-faringite', 'Faringite estreptocócica', 'Streptococcal pharyngitis', 'Streptococcus pyogenes confirmado', 'Confirmed Streptococcus pyogenes', 40, false),
  ('antibacterianos', 'ab-pele', 'Infeção de pele e tecidos moles', 'Skin and soft tissue infection', 'Celulite, erisipela, abcesso', 'Cellulitis, erysipelas, abscess', 50, false),
  ('antibacterianos', 'ab-intra-abdominal', 'Infeção intra-abdominal', 'Intra-abdominal infection', 'Apendicite, peritonite, diverticulite', 'Appendicitis, peritonitis, diverticulitis', 60, false),
  ('antibacterianos', 'ab-meningite', 'Meningite bacteriana aguda', 'Acute bacterial meningitis', 'Terapêutica empírica inicial', 'Initial empirical therapy', 70, true),
  ('antibacterianos', 'ab-ist', 'Infeções sexualmente transmissíveis', 'Sexually transmitted infections', 'Gonorreia e clamídia', 'Gonorrhoea and chlamydia', 80, false),
  ('antibacterianos', 'ab-mrsa', 'Infeção invasiva por MRSA', 'Invasive MRSA infection', 'Bacteriemia e infeção grave', 'Bacteraemia and severe infection', 90, true),
  ('antibacterianos', 'ab-tuberculose', 'Tuberculose sensível', 'Drug-susceptible tuberculosis', 'Esquema inicial e segunda linha', 'Initial regimen and second line', 100, false),
  ('antibacterianos', 'ab-gravidez', 'Antibacterianos na gravidez', 'Antibacterials in pregnancy', 'Escolha e fármacos a evitar', 'Choice and drugs to avoid', 110, true)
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
-- 3. Cobertura — células publicadas
-- ============================================================
WITH cells(target_slug, drug_slug, level, note_pt, note_en, source_slug) AS (
  VALUES
  -- Infeção urinária não complicada
  ('ab-itu-nao-complicada', 'nitrofurantoina', 'recommended', 'Primeira linha; 5 dias. Não usar em pielonefrite.', 'First line; 5 days. Do not use in pyelonephritis.', 'eucast-2026'),
  ('ab-itu-nao-complicada', 'fosfomicina', 'recommended', 'Dose única; boa adesão.', 'Single dose; good adherence.', 'eucast-2026'),
  ('ab-itu-nao-complicada', 'cotrimoxazol', 'recommended', 'Usar se sensível; resistência frequente.', 'Use if susceptible; frequent resistance.', 'eucast-2026'),
  ('ab-itu-nao-complicada', 'amoxicilina-acido-clavulanico', 'active', 'Alternativa se sensível.', 'Alternative if susceptible.', 'eucast-2026'),
  ('ab-itu-nao-complicada', 'cefalexina', 'active', 'Alternativa oral se sensível.', 'Oral alternative if susceptible.', 'eucast-2026'),
  ('ab-itu-nao-complicada', 'cefuroxima', 'active', 'Alternativa oral se sensível.', 'Oral alternative if susceptible.', 'eucast-2026'),
  ('ab-itu-nao-complicada', 'cefixima', 'active', 'Opção oral; reservar.', 'Oral option; reserve.', 'eucast-2026'),
  ('ab-itu-nao-complicada', 'ciprofloxacina', 'variable', 'Reservar para casos selecionados; risco de efeitos adversos.', 'Reserve for selected cases; risk of adverse effects.', 'eucast-2026'),
  ('ab-itu-nao-complicada', 'levofloxacina', 'variable', 'Reservar; preferir outras opções.', 'Reserve; prefer other options.', 'eucast-2026'),
  ('ab-itu-nao-complicada', 'amoxicilina', 'variable', 'Só se sensível; resistência frequente.', 'Only if susceptible; frequent resistance.', 'eucast-2026'),
  ('ab-itu-nao-complicada', 'ampicilina', 'variable', 'Só se sensível; resistência frequente.', 'Only if susceptible; frequent resistance.', 'eucast-2026'),
  ('ab-itu-nao-complicada', 'doxiciclina', 'variable', 'Não é opção de primeira linha.', 'Not a first-line option.', 'eucast-2026'),
  ('ab-itu-nao-complicada', 'azitromicina', 'ineffective', 'Sem atividade fiável sobre enterobactérias.', 'No reliable activity against Enterobacterales.', 'eucast-2026'),
  ('ab-itu-nao-complicada', 'metronidazol', 'ineffective', 'Sem atividade sobre bactérias aeróbias.', 'No activity against aerobic bacteria.', 'eucast-2026'),
  ('ab-itu-nao-complicada', 'vancomicina', 'ineffective', 'Só cobre gram-positivos.', 'Covers gram-positives only.', 'eucast-2026'),
  ('ab-itu-nao-complicada', 'linezolida', 'ineffective', 'Só cobre gram-positivos.', 'Covers gram-positives only.', 'eucast-2026'),

  -- Pielonefrite e ITU complicada
  ('ab-pielonefrite', 'ceftriaxona', 'recommended', 'Primeira linha parenteral; cobrir enterobactérias.', 'First-line parenteral option; covers Enterobacterales.', 'eucast-2026'),
  ('ab-pielonefrite', 'cefotaxima', 'recommended', 'Alternativa parenteral.', 'Parenteral alternative.', 'eucast-2026'),
  ('ab-pielonefrite', 'ciprofloxacina', 'recommended', 'Opção oral ou parenteral se sensível; reservar.', 'Oral or parenteral option if susceptible; reserve.', 'eucast-2026'),
  ('ab-pielonefrite', 'levofloxacina', 'recommended', 'Opção se sensível.', 'Option if susceptible.', 'eucast-2026'),
  ('ab-pielonefrite', 'ertapenem', 'recommended', 'Opção parenteral em ITU complicada; reservar.', 'Parenteral option in complicated UTI; reserve.', 'eucast-2026'),
  ('ab-pielonefrite', 'piperacilina-tazobactam', 'recommended', 'Cobertura de gram-negativos; doença grave.', 'Gram-negative coverage; severe disease.', 'eucast-2026'),
  ('ab-pielonefrite', 'gentamicina', 'active', 'Opção parenteral; monitorizar função renal.', 'Parenteral option; monitor renal function.', 'eucast-2026'),
  ('ab-pielonefrite', 'amicacina', 'active', 'Reservar para resistências.', 'Reserve for resistant organisms.', 'eucast-2026'),
  ('ab-pielonefrite', 'amoxicilina-acido-clavulanico', 'active', 'Oral se sensível; não em doença grave.', 'Oral if susceptible; not in severe disease.', 'eucast-2026'),
  ('ab-pielonefrite', 'cefuroxima', 'active', 'Opção oral ou EV se sensível.', 'Oral or IV option if susceptible.', 'eucast-2026'),
  ('ab-pielonefrite', 'cotrimoxazol', 'variable', 'Só se sensível; resistência frequente.', 'Only if susceptible; frequent resistance.', 'eucast-2026'),
  ('ab-pielonefrite', 'fosfomicina', 'variable', 'Dados limitados em pielonefrite; evitar.', 'Limited data in pyelonephritis; avoid.', 'dailymed-label'),
  ('ab-pielonefrite', 'moxifloxacina', 'variable', 'Concentrações urinárias baixas; não é opção.', 'Low urinary concentrations; not an option.', 'dailymed-label'),
  ('ab-pielonefrite', 'nitrofurantoina', 'ineffective', 'Não atinge concentrações no tecido renal.', 'Does not reach concentrations in renal tissue.', 'dailymed-label'),
  ('ab-pielonefrite', 'metronidazol', 'ineffective', 'Sem atividade sobre bactérias aeróbias.', 'No activity against aerobic bacteria.', 'eucast-2026'),
  ('ab-pielonefrite', 'azitromicina', 'ineffective', 'Sem atividade fiável sobre enterobactérias.', 'No reliable activity against Enterobacterales.', 'eucast-2026'),
  ('ab-pielonefrite', 'vancomicina', 'ineffective', 'Só cobre gram-positivos.', 'Covers gram-positives only.', 'eucast-2026'),

  -- Pneumonia adquirida na comunidade
  ('ab-pac', 'amoxicilina', 'recommended', 'Primeira linha em ambulatório sem comorbilidades, dose alta.', 'First line in outpatients without comorbidity, high dose.', 'idsa-cap-2019'),
  ('ab-pac', 'amoxicilina-acido-clavulanico', 'recommended', 'Primeira linha em ambulatório; cobre H. influenzae.', 'First line in outpatients; covers H. influenzae.', 'idsa-cap-2019'),
  ('ab-pac', 'doxiciclina', 'recommended', 'Alternativa em ambulatório.', 'Outpatient alternative.', 'idsa-cap-2019'),
  ('ab-pac', 'azitromicina', 'recommended', 'Alternativa; usar se resistência local baixa.', 'Alternative; use if local resistance is low.', 'idsa-cap-2019'),
  ('ab-pac', 'claritromicina', 'active', 'Alternativa em ambulatório.', 'Outpatient alternative.', 'idsa-cap-2019'),
  ('ab-pac', 'ceftriaxona', 'recommended', 'Internamento; associar macrólido se doença grave.', 'Inpatients; add a macrolide in severe disease.', 'idsa-cap-2019'),
  ('ab-pac', 'cefotaxima', 'recommended', 'Alternativa à ceftriaxona.', 'Alternative to ceftriaxone.', 'idsa-cap-2019'),
  ('ab-pac', 'cefuroxima', 'active', 'Opção em ambulatório ou EV.', 'Outpatient or IV option.', 'idsa-cap-2019'),
  ('ab-pac', 'levofloxacina', 'recommended', 'Monoterapia em internamento, fora da UCI.', 'Monotherapy in inpatients, outside the ICU.', 'idsa-cap-2019'),
  ('ab-pac', 'moxifloxacina', 'recommended', 'Monoterapia; evitar se QT longo.', 'Monotherapy; avoid if long QT.', 'idsa-cap-2019'),
  ('ab-pac', 'ciprofloxacina', 'variable', 'Não recomendada em monoterapia na PAC.', 'Not recommended as monotherapy in CAP.', 'idsa-cap-2019'),
  ('ab-pac', 'piperacilina-tazobactam', 'recommended', 'Doença grave; cobertura anti-Pseudomonas.', 'Severe disease; anti-pseudomonal coverage.', 'idsa-cap-2019'),
  ('ab-pac', 'cefepima', 'active', 'Anti-Pseudomonas; opção em UCI.', 'Anti-pseudomonal; ICU option.', 'idsa-cap-2019'),
  ('ab-pac', 'ceftazidima', 'active', 'Anti-Pseudomonas; associar anti-MRSA.', 'Anti-pseudomonal; add anti-MRSA therapy.', 'idsa-cap-2019'),
  ('ab-pac', 'ertapenem', 'active', 'Não cobre Pseudomonas; usar se risco baixo.', 'Does not cover Pseudomonas; use if low risk.', 'idsa-cap-2019'),
  ('ab-pac', 'vancomicina', 'active', 'Associar em risco de MRSA.', 'Add if MRSA risk.', 'idsa-cap-2019'),
  ('ab-pac', 'linezolida', 'active', 'Alternativa à vancomicina em risco de MRSA.', 'Alternative to vancomycin if MRSA risk.', 'idsa-cap-2019'),
  ('ab-pac', 'gentamicina', 'variable', 'Não usar em monoterapia.', 'Do not use as monotherapy.', 'idsa-cap-2019'),
  ('ab-pac', 'metronidazol', 'variable', 'Só para cobertura anaeróbia em suspeita de aspiração.', 'Only for anaerobic coverage in suspected aspiration.', 'idsa-cap-2019'),
  ('ab-pac', 'tetraciclina', 'variable', 'Alternativa; menos dados que doxiciclina.', 'Alternative; less data than doxycycline.', 'idsa-cap-2019'),

  -- Faringite estreptocócica
  ('ab-faringite', 'fenoximetilpenicilina', 'recommended', 'Primeira escolha oral; S. pyogenes mantém sensibilidade.', 'First-line oral; S. pyogenes remains susceptible.', 'dailymed-label'),
  ('ab-faringite', 'amoxicilina', 'recommended', 'Primeira escolha; toma uma vez por dia possível.', 'First line; once-daily dosing possible.', 'dailymed-label'),
  ('ab-faringite', 'benzilpenicilina-benzatina', 'recommended', 'Dose única IM.', 'Single IM dose.', 'dailymed-label'),
  ('ab-faringite', 'cefalexina', 'recommended', 'Alternativa em alergia não anafilática.', 'Alternative in non-anaphylactic allergy.', 'dailymed-label'),
  ('ab-faringite', 'cefuroxima', 'active', 'Alternativa em alergia não anafilática.', 'Alternative in non-anaphylactic allergy.', 'dailymed-label'),
  ('ab-faringite', 'azitromicina', 'active', 'Alternativa em alergia à penicilina; resistência crescente.', 'Alternative in penicillin allergy; rising resistance.', 'eucast-2026'),
  ('ab-faringite', 'claritromicina', 'active', 'Alternativa em alergia à penicilina.', 'Alternative in penicillin allergy.', 'dailymed-label'),
  ('ab-faringite', 'eritromicina', 'active', 'Alternativa em alergia à penicilina.', 'Alternative in penicillin allergy.', 'dailymed-label'),
  ('ab-faringite', 'clindamicina', 'active', 'Alternativa em alergia ou falha terapêutica.', 'Alternative in allergy or treatment failure.', 'dailymed-label'),
  ('ab-faringite', 'linezolida', 'active', 'Ativo, mas não é opção de rotina.', 'Active, but not a routine option.', 'dailymed-label'),
  ('ab-faringite', 'doxiciclina', 'variable', 'Evitar em crianças; resistência possível.', 'Avoid in children; possible resistance.', 'eucast-2026'),
  ('ab-faringite', 'ciprofloxacina', 'ineffective', 'Sem atividade fiável sobre S. pyogenes.', 'No reliable activity against S. pyogenes.', 'eucast-2026'),
  ('ab-faringite', 'levofloxacina', 'ineffective', 'Sem atividade fiável sobre S. pyogenes.', 'No reliable activity against S. pyogenes.', 'eucast-2026'),
  ('ab-faringite', 'cotrimoxazol', 'ineffective', 'Sem atividade; não usar.', 'No activity; do not use.', 'dailymed-label'),
  ('ab-faringite', 'metronidazol', 'ineffective', 'Sem atividade.', 'No activity.', 'eucast-2026'),

  -- Infeção de pele e tecidos moles
  ('ab-pele', 'amoxicilina-acido-clavulanico', 'recommended', 'Primeira linha oral; cobre estreptococos e MSSA.', 'First-line oral; covers streptococci and MSSA.', 'dailymed-label'),
  ('ab-pele', 'cefalexina', 'recommended', 'Primeira linha oral.', 'First-line oral option.', 'dailymed-label'),
  ('ab-pele', 'flucloxacilina', 'recommended', 'Cobertura antiestafilocócica.', 'Antistaphylococcal coverage.', 'dailymed-label'),
  ('ab-pele', 'benzilpenicilina-benzatina', 'recommended', 'Erisipela; boa cobertura estreptocócica.', 'Erysipelas; good streptococcal coverage.', 'dailymed-label'),
  ('ab-pele', 'cefazolina', 'recommended', 'Opção EV; tratamento e profilaxia.', 'IV option; treatment and prophylaxis.', 'dailymed-label'),
  ('ab-pele', 'vancomicina', 'recommended', 'Suspeita de MRSA ou doença grave.', 'Suspected MRSA or severe disease.', 'idsa-mrsa-2011'),
  ('ab-pele', 'linezolida', 'recommended', 'Alternativa à vancomicina em MRSA.', 'Alternative to vancomycin in MRSA.', 'idsa-mrsa-2011'),
  ('ab-pele', 'piperacilina-tazobactam', 'recommended', 'Doença grave ou pé diabético; cobertura ampla.', 'Severe disease or diabetic foot; broad coverage.', 'dailymed-label'),
  ('ab-pele', 'clindamicina', 'active', 'Cobre estreptococos, MSSA e anaeróbios.', 'Covers streptococci, MSSA and anaerobes.', 'dailymed-label'),
  ('ab-pele', 'ceftriaxona', 'active', 'Opção EV; cobre gram-negativos.', 'IV option; covers gram-negatives.', 'dailymed-label'),
  ('ab-pele', 'doxiciclina', 'active', 'Opção oral em MRSA de pele.', 'Oral option in skin MRSA.', 'idsa-mrsa-2011'),
  ('ab-pele', 'cotrimoxazol', 'active', 'Opção oral em MRSA de pele.', 'Oral option in skin MRSA.', 'idsa-mrsa-2011'),
  ('ab-pele', 'daptomicina', 'active', 'Opção EV em MRSA; não usar em pneumonia.', 'IV option in MRSA; do not use in pneumonia.', 'idsa-mrsa-2011'),
  ('ab-pele', 'ertapenem', 'active', 'Doença grave; não cobre Pseudomonas.', 'Severe disease; does not cover Pseudomonas.', 'dailymed-label'),
  ('ab-pele', 'amoxicilina', 'variable', 'Boa cobertura estreptocócica; fraca antiestafilocócica.', 'Good streptococcal coverage; weak antistaphylococcal.', 'eucast-2026'),
  ('ab-pele', 'metronidazol', 'variable', 'Só para cobertura anaeróbia.', 'Only for anaerobic coverage.', 'dailymed-label'),
  ('ab-pele', 'ciprofloxacina', 'variable', 'Cobre gram-negativos; fraco antiestreptocócico.', 'Covers gram-negatives; weak against streptococci.', 'eucast-2026'),
  ('ab-pele', 'azitromicina', 'variable', 'Resistência frequente em S. aureus.', 'Frequent resistance in S. aureus.', 'eucast-2026'),
  ('ab-pele', 'mupirocina', 'variable', 'Tópico; descolonização nasal.', 'Topical; nasal decolonisation.', 'dailymed-label'),

  -- Infeção intra-abdominal
  ('ab-intra-abdominal', 'amoxicilina-acido-clavulanico', 'recommended', 'Infeção ligeira ou moderada.', 'Mild or moderate infection.', 'dailymed-label'),
  ('ab-intra-abdominal', 'piperacilina-tazobactam', 'recommended', 'Cobertura ampla; gram-negativos e anaeróbios.', 'Broad coverage; gram-negatives and anaerobes.', 'dailymed-label'),
  ('ab-intra-abdominal', 'ceftriaxona', 'recommended', 'Associar metronidazol.', 'Add metronidazole.', 'dailymed-label'),
  ('ab-intra-abdominal', 'cefotaxima', 'active', 'Associar metronidazol.', 'Add metronidazole.', 'dailymed-label'),
  ('ab-intra-abdominal', 'ceftazidima', 'active', 'Associar metronidazol; cobre Pseudomonas.', 'Add metronidazole; covers Pseudomonas.', 'dailymed-label'),
  ('ab-intra-abdominal', 'cefepima', 'active', 'Associar metronidazol.', 'Add metronidazole.', 'dailymed-label'),
  ('ab-intra-abdominal', 'ertapenem', 'recommended', 'Monoterapia; não cobre Pseudomonas.', 'Monotherapy; does not cover Pseudomonas.', 'dailymed-label'),
  ('ab-intra-abdominal', 'metronidazol', 'recommended', 'Cobertura anaeróbia; associar a cefalosporina.', 'Anaerobic coverage; add to a cephalosporin.', 'dailymed-label'),
  ('ab-intra-abdominal', 'ciprofloxacina', 'recommended', 'Associar metronidazol; reservar.', 'Add metronidazole; reserve.', 'idsa-amr-gn-2025'),
  ('ab-intra-abdominal', 'levofloxacina', 'active', 'Associar metronidazol.', 'Add metronidazole.', 'dailymed-label'),
  ('ab-intra-abdominal', 'gentamicina', 'active', 'Associar metronidazol; monitorizar função renal.', 'Add metronidazole; monitor renal function.', 'dailymed-label'),
  ('ab-intra-abdominal', 'amicacina', 'active', 'Reservar para resistências.', 'Reserve for resistant organisms.', 'idsa-amr-gn-2025'),
  ('ab-intra-abdominal', 'clindamicina', 'active', 'Cobertura anaeróbia; opção em alergia.', 'Anaerobic coverage; option in allergy.', 'dailymed-label'),
  ('ab-intra-abdominal', 'moxifloxacina', 'variable', 'Cobertura limitada de gram-negativos; evitar.', 'Limited gram-negative coverage; avoid.', 'eucast-2026'),
  ('ab-intra-abdominal', 'cotrimoxazol', 'variable', 'Cobertura limitada; não é opção de rotina.', 'Limited coverage; not a routine option.', 'eucast-2026'),
  ('ab-intra-abdominal', 'doxiciclina', 'variable', 'Cobertura anaeróbia limitada.', 'Limited anaerobic coverage.', 'eucast-2026'),
  ('ab-intra-abdominal', 'vancomicina', 'variable', 'Só se risco de gram-positivos resistentes.', 'Only if risk of resistant gram-positives.', 'dailymed-label'),
  ('ab-intra-abdominal', 'linezolida', 'variable', 'Só se risco de gram-positivos resistentes.', 'Only if risk of resistant gram-positives.', 'dailymed-label'),
  ('ab-intra-abdominal', 'azitromicina', 'ineffective', 'Má cobertura de enterobactérias e anaeróbios.', 'Poor coverage of Enterobacterales and anaerobes.', 'eucast-2026'),
  ('ab-intra-abdominal', 'nitrofurantoina', 'ineffective', 'Só no trato urinário.', 'Urinary tract only.', 'dailymed-label'),

  -- Meningite bacteriana aguda
  ('ab-meningite', 'ceftriaxona', 'recommended', 'Empírico de primeira linha; cobre pneumococo e meningococo.', 'First-line empirical; covers pneumococcus and meningococcus.', 'dailymed-label'),
  ('ab-meningite', 'cefotaxima', 'recommended', 'Alternativa à ceftriaxona.', 'Alternative to ceftriaxone.', 'dailymed-label'),
  ('ab-meningite', 'vancomicina', 'recommended', 'Associar à ceftriaxona; suspeita de pneumococo resistente.', 'Add to ceftriaxone; suspected resistant pneumococcus.', 'dailymed-label'),
  ('ab-meningite', 'ampicilina', 'recommended', 'Associar em recém-nascidos e idosos (Listeria).', 'Add in neonates and older adults (Listeria).', 'dailymed-label'),
  ('ab-meningite', 'ceftazidima', 'recommended', 'Cobertura anti-Pseudomonas em contexto adequado.', 'Anti-pseudomonal coverage in the appropriate setting.', 'dailymed-label'),
  ('ab-meningite', 'piperacilina-tazobactam', 'active', 'Opção em suspeita de Pseudomonas.', 'Option in suspected Pseudomonas.', 'dailymed-label'),
  ('ab-meningite', 'cefepima', 'active', 'Alternativa anti-Pseudomonas.', 'Anti-pseudomonal alternative.', 'dailymed-label'),
  ('ab-meningite', 'amoxicilina', 'variable', 'Dados insuficientes; preferir ceftriaxona.', 'Insufficient data; prefer ceftriaxone.', 'dailymed-label'),
  ('ab-meningite', 'ciprofloxacina', 'variable', 'Opção reduzida para gram-negativos resistentes.', 'Limited option for resistant gram-negatives.', 'dailymed-label'),
  ('ab-meningite', 'levofloxacina', 'variable', 'Dados limitados; reservar.', 'Limited data; reserve.', 'dailymed-label'),
  ('ab-meningite', 'metronidazol', 'variable', 'Só se suspeita de anaeróbios.', 'Only if anaerobes are suspected.', 'dailymed-label'),
  ('ab-meningite', 'gentamicina', 'variable', 'Só em recém-nascido; pouca penetração no LCR.', 'Neonates only; poor CSF penetration.', 'dailymed-label'),
  ('ab-meningite', 'linezolida', 'variable', 'Penetração no LCR incerta.', 'Uncertain CSF penetration.', 'dailymed-label'),
  ('ab-meningite', 'cotrimoxazol', 'variable', 'Dados limitados; não recomendado.', 'Limited data; not recommended.', 'dailymed-label'),
  ('ab-meningite', 'ertapenem', 'ineffective', 'Não atinge concentrações adequadas no LCR.', 'Does not reach adequate CSF concentrations.', 'dailymed-label'),
  ('ab-meningite', 'daptomicina', 'ineffective', 'Inativada pelo surfactante; não usar em meningite.', 'Inactivated by surfactant; do not use in meningitis.', 'dailymed-label'),
  ('ab-meningite', 'doxiciclina', 'ineffective', 'Penetração insuficiente no LCR.', 'Insufficient CSF penetration.', 'dailymed-label'),
  ('ab-meningite', 'azitromicina', 'ineffective', 'Não atravessa o LCR de forma fiável.', 'Does not cross the blood-brain barrier reliably.', 'eucast-2026'),
  ('ab-meningite', 'clindamicina', 'ineffective', 'Não é opção em meningite.', 'Not an option in meningitis.', 'dailymed-label'),

  -- Infeções sexualmente transmissíveis (gonorreia e clamídia)
  ('ab-ist', 'ceftriaxona', 'recommended', 'Primeira escolha na gonorreia; dose única IM.', 'First choice in gonorrhoea; single IM dose.', 'idsa-sti-2021'),
  ('ab-ist', 'cefixima', 'recommended', 'Alternativa oral na gonorreia.', 'Oral alternative in gonorrhoea.', 'idsa-sti-2021'),
  ('ab-ist', 'cefpodoxima', 'active', 'Alternativa oral na gonorreia.', 'Oral alternative in gonorrhoea.', 'idsa-sti-2021'),
  ('ab-ist', 'espectinomicina', 'active', 'Alternativa em alergia; dados limitados.', 'Alternative in allergy; limited data.', 'idsa-sti-2021'),
  ('ab-ist', 'doxiciclina', 'recommended', 'Primeira escolha em clamídia; 7 dias.', 'First choice in chlamydia; 7 days.', 'idsa-sti-2021'),
  ('ab-ist', 'azitromicina', 'recommended', 'Clamídia na gravidez ou intolerância à doxiciclina.', 'Chlamydia in pregnancy or doxycycline intolerance.', 'idsa-sti-2021'),
  ('ab-ist', 'gentamicina', 'active', 'Em associação em regimes selecionados de gonorreia.', 'In combination in selected gonorrhoea regimens.', 'idsa-sti-2021'),
  ('ab-ist', 'metronidazol', 'variable', 'Indicado apenas para tricomoníase.', 'Indicated only for trichomoniasis.', 'dailymed-label'),
  ('ab-ist', 'eritromicina', 'variable', 'Alternativa histórica; resistência possível.', 'Historical alternative; possible resistance.', 'eucast-2026'),
  ('ab-ist', 'amoxicilina', 'variable', 'Não recomendada empiricamente; resistência.', 'Not recommended empirically; resistance.', 'idsa-sti-2021'),
  ('ab-ist', 'ampicilina', 'variable', 'Opção antiga; resistência.', 'Old option; resistance.', 'idsa-sti-2021'),
  ('ab-ist', 'ciprofloxacina', 'ineffective', 'Resistência elevada em N. gonorrhoeae.', 'High resistance in N. gonorrhoeae.', 'idsa-sti-2021'),
  ('ab-ist', 'levofloxacina', 'ineffective', 'Resistência elevada em N. gonorrhoeae.', 'High resistance in N. gonorrhoeae.', 'idsa-sti-2021'),
  ('ab-ist', 'moxifloxacina', 'ineffective', 'Resistência elevada em N. gonorrhoeae.', 'High resistance in N. gonorrhoeae.', 'idsa-sti-2021'),
  ('ab-ist', 'tetraciclina', 'ineffective', 'Não recomendada; resistência.', 'Not recommended; resistance.', 'idsa-sti-2021'),
  ('ab-ist', 'clindamicina', 'ineffective', 'Sem papel.', 'No role.', 'eucast-2026'),
  ('ab-ist', 'cotrimoxazol', 'ineffective', 'Não recomendado.', 'Not recommended.', 'eucast-2026'),

  -- Infeção invasiva por MRSA
  ('ab-mrsa', 'vancomicina', 'recommended', 'Primeira linha em bacteriemia; monitorizar concentrações.', 'First line in bacteraemia; monitor levels.', 'idsa-mrsa-2011'),
  ('ab-mrsa', 'daptomicina', 'recommended', 'Alternativa de primeira linha; dose alta em bacteriemia.', 'First-line alternative; high dose in bacteraemia.', 'idsa-mrsa-2011'),
  ('ab-mrsa', 'linezolida', 'active', 'Alternativa; menos dados em bacteriemia.', 'Alternative; less data in bacteraemia.', 'idsa-mrsa-2011'),
  ('ab-mrsa', 'cotrimoxazol', 'active', 'Opção oral em pele; dados limitados em bacteriemia.', 'Oral option in skin infection; limited data in bacteraemia.', 'idsa-mrsa-2011'),
  ('ab-mrsa', 'clindamicina', 'variable', 'Evitar em bacteriemia; só estirpes sensíveis.', 'Avoid in bacteraemia; susceptible strains only.', 'idsa-mrsa-2011'),
  ('ab-mrsa', 'doxiciclina', 'variable', 'Opção oral em pele, não em bacteriemia.', 'Oral option in skin infection, not in bacteraemia.', 'idsa-mrsa-2011'),
  ('ab-mrsa', 'rifampicina', 'variable', 'Só em associação com material protésico; nunca em monoterapia.', 'Only in combination with prosthetic material; never as monotherapy.', 'idsa-mrsa-2011'),
  ('ab-mrsa', 'mupirocina', 'variable', 'Tópico; descolonização nasal.', 'Topical; nasal decolonisation.', 'dailymed-label'),
  ('ab-mrsa', 'gentamicina', 'variable', 'Não em monoterapia; associação possível.', 'Not as monotherapy; combination possible.', 'idsa-mrsa-2011'),
  ('ab-mrsa', 'amoxicilina', 'ineffective', 'Inativa pela PBP2a.', 'Inactivated by PBP2a.', 'eucast-2026'),
  ('ab-mrsa', 'flucloxacilina', 'ineffective', 'Inativa pela PBP2a.', 'Inactivated by PBP2a.', 'eucast-2026'),
  ('ab-mrsa', 'cefalexina', 'ineffective', 'Inativa pela PBP2a.', 'Inactivated by PBP2a.', 'eucast-2026'),
  ('ab-mrsa', 'cefazolina', 'ineffective', 'Inativa pela PBP2a.', 'Inactivated by PBP2a.', 'eucast-2026'),
  ('ab-mrsa', 'ceftriaxona', 'ineffective', 'Sem atividade.', 'No activity.', 'eucast-2026'),
  ('ab-mrsa', 'cefepima', 'ineffective', 'Sem atividade.', 'No activity.', 'eucast-2026'),
  ('ab-mrsa', 'ertapenem', 'ineffective', 'Sem atividade.', 'No activity.', 'eucast-2026'),
  ('ab-mrsa', 'piperacilina-tazobactam', 'ineffective', 'Sem atividade fiável contra MRSA.', 'No reliable activity against MRSA.', 'eucast-2026'),
  ('ab-mrsa', 'azitromicina', 'ineffective', 'Resistência frequente.', 'Frequent resistance.', 'eucast-2026'),
  ('ab-mrsa', 'claritromicina', 'ineffective', 'Resistência frequente.', 'Frequent resistance.', 'eucast-2026'),
  ('ab-mrsa', 'ciprofloxacina', 'ineffective', 'Resistência frequente.', 'Frequent resistance.', 'eucast-2026'),
  ('ab-mrsa', 'levofloxacina', 'ineffective', 'Resistência frequente.', 'Frequent resistance.', 'eucast-2026'),
  ('ab-mrsa', 'metronidazol', 'ineffective', 'Sem atividade.', 'No activity.', 'eucast-2026'),

  -- Tuberculose sensível
  ('ab-tuberculose', 'isoniazida', 'recommended', 'Base do esquema; fase intensiva e de continuação.', 'Backbone of the regimen; intensive and continuation phase.', 'dailymed-label'),
  ('ab-tuberculose', 'rifampicina', 'recommended', 'Base do esquema; potente indutor enzimático.', 'Backbone of the regimen; strong enzyme inducer.', 'dailymed-label'),
  ('ab-tuberculose', 'pirazinamida', 'recommended', 'Fase intensiva; 2 meses.', 'Intensive phase; 2 months.', 'dailymed-label'),
  ('ab-tuberculose', 'etambutol', 'recommended', 'Fase intensiva; 2 meses.', 'Intensive phase; 2 months.', 'dailymed-label'),
  ('ab-tuberculose', 'rifabutina', 'variable', 'Alternativa à rifampicina em interações.', 'Alternative to rifampicin in drug interactions.', 'dailymed-label'),
  ('ab-tuberculose', 'estreptomicina', 'variable', 'Opção injetável; toxicidade limitante.', 'Injectable option; limiting toxicity.', 'dailymed-label'),
  ('ab-tuberculose', 'amicacina', 'variable', 'Reservada para tuberculose resistente.', 'Reserved for drug-resistant tuberculosis.', 'dailymed-label'),
  ('ab-tuberculose', 'levofloxacina', 'variable', 'Segunda linha; não no esquema inicial.', 'Second line; not in the initial regimen.', 'dailymed-label'),
  ('ab-tuberculose', 'moxifloxacina', 'variable', 'Segunda linha; não no esquema inicial.', 'Second line; not in the initial regimen.', 'dailymed-label'),
  ('ab-tuberculose', 'linezolida', 'variable', 'Tuberculose resistente; não no esquema inicial.', 'Drug-resistant tuberculosis; not in the initial regimen.', 'dailymed-label'),
  ('ab-tuberculose', 'bedaquilina', 'variable', 'Tuberculose resistente.', 'Drug-resistant tuberculosis.', 'dailymed-label'),
  ('ab-tuberculose', 'etionamida', 'variable', 'Segunda linha; tuberculose resistente.', 'Second line; drug-resistant tuberculosis.', 'dailymed-label'),
  ('ab-tuberculose', 'protionamida', 'variable', 'Segunda linha; tuberculose resistente.', 'Second line; drug-resistant tuberculosis.', 'dailymed-label'),
  ('ab-tuberculose', 'cicloserina', 'variable', 'Segunda linha; tuberculose resistente.', 'Second line; drug-resistant tuberculosis.', 'dailymed-label'),
  ('ab-tuberculose', 'terizidona', 'variable', 'Segunda linha; tuberculose resistente.', 'Second line; drug-resistant tuberculosis.', 'dailymed-label'),
  ('ab-tuberculose', 'clofazimina', 'variable', 'Tuberculose resistente.', 'Drug-resistant tuberculosis.', 'dailymed-label'),
  ('ab-tuberculose', 'capreomicina', 'variable', 'Segunda linha; tuberculose resistente.', 'Second line; drug-resistant tuberculosis.', 'dailymed-label'),
  ('ab-tuberculose', 'amoxicilina', 'ineffective', 'Sem atividade em M. tuberculosis.', 'No activity against M. tuberculosis.', 'eucast-2026'),
  ('ab-tuberculose', 'azitromicina', 'ineffective', 'Sem atividade fiável.', 'No reliable activity.', 'eucast-2026'),
  ('ab-tuberculose', 'metronidazol', 'ineffective', 'Sem atividade.', 'No activity.', 'eucast-2026'),
  ('ab-tuberculose', 'doxiciclina', 'ineffective', 'Sem atividade.', 'No activity.', 'eucast-2026'),
  ('ab-tuberculose', 'vancomicina', 'ineffective', 'Sem atividade.', 'No activity.', 'eucast-2026'),

  -- Antibacterianos na gravidez
  ('ab-gravidez', 'amoxicilina', 'recommended', 'Segura; penicilina de escolha.', 'Safe; penicillin of choice.', 'dailymed-label'),
  ('ab-gravidez', 'amoxicilina-acido-clavulanico', 'recommended', 'Segura; usar se indicada.', 'Safe; use if indicated.', 'dailymed-label'),
  ('ab-gravidez', 'ampicilina', 'recommended', 'Segura.', 'Safe.', 'dailymed-label'),
  ('ab-gravidez', 'benzilpenicilina-benzatina', 'recommended', 'Segura; tratamento da sífilis na gravidez.', 'Safe; treatment of syphilis in pregnancy.', 'dailymed-label'),
  ('ab-gravidez', 'cefalexina', 'recommended', 'Cefalosporina de escolha; segura.', 'Cephalosporin of choice; safe.', 'dailymed-label'),
  ('ab-gravidez', 'cefuroxima', 'recommended', 'Segura.', 'Safe.', 'dailymed-label'),
  ('ab-gravidez', 'ceftriaxona', 'recommended', 'Segura.', 'Safe.', 'dailymed-label'),
  ('ab-gravidez', 'azitromicina', 'recommended', 'Segura; preferida para clamídia na gravidez.', 'Safe; preferred for chlamydia in pregnancy.', 'dailymed-label'),
  ('ab-gravidez', 'eritromicina', 'recommended', 'Segura; menos tolerada.', 'Safe; less well tolerated.', 'dailymed-label'),
  ('ab-gravidez', 'clindamicina', 'active', 'Usar se indicada; dados favoráveis.', 'Use if indicated; favourable data.', 'dailymed-label'),
  ('ab-gravidez', 'fosfomicina', 'recommended', 'Opção em ITU; dados favoráveis.', 'UTI option; favourable data.', 'dailymed-label'),
  ('ab-gravidez', 'nitrofurantoina', 'active', 'Cautela no fim da gravidez; evitar se favismo.', 'Caution near term; avoid if favism.', 'dailymed-label'),
  ('ab-gravidez', 'metronidazol', 'variable', 'Evitar no 1.º trimestre se possível.', 'Avoid in the 1st trimester if possible.', 'dailymed-label'),
  ('ab-gravidez', 'vancomicina', 'active', 'Usar se necessário; dados limitados.', 'Use if needed; limited data.', 'dailymed-label'),
  ('ab-gravidez', 'linezolida', 'variable', 'Dados limitados.', 'Limited data.', 'dailymed-label'),
  ('ab-gravidez', 'gentamicina', 'variable', 'Risco fetal; usar só se indicado.', 'Fetal risk; use only if indicated.', 'dailymed-label'),
  ('ab-gravidez', 'ciprofloxacina', 'variable', 'Evitar; usar só se não houver alternativa.', 'Avoid; use only if no alternative.', 'dailymed-label'),
  ('ab-gravidez', 'levofloxacina', 'variable', 'Evitar.', 'Avoid.', 'dailymed-label'),
  ('ab-gravidez', 'pirazinamida', 'variable', 'Dados limitados.', 'Limited data.', 'dailymed-label'),
  ('ab-gravidez', 'mupirocina', 'variable', 'Tópica; absorção mínima.', 'Topical; minimal absorption.', 'dailymed-label'),
  ('ab-gravidez', 'rifampicina', 'recommended', 'Segura; usar se indicada (tuberculose).', 'Safe; use if indicated (tuberculosis).', 'dailymed-label'),
  ('ab-gravidez', 'isoniazida', 'recommended', 'Segura; suplementar piridoxina.', 'Safe; give pyridoxine supplementation.', 'dailymed-label'),
  ('ab-gravidez', 'etambutol', 'recommended', 'Segura.', 'Safe.', 'dailymed-label'),
  ('ab-gravidez', 'cotrimoxazol', 'ineffective', 'Evitar no 1.º trimestre e no fim da gravidez.', 'Avoid in the 1st trimester and near term.', 'dailymed-label'),
  ('ab-gravidez', 'doxiciclina', 'ineffective', 'Contraindicada: afeta ossos e dentes do feto.', 'Contraindicated: affects fetal bones and teeth.', 'dailymed-label'),
  ('ab-gravidez', 'tetraciclina', 'ineffective', 'Contraindicada.', 'Contraindicated.', 'dailymed-label'),
  ('ab-gravidez', 'minociclina', 'ineffective', 'Contraindicada.', 'Contraindicated.', 'dailymed-label'),
  ('ab-gravidez', 'moxifloxacina', 'ineffective', 'Contraindicada na gravidez.', 'Contraindicated in pregnancy.', 'dailymed-label'),
  ('ab-gravidez', 'amicacina', 'ineffective', 'Contraindicada: ototoxicidade fetal.', 'Contraindicated: fetal ototoxicity.', 'dailymed-label'),
  ('ab-gravidez', 'tobramicina', 'ineffective', 'Contraindicada: ototoxicidade fetal.', 'Contraindicated: fetal ototoxicity.', 'dailymed-label'),
  ('ab-gravidez', 'claritromicina', 'ineffective', 'Evitar; dados de segurança limitados.', 'Avoid; limited safety data.', 'dailymed-label')
)
INSERT INTO public.comparison_coverage
  (target_id, drug_id, level, note_pt, note_en, source_id, source_locator, off_label, status, reviewed_at, next_review_at, is_archived)
SELECT
  t.id, d.id, c.level, c.note_pt, c.note_en, s.id,
  CASE c.source_slug
    WHEN 'eucast-2026' THEN 'EUCAST breakpoints 2026'
    WHEN 'idsa-cap-2019' THEN 'IDSA/ATS CAP 2019 — recomendações terapêuticas'
    WHEN 'idsa-mrsa-2011' THEN 'IDSA MRSA 2011 — recomendações terapêuticas'
    WHEN 'idsa-amr-gn-2025' THEN 'IDSA AMR Gram-negative 2025'
    WHEN 'idsa-sti-2021' THEN 'CDC/IDSA STI 2021 — esquemas recomendados'
    WHEN 'dailymed-label' THEN 'DailyMed — rotulo aprovado, secção de indicações'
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
-- 4. Histórico inicial (auditoria)
-- ============================================================
INSERT INTO public.comparison_coverage_history (coverage_id, action, after, reason)
SELECT cc.id, 'published', to_jsonb(cc), 'seed 318'
FROM public.comparison_coverage cc
JOIN public.comparison_targets t ON t.id = cc.target_id
JOIN public.comparison_groups g ON g.id = t.group_id AND g.slug = 'antibacterianos'
WHERE cc.status = 'published' AND cc.is_archived = false
  AND NOT EXISTS (
    SELECT 1 FROM public.comparison_coverage_history h WHERE h.coverage_id = cc.id
  );
