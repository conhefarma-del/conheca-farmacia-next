-- 326: Comparador — nova classe "Musculoesqueléticos" (ATC M)
-- Grupo kind 'class' + 6 alvos + cobertura dos 16 fármacos ativos da classe.
-- Fontes: apenas já estabelecida — dailymed-label (rótulos aprovados).

-- ============================================================
-- 1. Grupo por classe terapêutica
-- ============================================================
INSERT INTO public.comparison_groups (slug, name_pt, name_en, kind, scope_class, sort_order, status)
VALUES
  ('musculoesqueleticos', 'Musculoesqueléticos', 'Musculoskeletal drugs', 'class', 'Musculoesqueléticos', 170, 'published')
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
  ('musculoesqueleticos', 'ms-dor-aguda', 'Dor aguda e inflamação', 'Acute pain and inflammation', 'Trauma, pós-operatório, dor musculoesquelética', 'Trauma, postoperative, musculoskeletal pain', 10, false),
  ('musculoesqueleticos', 'ms-artrite', 'Artrite e doença reumática', 'Arthritis and rheumatic disease', 'Osteoartrite, artrite reumatoide, espondilite', 'Osteoarthritis, rheumatoid arthritis, spondylitis', 20, false),
  ('musculoesqueleticos', 'ms-gota', 'Crise de gota e hiperuricemia', 'Gout flare and hyperuricaemia', '', '', 30, false),
  ('musculoesqueleticos', 'ms-osteoporose', 'Osteoporose', 'Osteoporosis', '', '', 40, false),
  ('musculoesqueleticos', 'ms-espasmo', 'Espasmo muscular', 'Muscle spasm', '', '', 50, false),
  ('musculoesqueleticos', 'ms-gravidez', 'Gravidez e amamentação', 'Pregnancy and breastfeeding', '', '', 60, true)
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
-- 3. Cobertura — Musculoesqueléticos
-- ============================================================
WITH cells(target_slug, drug_slug, level, note_pt, note_en, source_slug) AS (
  VALUES
  -- Dor aguda e inflamação
  ('ms-dor-aguda', 'ibuprofeno', 'recommended', 'AINE de escolha para dor e febre; baixo risco GI relativo.', 'NSAID of choice for pain and fever; relatively low GI risk.', 'dailymed-label'),
  ('ms-dor-aguda', 'naproxeno', 'recommended', 'AINE eficaz de longa duração.', 'Effective long-acting NSAID.', 'dailymed-label'),
  ('ms-dor-aguda', 'diclofenac', 'recommended', 'AINE eficaz para dor aguda e inflamação.', 'Effective NSAID for acute pain and inflammation.', 'dailymed-label'),
  ('ms-dor-aguda', 'indometacina', 'active', 'AINE potente; efeitos GI e no SNC frequentes.', 'Potent NSAID; frequent GI and CNS effects.', 'dailymed-label'),
  ('ms-dor-aguda', 'piroxicam', 'active', 'AINE de longa duração; risco GI e cutâneo.', 'Long-acting NSAID; GI and skin risk.', 'dailymed-label'),
  ('ms-dor-aguda', 'meloxicam', 'active', 'AINE preferido em risco GI acrescido.', 'Preferred NSAID in increased GI risk.', 'dailymed-label'),
  ('ms-dor-aguda', 'ketorolaco', 'active', 'AINE potente para dor aguda moderada a grave; uso limitado a 5 dias.', 'Potent NSAID for moderate to severe acute pain; use limited to 5 days.', 'dailymed-label'),
  ('ms-dor-aguda', 'celecoxib', 'active', 'Inibidor da COX-2; menos risco GI, mais risco cardiovascular.', 'COX-2 inhibitor; lower GI risk, higher cardiovascular risk.', 'dailymed-label'),
  ('ms-dor-aguda', 'nimesulida', 'active', 'AINE preferencial COX-2; hepatotoxicidade rara.', 'Preferential COX-2 NSAID; rare hepatotoxicity.', 'dailymed-label'),
  -- Artrite e doença reumática
  ('ms-artrite', 'ibuprofeno', 'active', 'AINE eficaz em osteoartrite e artrite reumatoide.', 'Effective NSAID in osteoarthritis and rheumatoid arthritis.', 'dailymed-label'),
  ('ms-artrite', 'naproxeno', 'active', 'AINE eficaz em osteoartrite e artrite reumatoide.', 'Effective NSAID in osteoarthritis and rheumatoid arthritis.', 'dailymed-label'),
  ('ms-artrite', 'diclofenac', 'active', 'AINE eficaz em osteoartrite e artrite reumatoide.', 'Effective NSAID in osteoarthritis and rheumatoid arthritis.', 'dailymed-label'),
  ('ms-artrite', 'indometacina', 'active', 'Usado em espondilite anquilosante e artrite; efeitos adversos frequentes.', 'Used in ankylosing spondylitis and arthritis; frequent adverse effects.', 'dailymed-label'),
  ('ms-artrite', 'piroxicam', 'active', 'AINE para osteoartrite e artrite reumatoide.', 'NSAID for osteoarthritis and rheumatoid arthritis.', 'dailymed-label'),
  ('ms-artrite', 'meloxicam', 'active', 'AINE para osteoartrite e artrite reumatoide.', 'NSAID for osteoarthritis and rheumatoid arthritis.', 'dailymed-label'),
  ('ms-artrite', 'ketorolaco', 'variable', 'Uso apenas de curta duração; não indicado em tratamento crónico.', 'Short-term use only; not indicated for chronic treatment.', 'dailymed-label'),
  ('ms-artrite', 'celecoxib', 'active', 'COX-2 para osteoartrite e artrite reumatoide em risco GI.', 'COX-2 for osteoarthritis and rheumatoid arthritis with GI risk.', 'dailymed-label'),
  ('ms-artrite', 'nimesulida', 'active', 'Opção em artrite e dor musculoesquelética.', 'An option in arthritis and musculoskeletal pain.', 'dailymed-label'),
  ('ms-artrite', 'penicilamina', 'active', 'Usada em artrite reumatoide refratária; efeitos adversos frequentes.', 'Used in refractory rheumatoid arthritis; frequent adverse effects.', 'dailymed-label'),
  -- Crise de gota e hiperuricemia
  ('ms-gota', 'colchicina', 'recommended', 'Tratamento e profilaxia da crise de gota; reduzir dose por TFG.', 'Treatment and prophylaxis of gout flares; reduce dose in renal impairment.', 'dailymed-label'),
  ('ms-gota', 'alopurinol', 'recommended', 'Redução da uricemia de primeira linha; não usar na crise.', 'First-line urate-lowering drug; do not start during a flare.', 'dailymed-label'),
  ('ms-gota', 'febuxostat', 'recommended', 'Inibidor da xantina oxidase; alternativa ou intolerância ao alopurinol.', 'Xanthine oxidase inhibitor; alternative or intolerance to allopurinol.', 'dailymed-label'),
  ('ms-gota', 'probenecida', 'active', 'Uricosúrico; adjuvante com baixa evidência.', 'Uricosuric; adjunct with limited evidence.', 'dailymed-label'),
  ('ms-gota', 'indometacina', 'active', 'Opção na crise de gota; AINE alternativo.', 'An option in gout flare; alternative NSAID.', 'dailymed-label'),
  ('ms-gota', 'ibuprofeno', 'variable', 'Alívio sintomático; não é tratamento de fundo.', 'Symptomatic relief; not a urate-lowering treatment.', 'dailymed-label'),
  -- Osteoporose
  ('ms-osteoporose', 'alendronato', 'recommended', 'Bifosfonato de primeira linha na osteoporose.', 'First-line bisphosphonate in osteoporosis.', 'dailymed-label'),
  -- Espasmo muscular
  ('ms-espasmo', 'tizanidina', 'recommended', 'Miorrelaxante de escolha; sedação e hipotensão.', 'Relaxant of choice; sedation and hypotension.', 'dailymed-label'),
  -- Gravidez e amamentação
  ('ms-gravidez', 'ibuprofeno', 'variable', 'Evitar; contraindicado no 3.º trimestre.', 'Avoid; contraindicated in the 3rd trimester.', 'dailymed-label'),
  ('ms-gravidez', 'naproxeno', 'ineffective', 'Contraindicado no 3.º trimestre; evitar.', 'Contraindicated in the 3rd trimester; avoid.', 'dailymed-label'),
  ('ms-gravidez', 'diclofenac', 'ineffective', 'Contraindicado no 3.º trimestre; evitar.', 'Contraindicated in the 3rd trimester; avoid.', 'dailymed-label'),
  ('ms-gravidez', 'indometacina', 'ineffective', 'Contraindicada no 3.º trimestre; evitar.', 'Contraindicated in the 3rd trimester; avoid.', 'dailymed-label'),
  ('ms-gravidez', 'piroxicam', 'ineffective', 'Evitar; risco fetal e no parto.', 'Avoid; fetal and delivery risk.', 'dailymed-label'),
  ('ms-gravidez', 'meloxicam', 'ineffective', 'Evitar; contraindicado no 3.º trimestre.', 'Avoid; contraindicated in the 3rd trimester.', 'dailymed-label'),
  ('ms-gravidez', 'ketorolaco', 'ineffective', 'Contraindicado; evitar na gravidez.', 'Contraindicated; avoid in pregnancy.', 'dailymed-label'),
  ('ms-gravidez', 'celecoxib', 'variable', 'Dados limitados; evitar.', 'Limited data; avoid.', 'dailymed-label'),
  ('ms-gravidez', 'nimesulida', 'ineffective', 'Contraindicada na gravidez.', 'Contraindicated in pregnancy.', 'dailymed-label'),
  ('ms-gravidez', 'penicilamina', 'ineffective', 'Contraindicada na gravidez.', 'Contraindicated in pregnancy.', 'dailymed-label'),
  ('ms-gravidez', 'tizanidina', 'variable', 'Dados limitados; evitar.', 'Limited data; avoid.', 'dailymed-label'),
  ('ms-gravidez', 'alopurinol', 'variable', 'Dados limitados; manter se necessário.', 'Limited data; continue if needed.', 'dailymed-label'),
  ('ms-gravidez', 'febuxostat', 'variable', 'Dados limitados; evitar.', 'Limited data; avoid.', 'dailymed-label'),
  ('ms-gravidez', 'probenecida', 'variable', 'Dados limitados; evitar.', 'Limited data; avoid.', 'dailymed-label'),
  ('ms-gravidez', 'colchicina', 'variable', 'Dados limitados; usar apenas se necessário.', 'Limited data; use only if needed.', 'dailymed-label'),
  ('ms-gravidez', 'alendronato', 'ineffective', 'Contraindicado na gravidez.', 'Contraindicated in pregnancy.', 'dailymed-label')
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
SELECT cc.id, 'published', to_jsonb(cc), 'seed 326'
FROM public.comparison_coverage cc
JOIN public.comparison_targets t ON t.id = cc.target_id
JOIN public.comparison_groups g ON g.id = t.group_id
WHERE g.slug = 'musculoesqueleticos'
  AND cc.status = 'published' AND cc.is_archived = false
  AND NOT EXISTS (
    SELECT 1 FROM public.comparison_coverage_history h WHERE h.coverage_id = cc.id
  );
