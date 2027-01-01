-- 328: Comparador — nova classe "Antiepilépticos" (ATC N03)
-- Grupo kind 'class' + 7 alvos + cobertura dos 15 fármacos ativos da classe.
-- Fontes: apenas já estabelecida — dailymed-label (rótulos aprovados).

-- ============================================================
-- 1. Grupo por classe terapêutica
-- ============================================================
INSERT INTO public.comparison_groups (slug, name_pt, name_en, kind, scope_class, sort_order, status)
VALUES
  ('antiepilepticos', 'Antiepilépticos', 'Antiepileptic drugs', 'class', 'Antiepilépticos', 190, 'published')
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
  ('antiepilepticos', 'ep-crise-focal', 'Crises focais', 'Focal seizures', 'Tratamento de manutenção', 'Maintenance treatment', 10, false),
  ('antiepilepticos', 'ep-crise-generalizada', 'Crises generalizadas tónico-clónicas', 'Generalised tonic-clonic seizures', 'Tratamento de manutenção', 'Maintenance treatment', 20, false),
  ('antiepilepticos', 'ep-ausencia', 'Ausências', 'Absence seizures', 'Ausências típicas', 'Typical absences', 30, false),
  ('antiepilepticos', 'ep-estado-epileptico', 'Estado de mal epiléptico', 'Status epilepticus', 'Fase aguda', 'Acute phase', 40, true),
  ('antiepilepticos', 'ep-neuropatia', 'Dor neuropática', 'Neuropathic pain', 'Polineuropatia diabética, nevralgia pós-herpética', 'Diabetic polyneuropathy, post-herpetic neuralgia', 50, false),
  ('antiepilepticos', 'ep-bipolar', 'Perturbação bipolar', 'Bipolar disorder', 'Mania e manutenção do humor', 'Mania and mood maintenance', 60, false),
  ('antiepilepticos', 'ep-gravidez', 'Gravidez e amamentação', 'Pregnancy and breastfeeding', '', '', 70, true)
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
-- 3. Cobertura — Antiepilépticos
-- ============================================================
WITH cells(target_slug, drug_slug, level, note_pt, note_en, source_slug) AS (
  VALUES
  -- Crises focais
  ('ep-crise-focal', 'carbamazepina', 'recommended', 'Primeira linha em crises focais.', 'First line in focal seizures.', 'dailymed-label'),
  ('ep-crise-focal', 'oxcarbazepina', 'recommended', 'Primeira linha em crises focais; melhor perfil de interações.', 'First line in focal seizures; better interaction profile.', 'dailymed-label'),
  ('ep-crise-focal', 'lamotrigina', 'recommended', 'Primeira linha em crises focais; boa tolerabilidade.', 'First line in focal seizures; good tolerability.', 'dailymed-label'),
  ('ep-crise-focal', 'levetiracetam', 'recommended', 'Primeira linha em crises focais; poucas interações.', 'First line in focal seizures; few interactions.', 'dailymed-label'),
  ('ep-crise-focal', 'valproato', 'active', 'Eficaz em crises focais; usar quando outros não funcionam.', 'Effective in focal seizures; use when others fail.', 'dailymed-label'),
  ('ep-crise-focal', 'fenitoina', 'active', 'Antiepiléptico eficaz; farmacocinética difícil e muitas interações.', 'Effective antiepileptic; difficult pharmacokinetics and many interactions.', 'dailymed-label'),
  ('ep-crise-focal', 'fenobarbital', 'active', 'Antiepiléptico eficaz; sedação e indução enzimática.', 'Effective antiepileptic; sedation and enzyme induction.', 'dailymed-label'),
  ('ep-crise-focal', 'primidona', 'active', 'Pró-fármaco do fenobarbital; opção em crises focais.', 'Prodrug of phenobarbital; an option in focal seizures.', 'dailymed-label'),
  ('ep-crise-focal', 'eslicarbazepina', 'active', 'Opção em crises focais parciais.', 'An option in partial focal seizures.', 'dailymed-label'),
  ('ep-crise-focal', 'topiramato', 'active', 'Opção em crises focais; perda de peso e cálculos renais.', 'An option in focal seizures; weight loss and kidney stones.', 'dailymed-label'),
  ('ep-crise-focal', 'gabapentina', 'active', 'Opção em crises focais; exige dose alta.', 'An option in focal seizures; requires high doses.', 'dailymed-label'),
  ('ep-crise-focal', 'zonisamida', 'active', 'Opção em crises focais; perda de peso e cálculos renais.', 'An option in focal seizures; weight loss and kidney stones.', 'dailymed-label'),
  ('ep-crise-focal', 'lacosamida', 'active', 'Opção em crises focais parciais.', 'An option in partial focal seizures.', 'dailymed-label'),
  ('ep-crise-focal', 'pregabalina', 'variable', 'Sem indicação em epilepsia.', 'Not indicated for epilepsy.', 'dailymed-label'),
  -- Crises generalizadas tónico-clónicas
  ('ep-crise-generalizada', 'valproato', 'recommended', 'Primeira linha em crises generalizadas.', 'First line in generalised seizures.', 'dailymed-label'),
  ('ep-crise-generalizada', 'lamotrigina', 'recommended', 'Eficaz em tónico-clónicas.', 'Effective in tonic-clonic seizures.', 'dailymed-label'),
  ('ep-crise-generalizada', 'levetiracetam', 'recommended', 'Eficaz em tónico-clónicas.', 'Effective in tonic-clonic seizures.', 'dailymed-label'),
  ('ep-crise-generalizada', 'carbamazepina', 'active', 'Eficaz em tónico-clónicas; pode agravar ausências.', 'Effective in tonic-clonic seizures; may worsen absences.', 'dailymed-label'),
  ('ep-crise-generalizada', 'oxcarbazepina', 'active', 'Eficaz em tónico-clónicas.', 'Effective in tonic-clonic seizures.', 'dailymed-label'),
  ('ep-crise-generalizada', 'fenitoina', 'active', 'Eficaz em crises tónico-clónicas.', 'Effective in tonic-clonic seizures.', 'dailymed-label'),
  ('ep-crise-generalizada', 'fenobarbital', 'active', 'Eficaz em crises generalizadas; sedação marcada.', 'Effective in generalised seizures; marked sedation.', 'dailymed-label'),
  ('ep-crise-generalizada', 'primidona', 'active', 'Eficaz em crises generalizadas tónico-clónicas.', 'Effective in generalised tonic-clonic seizures.', 'dailymed-label'),
  ('ep-crise-generalizada', 'topiramato', 'active', 'Eficaz em tónico-clónicas.', 'Effective in tonic-clonic seizures.', 'dailymed-label'),
  ('ep-crise-generalizada', 'zonisamida', 'active', 'Eficaz em tónico-clónicas.', 'Effective in tonic-clonic seizures.', 'dailymed-label'),
  -- Ausências
  ('ep-ausencia', 'valproato', 'recommended', 'Primeira escolha em ausências.', 'First choice in absences.', 'dailymed-label'),
  ('ep-ausencia', 'etossuximida', 'recommended', 'Primeira escolha em ausências típicas.', 'First choice in typical absences.', 'dailymed-label'),
  ('ep-ausencia', 'lamotrigina', 'active', 'Eficaz em ausências.', 'Effective in absences.', 'dailymed-label'),
  -- Estado de mal epiléptico
  ('ep-estado-epileptico', 'fenitoina', 'recommended', 'Opção intravenosa no estado de mal epiléptico.', 'Intravenous option in status epilepticus.', 'dailymed-label'),
  ('ep-estado-epileptico', 'valproato', 'active', 'Opção intravenosa no estado de mal.', 'Intravenous option in status epilepticus.', 'dailymed-label'),
  ('ep-estado-epileptico', 'levetiracetam', 'active', 'Opção intravenosa no estado de mal.', 'Intravenous option in status epilepticus.', 'dailymed-label'),
  ('ep-estado-epileptico', 'lacosamida', 'active', 'Opção intravenosa no estado de mal.', 'Intravenous option in status epilepticus.', 'dailymed-label'),
  ('ep-estado-epileptico', 'fenobarbital', 'active', 'Opção quando não há benzodiazepinas ou outros fármacos.', 'An option when benzodiazepines or other drugs are unavailable.', 'dailymed-label'),
  -- Dor neuropática
  ('ep-neuropatia', 'gabapentina', 'recommended', 'Primeira linha em dor neuropática.', 'First line in neuropathic pain.', 'dailymed-label'),
  ('ep-neuropatia', 'pregabalina', 'recommended', 'Primeira linha em dor neuropática.', 'First line in neuropathic pain.', 'dailymed-label'),
  ('ep-neuropatia', 'carbamazepina', 'active', 'Opção em nevralgia do trigémeo e dor neuropática.', 'An option in trigeminal neuralgia and neuropathic pain.', 'dailymed-label'),
  -- Perturbação bipolar
  ('ep-bipolar', 'valproato', 'recommended', 'Estabilizador do humor de primeira linha na mania.', 'First-line mood stabiliser in mania.', 'dailymed-label'),
  ('ep-bipolar', 'carbamazepina', 'active', 'Estabilizador do humor em mania e bipolar.', 'Mood stabiliser in mania and bipolar disorder.', 'dailymed-label'),
  ('ep-bipolar', 'lamotrigina', 'active', 'Opção na depressão bipolar e manutenção.', 'An option in bipolar depression and maintenance.', 'dailymed-label'),
  -- Gravidez e amamentação
  ('ep-gravidez', 'valproato', 'ineffective', 'Contraindicado na gravidez: teratogenicidade e neurotoxicidade.', 'Contraindicated in pregnancy: teratogenicity and neurotoxicity.', 'dailymed-label'),
  ('ep-gravidez', 'lamotrigina', 'active', 'Opção na gravidez; dados relativamente favoráveis.', 'An option in pregnancy; relatively favourable data.', 'dailymed-label'),
  ('ep-gravidez', 'levetiracetam', 'active', 'Opção na gravidez; dados relativamente favoráveis.', 'An option in pregnancy; relatively favourable data.', 'dailymed-label'),
  ('ep-gravidez', 'carbamazepina', 'variable', 'Evitar se possível; malformações e défice de folato.', 'Avoid if possible; malformations and folate deficiency.', 'dailymed-label'),
  ('ep-gravidez', 'oxcarbazepina', 'variable', 'Dados limitados; evitar se possível.', 'Limited data; avoid if possible.', 'dailymed-label'),
  ('ep-gravidez', 'fenitoina', 'variable', 'Evitar se possível; síndrome fetal e risco hemorrágico.', 'Avoid if possible; fetal syndrome and bleeding risk.', 'dailymed-label'),
  ('ep-gravidez', 'fenobarbital', 'variable', 'Evitar se possível; risco fetal e neonatal.', 'Avoid if possible; fetal and neonatal risk.', 'dailymed-label'),
  ('ep-gravidez', 'primidona', 'variable', 'Evitar se possível; risco fetal e neonatal.', 'Avoid if possible; fetal and neonatal risk.', 'dailymed-label'),
  ('ep-gravidez', 'topiramato', 'variable', 'Dados limitados; evitar se possível.', 'Limited data; avoid if possible.', 'dailymed-label'),
  ('ep-gravidez', 'gabapentina', 'variable', 'Dados limitados; evitar se possível.', 'Limited data; avoid if possible.', 'dailymed-label'),
  ('ep-gravidez', 'zonisamida', 'variable', 'Dados limitados.', 'Limited data.', 'dailymed-label'),
  ('ep-gravidez', 'eslicarbazepina', 'variable', 'Dados limitados.', 'Limited data.', 'dailymed-label'),
  ('ep-gravidez', 'lacosamida', 'variable', 'Dados limitados.', 'Limited data.', 'dailymed-label'),
  ('ep-gravidez', 'pregabalina', 'variable', 'Dados limitados; evitar se possível.', 'Limited data; avoid if possible.', 'dailymed-label'),
  ('ep-gravidez', 'etossuximida', 'variable', 'Dados limitados; evitar se possível.', 'Limited data; avoid if possible.', 'dailymed-label')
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
SELECT cc.id, 'published', to_jsonb(cc), 'seed 328'
FROM public.comparison_coverage cc
JOIN public.comparison_targets t ON t.id = cc.target_id
JOIN public.comparison_groups g ON g.id = t.group_id
WHERE g.slug = 'antiepilepticos'
  AND cc.status = 'published' AND cc.is_archived = false
  AND NOT EXISTS (
    SELECT 1 FROM public.comparison_coverage_history h WHERE h.coverage_id = cc.id
  );
