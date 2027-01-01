-- 334: Comparador — nova classe "Anestésicos" (ATC N01 na base)
-- Grupo kind 'class' + 5 alvos + cobertura dos 9 fármacos ativos da classe.
-- Fontes: DailyMed (rótulos FDA, com setid por célula) e openFDA drug/label
-- como confirmação da mesma indicação. Nenhuma fonte foi criada sem base
-- no plano (docs/plano_fontes_dados_comparador.md, secção 3.3).

-- ============================================================
-- 1. Fonte de confirmação openFDA (prevista no plano)
-- ============================================================
INSERT INTO public.comparison_sources
  (slug, name, source_type, url, jurisdiction, source_date, accessed_at, snapshot, snapshot_hash, is_public, status)
VALUES
  ('openfda-label', 'openFDA — Drug Label API (FDA)', 'label', 'https://api.fda.gov/drug/label.json', 'US', '2027-01-01', '2027-01-01',
   'Rotulos aprovados pela FDA via openFDA drug/label: indicacoes e contraindicacoes. Usado para confirmar o rotulo DailyMed.',
   md5('Rotulos aprovados pela FDA via openFDA drug/label: indicacoes e contraindicacoes. Usado para confirmar o rotulo DailyMed.'),
   true, 'published')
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
-- 2. Grupo por classe terapêutica
-- ============================================================
INSERT INTO public.comparison_groups (slug, name_pt, name_en, kind, scope_class, sort_order, status)
VALUES
  ('anestesicos', 'Anestésicos', 'Anaesthetics', 'class', 'Anestésicos', 250, 'published')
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
  ('anestesicos', 'ae-geral', 'Anestesia geral e sedação', 'General anaesthesia and sedation', '', '', 10, false),
  ('anestesicos', 'ae-regional', 'Anestesia local e regional', 'Local and regional anaesthesia', '', '', 20, false),
  ('anestesicos', 'ae-bloqueio-neuromuscular', 'Relaxamento muscular e intubação', 'Muscle relaxation and intubation', '', '', 30, false),
  ('anestesicos', 'ae-bradicardia', 'Bradicardia e bloqueio muscarínico', 'Bradycardia and muscarinic blockade', '', '', 40, false),
  ('anestesicos', 'ae-gravidez', 'Gravidez e amamentação', 'Pregnancy and breastfeeding', '', '', 50, true)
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
-- 4. Cobertura — Anestésicos
-- ============================================================
WITH cells(target_slug, drug_slug, level, note_pt, note_en, source_slug) AS (
  VALUES
  -- Anestesia geral e sedação
  ('ae-geral', 'propofol', 'recommended', 'Indicado para indução e manutenção da anestesia geral, sedação em MAC, sedação com anestesia regional e sedação em cuidados intensivos em adultos.', 'Indicated for induction and maintenance of general anaesthesia, MAC sedation, sedation with regional anaesthesia and ICU sedation in adults.', 'dailymed-label'),
  ('ae-geral', 'cetamina', 'recommended', 'Indicado como anestésico único em procedimentos que não exigem relaxamento muscular, na indução da anestesia geral e como adjuvante de outros anestésicos.', 'Indicated as sole anaesthetic for procedures not requiring muscle relaxation, for induction of general anaesthesia and as a supplement to other anaesthetics.', 'dailymed-label'),
  ('ae-geral', 'midazolam', 'active', 'Indicado em sedação pré-operatória, indução da anestesia geral e sedação de doentes intubados em cuidados intensivos.', 'Indicated for preoperative sedation, induction of general anaesthesia and sedation of intubated patients in intensive care.', 'dailymed-label'),
  -- Anestesia local e regional
  ('ae-regional', 'bupivacaina', 'recommended', 'Indicado para anestesia ou analgesia local/regional em cirurgia, procedimentos dentários, diagnósticos e terapêuticos e obstetrícia; contraindicado em bloqueio paracervical obstétrico e anestesia regional intravenosa (Bier).', 'Indicated for local or regional anaesthesia or analgesia in surgery, dental, diagnostic and therapeutic procedures and obstetrics; contraindicated in obstetric paracervical block and intravenous regional anaesthesia (Bier block).', 'dailymed-label'),
  ('ae-regional', 'lidocaina', 'recommended', 'Indicado em adultos e crianças para anestesia ou analgesia local/regional em cirurgia, procedimentos dentários, diagnósticos e terapêuticos e obstetrícia.', 'Indicated in adults and children for local or regional anaesthesia or analgesia in surgery, dental, diagnostic and therapeutic procedures and obstetrics.', 'dailymed-label'),
  ('ae-regional', 'tetracaina', 'active', 'Indicado em procedimentos que exigem anestesia tópica oftálmica rápida e de curta duração.', 'Indicated for procedures requiring rapid and short-acting topical ophthalmic anaesthesia.', 'dailymed-label'),
  -- Relaxamento muscular e intubação
  ('ae-bloqueio-neuromuscular', 'suxametonio', 'recommended', 'Adjuvante da anestesia geral; facilita a intubação traqueal e fornece relaxamento muscular em cirurgia ou ventilação mecânica.', 'Adjunct to general anaesthesia; facilitates tracheal intubation and provides skeletal muscle relaxation during surgery or mechanical ventilation.', 'dailymed-label'),
  ('ae-bloqueio-neuromuscular', 'vecuronio', 'recommended', 'Adjuvante da anestesia geral; facilita a intubação endotraqueal e fornece relaxamento muscular em cirurgia ou ventilação mecânica.', 'Adjunct to general anaesthesia; facilitates endotracheal intubation and provides skeletal muscle relaxation during surgery or mechanical ventilation.', 'dailymed-label'),
  -- Bradicardia e bloqueio muscarínico
  ('ae-bradicardia', 'atropina', 'recommended', 'Bloqueio temporário de efeitos muscarínicos graves ou com risco de vida: antissialagogo, antivagal, antídoto em intoxicação por organofosforados, carbamatos ou cogumelos muscarínicos, e bradicardia sintomática.', 'Temporary blockade of severe or life-threatening muscarinic effects: antisialagogue, antivagal agent, antidote for organophosphorus, carbamate or muscarinic mushroom poisoning, and symptomatic bradycardia.', 'dailymed-label'),
  -- Gravidez e amamentação
  ('ae-gravidez', 'propofol', 'active', 'Dados de décadas de uso em grávidas não identificam risco de malformações; há relatos de depressão neonatal no parto.', 'Decades of use in pregnant women have not identified a risk of malformations; neonatal depression has been reported at delivery.', 'dailymed-label'),
  ('ae-gravidez', 'cetamina', 'variable', 'Sem estudos adequados em grávidas; estudos animais mostram atraso do desenvolvimento e reabsorções fetais.', 'No adequate studies in pregnant women; animal studies show developmental delay and fetal resorptions.', 'dailymed-label'),
  ('ae-gravidez', 'midazolam', 'variable', 'Uso no fim da gravidez pode causar sedação e sintomas de abstinência no recém-nascido.', 'Use late in pregnancy can cause sedation and withdrawal symptoms in the newborn.', 'dailymed-label'),
  ('ae-gravidez', 'bupivacaina', 'active', 'Concentrações de 0,25% e 0,5% são indicadas para anestesia obstétrica; contraindicado em bloqueio paracervical obstétrico.', 'The 0.25% and 0.5% concentrations are indicated for obstetric anaesthesia; contraindicated in obstetric paracervical block.', 'dailymed-label'),
  ('ae-gravidez', 'lidocaina', 'active', 'Dados publicados e décadas de uso em grávidas não identificam risco de malformações, aborto ou outros resultados adversos.', 'Published data and decades of use in pregnant women have not identified a risk of malformations, miscarriage or other adverse outcomes.', 'dailymed-label'),
  ('ae-gravidez', 'suxametonio', 'active', 'Dados publicados não identificam risco de malformações; usado frequentemente na cesariana; risco de apneia prolongada no recém-nascido.', 'Published data have not identified a risk of malformations; commonly used during caesarean section; risk of prolonged apnoea in the newborn.', 'dailymed-label'),
  ('ae-gravidez', 'tetracaina', 'variable', 'Sem estudos adequados em grávidas; dados de toxicidade reprodutiva não publicados.', 'No adequate studies in pregnant women; reproductive toxicity data not published.', 'dailymed-label'),
  ('ae-gravidez', 'vecuronio', 'variable', 'Sem estudos animais nem dados que afastem dano fetal; usar apenas se claramente necessário.', 'No animal studies and no data excluding fetal harm; give only if clearly needed.', 'dailymed-label')
)
INSERT INTO public.comparison_coverage
  (target_id, drug_id, level, note_pt, note_en, source_id, source_locator, off_label, status, reviewed_at, next_review_at, is_archived)
