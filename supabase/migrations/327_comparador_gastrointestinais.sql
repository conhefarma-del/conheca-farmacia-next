-- 327: Comparador — nova classe "Gastrointestinais" (ATC A02 na base)
-- Grupo kind 'class' + 8 alvos + cobertura dos 15 fármacos ativos da classe.
-- Fontes: apenas já estabelecida — dailymed-label (rótulos aprovados).

-- ============================================================
-- 1. Grupo por classe terapêutica
-- ============================================================
INSERT INTO public.comparison_groups (slug, name_pt, name_en, kind, scope_class, sort_order, status)
VALUES
  ('gastrointestinais', 'Gastrointestinais', 'Gastrointestinal drugs', 'class', 'Gastrointestinais', 180, 'published')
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
  ('gastrointestinais', 'gi-drge', 'Refluxo gastroesofágico e úlcera péptica', 'Gastro-oesophageal reflux and peptic ulcer', '', '', 10, false),
  ('gastrointestinais', 'gi-nauseaes', 'Náuseas e vómitos', 'Nausea and vomiting', '', '', 20, false),
  ('gastrointestinais', 'gi-espasmo', 'Espasmo e dor abdominal', 'Abdominal spasm and pain', '', '', 30, false),
  ('gastrointestinais', 'gi-diarr', 'Diarreia aguda', 'Acute diarrhoea', '', '', 40, false),
  ('gastrointestinais', 'gi-dii', 'Doença inflamatória intestinal', 'Inflammatory bowel disease', 'Colite ulcerosa e doença de Crohn', 'Ulcerative colitis and Crohn disease', 50, false),
  ('gastrointestinais', 'gi-colestase', 'Colestase e litíase biliar', 'Cholestasis and gallstones', '', '', 60, false),
  ('gastrointestinais', 'gi-obesidade', 'Obesidade', 'Obesity', '', '', 70, false),
  ('gastrointestinais', 'gi-gravidez', 'Gravidez e amamentação', 'Pregnancy and breastfeeding', '', '', 80, true)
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
-- 3. Cobertura — Gastrointestinais
-- ============================================================
WITH cells(target_slug, drug_slug, level, note_pt, note_en, source_slug) AS (
  VALUES
  -- Refluxo gastroesofágico e úlcera péptica
  ('gi-drge', 'omeprazol', 'recommended', 'Inibidor da bomba de protões de primeira linha.', 'First-line proton pump inhibitor.', 'dailymed-label'),
  ('gi-drge', 'famotidina', 'active', 'Antagonista H2 eficaz; menos interações que cimetidina.', 'Effective H2 antagonist; fewer interactions than cimetidine.', 'dailymed-label'),
  ('gi-drge', 'cimetidina', 'active', 'Antagonista H2; muitas interações enzimáticas.', 'H2 antagonist; multiple enzyme interactions.', 'dailymed-label'),
  ('gi-drge', 'antiacidos', 'active', 'Alívio sintomático do refluxo e dispepsia; interage com outros fármacos.', 'Symptomatic relief of reflux and dyspepsia; interacts with other drugs.', 'dailymed-label'),
  ('gi-drge', 'sucralfato', 'active', 'Protetor da mucosa; útil em úlcera e refluxo.', 'Mucosal protectant; useful in ulcer and reflux.', 'dailymed-label'),
  -- Náuseas e vómitos
  ('gi-nauseaes', 'metoclopramida', 'recommended', 'Procinético e antiemético; primeira linha em náuseas.', 'Prokinetic and antiemetic; first line for nausea.', 'dailymed-label'),
  ('gi-nauseaes', 'ondansetron', 'recommended', 'Antiemético de primeira linha em vómitos induzidos por quimioterapia e pós-operatórios.', 'First-line antiemetic for chemotherapy-induced and postoperative vomiting.', 'dailymed-label'),
  ('gi-nauseaes', 'domperidona', 'active', 'Procinético e antiemético; vigiar QT.', 'Prokinetic and antiemetic; monitor QT.', 'dailymed-label'),
  -- Espasmo e dor abdominal
  ('gi-espasmo', 'butilbrometo_hioscina', 'recommended', 'Antiespasmódico de primeira linha na cólica abdominal.', 'First-line antispasmodic in abdominal colic.', 'dailymed-label'),
  -- Diarreia aguda
  ('gi-diarr', 'loperamida', 'recommended', 'Antidiarreico de primeira linha na diarreia aguda sem sangue ou febre.', 'First-line antidiarrhoeal in acute diarrhoea without blood or fever.', 'dailymed-label'),
  -- Doença inflamatória intestinal
  ('gi-dii', 'mesalazina', 'recommended', 'Fármaco de escolha na colite ulcerosa leve a moderada.', 'Drug of choice in mild to moderate ulcerative colitis.', 'dailymed-label'),
  ('gi-dii', 'sulfassalazina', 'active', 'Fármaco de escolha na colite ulcerosa leve; teratogenicidade evitada com folato.', 'Drug of choice in mild ulcerative colitis; teratogenicity avoided with folate.', 'dailymed-label'),
  -- Colestase e litíase biliar
  ('gi-colestase', 'acido_ursodesoxicolico', 'recommended', 'Colestase hepática e litíase biliar; melhora a dissolução de cálculos.', 'Hepatic cholestasis and gallstones; improves stone dissolution.', 'dailymed-label'),
  ('gi-colestase', 'colestiramina', 'active', 'Resina sequestrante de ácidos biliares; diarreia e obstipação.', 'Bile acid sequestrant; diarrhoea and constipation.', 'dailymed-label'),
  -- Obesidade
  ('gi-obesidade', 'orlistat', 'recommended', 'Inibidor da lipase gastrointestinal; perda de peso modesta.', 'Gastrointestinal lipase inhibitor; modest weight loss.', 'dailymed-label'),
  -- Gravidez e amamentação
  ('gi-gravidez', 'omeprazol', 'active', 'Opção na gravidez, se necessário.', 'An option in pregnancy, if needed.', 'dailymed-label'),
  ('gi-gravidez', 'famotidina', 'active', 'Opção na gravidez, se necessário.', 'An option in pregnancy, if needed.', 'dailymed-label'),
  ('gi-gravidez', 'cimetidina', 'active', 'Opção na gravidez, se necessário.', 'An option in pregnancy, if needed.', 'dailymed-label'),
  ('gi-gravidez', 'antiacidos', 'active', 'Opção sintomática na gravidez.', 'Symptomatic option in pregnancy.', 'dailymed-label'),
  ('gi-gravidez', 'sucralfato', 'active', 'Não é absorvido; opção na gravidez.', 'Not absorbed; an option in pregnancy.', 'dailymed-label'),
  ('gi-gravidez', 'metoclopramida', 'variable', 'Opção na náusea da gravidez; usar dose mínima.', 'An option for nausea in pregnancy; use the lowest dose.', 'dailymed-label'),
  ('gi-gravidez', 'ondansetron', 'variable', 'Dados limitados; usar apenas se necessário.', 'Limited data; use only if needed.', 'dailymed-label'),
  ('gi-gravidez', 'domperidona', 'variable', 'Dados limitados; usar apenas se necessário.', 'Limited data; use only if needed.', 'dailymed-label'),
  ('gi-gravidez', 'butilbrometo_hioscina', 'variable', 'Dados limitados; evitar no 1.º trimestre.', 'Limited data; avoid in the 1st trimester.', 'dailymed-label'),
  ('gi-gravidez', 'loperamida', 'variable', 'Dados limitados; evitar se possível.', 'Limited data; avoid if possible.', 'dailymed-label'),
  ('gi-gravidez', 'mesalazina', 'active', 'Opção na gravidez; manter o tratamento.', 'An option in pregnancy; continue treatment.', 'dailymed-label'),
  ('gi-gravidez', 'sulfassalazina', 'variable', 'Pode usar-se com suplemento de ácido fólico.', 'May be used with folic acid supplementation.', 'dailymed-label'),
  ('gi-gravidez', 'acido_ursodesoxicolico', 'active', 'Opção na colestase da gravidez.', 'An option in cholestasis of pregnancy.', 'dailymed-label'),
  ('gi-gravidez', 'colestiramina', 'variable', 'Pode usar-se; pode reduzir absorção de vitaminas.', 'May be used; may reduce vitamin absorption.', 'dailymed-label'),
  ('gi-gravidez', 'orlistat', 'ineffective', 'Contraindicado na gravidez.', 'Contraindicated in pregnancy.', 'dailymed-label')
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
SELECT cc.id, 'published', to_jsonb(cc), 'seed 327'
FROM public.comparison_coverage cc
JOIN public.comparison_targets t ON t.id = cc.target_id
JOIN public.comparison_groups g ON g.id = t.group_id
WHERE g.slug = 'gastrointestinais'
  AND cc.status = 'published' AND cc.is_archived = false
  AND NOT EXISTS (
    SELECT 1 FROM public.comparison_coverage_history h WHERE h.coverage_id = cc.id
  );
