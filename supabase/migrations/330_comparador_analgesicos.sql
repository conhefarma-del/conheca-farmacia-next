-- 330: Comparador — nova classe "Analgésicos" (ATC N02 na base)
-- Grupo kind 'class' + 6 alvos + cobertura dos 9 fármacos ativos da classe.
-- Fontes: apenas já estabelecida — dailymed-label (rótulos aprovados).

-- ============================================================
-- 1. Grupo por classe terapêutica
-- ============================================================
INSERT INTO public.comparison_groups (slug, name_pt, name_en, kind, scope_class, sort_order, status)
VALUES
  ('analgesicos', 'Analgésicos', 'Analgesics', 'class', 'Analgésicos', 210, 'published')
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
  ('analgesicos', 'an-dor-leve', 'Dor ligeira a moderada', 'Mild to moderate pain', '', '', 10, false),
  ('analgesicos', 'an-dor-grave', 'Dor moderada a grave', 'Moderate to severe pain', 'Opioides fortes', 'Strong opioids', 20, false),
  ('analgesicos', 'an-oncologica', 'Dor oncológica e cuidados paliativos', 'Cancer pain and palliative care', '', '', 30, false),
  ('analgesicos', 'an-tosse', 'Tosse', 'Cough', '', '', 40, false),
  ('analgesicos', 'an-dependencia', 'Dependência de opioides', 'Opioid dependence', 'Tratamento de substituição', 'Substitution treatment', 50, false),
  ('analgesicos', 'an-gravidez', 'Gravidez e amamentação', 'Pregnancy and breastfeeding', '', '', 60, true)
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
-- 3. Cobertura — Analgésicos
-- ============================================================
WITH cells(target_slug, drug_slug, level, note_pt, note_en, source_slug) AS (
  VALUES
  -- Dor ligeira a moderada
  ('an-dor-leve', 'paracetamol', 'recommended', 'Analgésico de primeira linha para dor ligeira a moderada e febre.', 'First-line analgesic for mild to moderate pain and fever.', 'dailymed-label'),
  ('an-dor-leve', 'metamizol', 'active', 'Analgésico potente; risco raro de agranulocitose.', 'Potent analgesic; rare risk of agranulocytosis.', 'dailymed-label'),
  ('an-dor-leve', 'tramadol', 'active', 'Opioide fraco para dor moderada que não responde a outros analgésicos.', 'Weak opioid for moderate pain not responding to other analgesics.', 'dailymed-label'),
  ('an-dor-leve', 'codeina', 'active', 'Opioide fraco com paracetamol; metabolizadores rápidos têm risco.', 'Weak opioid with paracetamol; ultra-rapid metabolisers are at risk.', 'dailymed-label'),
  -- Dor moderada a grave
  ('an-dor-grave', 'morfina', 'recommended', 'Opioide forte de primeira linha para dor moderada a grave.', 'First-line strong opioid for moderate to severe pain.', 'dailymed-label'),
  ('an-dor-grave', 'hidromorfona', 'active', 'Opioide forte; alternativa à morfina.', 'Strong opioid; alternative to morphine.', 'dailymed-label'),
  ('an-dor-grave', 'fentanilo', 'active', 'Opioide forte; transdérmico para dor crónica estável.', 'Strong opioid; transdermal for stable chronic pain.', 'dailymed-label'),
  ('an-dor-grave', 'metadona', 'active', 'Opioide forte; meia-vida longa e risco de QT.', 'Strong opioid; long half-life and QT risk.', 'dailymed-label'),
  ('an-dor-grave', 'buprenorfina', 'active', 'Opioide forte parcial; sublingual e transdérmico.', 'Partial strong opioid; sublingual and transdermal.', 'dailymed-label'),
  ('an-dor-grave', 'tramadol', 'active', 'Opioide fraco; usar quando paracetamol e AINE não bastam.', 'Weak opioid; use when paracetamol and NSAIDs are insufficient.', 'dailymed-label'),
  ('an-dor-grave', 'codeina', 'active', 'Opioide fraco em dor moderada.', 'Weak opioid in moderate pain.', 'dailymed-label'),
  ('an-dor-grave', 'paracetamol', 'active', 'Adjuvante em dor moderada a grave.', 'Adjunct in moderate to severe pain.', 'dailymed-label'),
  ('an-dor-grave', 'metamizol', 'active', 'Opção em dor moderada a grave; vigilância hematológica.', 'An option in moderate to severe pain; monitor blood counts.', 'dailymed-label'),
  -- Dor oncológica e cuidados paliativos
  ('an-oncologica', 'morfina', 'recommended', 'Analgésico de escolha na dor oncológica.', 'Analgesic of choice in cancer pain.', 'dailymed-label'),
  ('an-oncologica', 'fentanilo', 'recommended', 'Opção na dor oncológica; transdérmico e transmucoso.', 'An option in cancer pain; transdermal and transmucosal.', 'dailymed-label'),
  ('an-oncologica', 'hidromorfona', 'active', 'Opção na dor oncológica.', 'An option in cancer pain.', 'dailymed-label'),
  ('an-oncologica', 'metadona', 'active', 'Opção na dor oncológica, sobretudo com neuropatia.', 'An option in cancer pain, especially with neuropathy.', 'dailymed-label'),
  ('an-oncologica', 'buprenorfina', 'active', 'Opção na dor oncológica.', 'An option in cancer pain.', 'dailymed-label'),
  ('an-oncologica', 'tramadol', 'active', 'Opção em dor oncológica ligeira a moderada.', 'An option in mild to moderate cancer pain.', 'dailymed-label'),
  -- Tosse
  ('an-tosse', 'codeina', 'active', 'Antitússico em tosse seca.', 'Antitussive in dry cough.', 'dailymed-label'),
  -- Dependência de opioides
  ('an-dependencia', 'metadona', 'recommended', 'Tratamento de substituição na dependência de opioides.', 'Substitution treatment in opioid dependence.', 'dailymed-label'),
  ('an-dependencia', 'buprenorfina', 'recommended', 'Tratamento de substituição na dependência de opioides.', 'Substitution treatment in opioid dependence.', 'dailymed-label'),
  -- Gravidez e amamentação
  ('an-gravidez', 'paracetamol', 'active', 'Analgésico de escolha na gravidez; usar dose mínima.', 'Analgesic of choice in pregnancy; use the lowest dose.', 'dailymed-label'),
  ('an-gravidez', 'metamizol', 'ineffective', 'Evitar na gravidez; dados limitados e risco fetal.', 'Avoid in pregnancy; limited data and fetal risk.', 'dailymed-label'),
  ('an-gravidez', 'tramadol', 'variable', 'Dados limitados; evitar se possível.', 'Limited data; avoid if possible.', 'dailymed-label'),
  ('an-gravidez', 'codeina', 'variable', 'Evitar; risco de depressão respiratória neonatal.', 'Avoid; risk of neonatal respiratory depression.', 'dailymed-label'),
  ('an-gravidez', 'morfina', 'variable', 'Usar se necessário; risco de síndrome de abstinência neonatal.', 'Use if needed; risk of neonatal withdrawal syndrome.', 'dailymed-label'),
  ('an-gravidez', 'hidromorfona', 'variable', 'Dados limitados; usar apenas se necessário.', 'Limited data; use only if needed.', 'dailymed-label'),
  ('an-gravidez', 'fentanilo', 'variable', 'Dados limitados; evitar se possível.', 'Limited data; avoid if possible.', 'dailymed-label'),
  ('an-gravidez', 'metadona', 'active', 'Opção no tratamento de substituição na gravidez.', 'An option for substitution treatment in pregnancy.', 'dailymed-label'),
  ('an-gravidez', 'buprenorfina', 'active', 'Opção no tratamento de substituição na gravidez.', 'An option for substitution treatment in pregnancy.', 'dailymed-label')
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
SELECT cc.id, 'published', to_jsonb(cc), 'seed 330'
FROM public.comparison_coverage cc
JOIN public.comparison_targets t ON t.id = cc.target_id
JOIN public.comparison_groups g ON g.id = t.group_id
WHERE g.slug = 'analgesicos'
  AND cc.status = 'published' AND cc.is_archived = false
  AND NOT EXISTS (
    SELECT 1 FROM public.comparison_coverage_history h WHERE h.coverage_id = cc.id
  );