SELECT
  t.id, d.id, c.level, c.note_pt, c.note_en, s.id,
  'DailyMed — rotulo aprovado (setid ' ||
  CASE c.drug_slug
    WHEN 'propofol' THEN '76ae0147-53ad-4192-a400-c5d1760123d0'
    WHEN 'cetamina' THEN '549d6ed3-3c9b-4ea2-8aaf-f61d43e04602'
    WHEN 'midazolam' THEN '880cac48-5c0f-49a9-8aef-3c9770bf5d84'
    WHEN 'suxametonio' THEN '30f58922-3c74-4813-ace0-fcd2024acd09'
    WHEN 'vecuronio' THEN 'dceeec01-2910-4489-8d70-9c0c711d17ab'
    WHEN 'atropina' THEN '6acb3f07-9e32-4ad0-8336-e2f33d55b127'
    WHEN 'tetracaina' THEN 'f12d5944-0d6c-43ff-89fd-e0b5669e9b4a'
    WHEN 'bupivacaina' THEN '100201ad-6e4d-4e91-8b5c-621d0bf0dcc2'
    WHEN 'lidocaina' THEN '3b2dd84e-cee8-4e58-d494-395a65a353a0'
    ELSE ''
  END || '); confirmado em openFDA drug/label',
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
SELECT cc.id, 'published', to_jsonb(cc), 'seed 334'
FROM public.comparison_coverage cc
JOIN public.comparison_targets t ON t.id = cc.target_id
JOIN public.comparison_groups g ON g.id = t.group_id
WHERE g.slug = 'anestesicos'
  AND cc.status = 'published' AND cc.is_archived = false
  AND NOT EXISTS (
    SELECT 1 FROM public.comparison_coverage_history h WHERE h.coverage_id = cc.id
  );
