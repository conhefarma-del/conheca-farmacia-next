-- 324: Comparador — nova classe "Respiratórios" (ATC R03 na base)
-- Grupo kind 'class' + 7 alvos + cobertura dos 23 fármacos ativos da classe.
-- Fontes: apenas já estabelecida — dailymed-label (rótulos aprovados).

-- ============================================================
-- 1. Grupo por classe terapêutica
-- ============================================================
INSERT INTO public.comparison_groups (slug, name_pt, name_en, kind, scope_class, sort_order, status)
VALUES
  ('respiratorios', 'Respiratórios', 'Respiratory drugs', 'class', 'Respiratórios', 150, 'published')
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
  ('respiratorios', 'rs-asma', 'Asma', 'Asthma', 'Controlo de manutenção e crise', 'Maintenance control and exacerbations', 10, false),
  ('respiratorios', 'rs-dpoc', 'Doença pulmonar obstrutiva crónica', 'Chronic obstructive pulmonary disease', 'Manutenção e exacerbações', 'Maintenance and exacerbations', 20, false),
  ('respiratorios', 'rs-rinite', 'Rinite alérgica e conjuntivite alérgica', 'Allergic rhinitis and allergic conjunctivitis', '', '', 30, false),
  ('respiratorios', 'rs-congestao-nasal', 'Obstrução nasal e constipação comum', 'Nasal congestion and common cold', '', '', 40, false),
  ('respiratorios', 'rs-tosse', 'Tosse seca', 'Dry cough', '', '', 50, false),
  ('respiratorios', 'rs-sdr-neonatal', 'Síndrome de desconforto respiratório neonatal', 'Neonatal respiratory distress syndrome', 'Surfactante', 'Surfactant', 60, true),
  ('respiratorios', 'rs-gravidez', 'Gravidez e amamentação', 'Pregnancy and breastfeeding', '', '', 70, true)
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
-- 3. Cobertura — Respiratórios
-- ============================================================
WITH cells(target_slug, drug_slug, level, note_pt, note_en, source_slug) AS (
  VALUES
  -- Asma
  ('rs-asma', 'salbutamol', 'recommended', 'SABA de alívio rápido; primeira linha na crise.', 'Short-acting beta-2 agonist for rapid relief; first line in exacerbations.', 'dailymed-label'),
  ('rs-asma', 'salmeterol', 'active', 'LABA em associação com corticoide inalado; nunca em monoterapia.', 'LABA in combination with inhaled steroid; never as monotherapy.', 'dailymed-label'),
  ('rs-asma', 'formoterol', 'active', 'LABA em associação com corticoide inalado; nunca em monoterapia.', 'LABA in combination with inhaled steroid; never as monotherapy.', 'dailymed-label'),
  ('rs-asma', 'indacaterol', 'variable', 'Não indicado na asma; benefício apenas na DPOC.', 'Not indicated in asthma; benefit only in COPD.', 'dailymed-label'),
  ('rs-asma', 'beclometasona', 'recommended', 'Corticoide inalado de primeira linha na manutenção.', 'Inhaled corticosteroid, first line for maintenance.', 'dailymed-label'),
  ('rs-asma', 'budesonida', 'recommended', 'Corticoide inalado de primeira linha na manutenção.', 'Inhaled corticosteroid, first line for maintenance.', 'dailymed-label'),
  ('rs-asma', 'fluticasona', 'recommended', 'Corticoide inalado de primeira linha na manutenção.', 'Inhaled corticosteroid, first line for maintenance.', 'dailymed-label'),
  ('rs-asma', 'ipratropio', 'active', 'SAMA em associação com SABA na crise.', 'Short-acting muscarinic antagonist with a SABA in exacerbations.', 'dailymed-label'),
  ('rs-asma', 'tiotropio', 'active', 'LAMA de manutenção em asma grave não controlada.', 'Maintenance LAMA in severe uncontrolled asthma.', 'dailymed-label'),
  ('rs-asma', 'teofilina', 'variable', 'Broncodilatador oral; margem terapêutica estreita.', 'Oral bronchodilator; narrow therapeutic margin.', 'dailymed-label'),
  ('rs-asma', 'aminofilina', 'variable', 'Utilizada na crise grave; margem terapêutica estreita.', 'Used in severe exacerbations; narrow therapeutic margin.', 'dailymed-label'),
  ('rs-asma', 'montelukast', 'active', 'Antagonista dos leucotrienos; opção em asma leve ou associada a rinite.', 'Leukotriene antagonist; an option in mild asthma or with rhinitis.', 'dailymed-label'),
  -- DPOC
  ('rs-dpoc', 'salbutamol', 'recommended', 'Broncodilatador de alívio rápido na DPOC.', 'Rapid-relief bronchodilator in COPD.', 'dailymed-label'),
  ('rs-dpoc', 'salmeterol', 'active', 'LABA em associação com anticolinérgico ou corticoide inalado.', 'LABA in combination with an anticholinergic or inhaled steroid.', 'dailymed-label'),
  ('rs-dpoc', 'formoterol', 'active', 'LABA em associação com anticolinérgico ou corticoide inalado.', 'LABA in combination with an anticholinergic or inhaled steroid.', 'dailymed-label'),
  ('rs-dpoc', 'indacaterol', 'recommended', 'LABA de longa duração; uma toma diária.', 'Long-acting LABA; once daily.', 'dailymed-label'),
  ('rs-dpoc', 'beclometasona', 'active', 'Corticoide inalado em doentes com exacerbações frequentes.', 'Inhaled corticosteroid in patients with frequent exacerbations.', 'dailymed-label'),
  ('rs-dpoc', 'budesonida', 'active', 'Corticoide inalado em doentes com exacerbações frequentes.', 'Inhaled corticosteroid in patients with frequent exacerbations.', 'dailymed-label'),
  ('rs-dpoc', 'fluticasona', 'active', 'Corticoide inalado em doentes com exacerbações frequentes.', 'Inhaled corticosteroid in patients with frequent exacerbations.', 'dailymed-label'),
  ('rs-dpoc', 'ipratropio', 'active', 'SAMA na exacerbação; associar a SABA.', 'SAMA in exacerbations; combine with a SABA.', 'dailymed-label'),
  ('rs-dpoc', 'tiotropio', 'recommended', 'LAMA de primeira linha na manutenção da DPOC.', 'First-line LAMA for COPD maintenance.', 'dailymed-label'),
  ('rs-dpoc', 'teofilina', 'variable', 'Opção em recursos limitados; margem terapêutica estreita.', 'Option in resource-limited settings; narrow therapeutic margin.', 'dailymed-label'),
  ('rs-dpoc', 'roflumilast', 'active', 'Inibidor da PDE4 em DPOC grave com bronquite crónica e exacerbações.', 'PDE4 inhibitor in severe COPD with chronic bronchitis and exacerbations.', 'dailymed-label'),
  -- Rinite alérgica e conjuntivite alérgica
  ('rs-rinite', 'cetirizina', 'recommended', 'Anti-histamínico H1 de segunda geração; primeira linha.', 'Second-generation H1 antihistamine; first line.', 'dailymed-label'),
  ('rs-rinite', 'levocetirizina', 'recommended', 'Anti-histamínico H1 de segunda geração; primeira linha.', 'Second-generation H1 antihistamine; first line.', 'dailymed-label'),
  ('rs-rinite', 'loratadina', 'recommended', 'Anti-histamínico H1 de segunda geração; primeira linha.', 'Second-generation H1 antihistamine; first line.', 'dailymed-label'),
  ('rs-rinite', 'desloratadina', 'recommended', 'Anti-histamínico H1 de segunda geração; primeira linha.', 'Second-generation H1 antihistamine; first line.', 'dailymed-label'),
  ('rs-rinite', 'fexofenadina', 'recommended', 'Anti-histamínico H1 de segunda geração; primeira linha.', 'Second-generation H1 antihistamine; first line.', 'dailymed-label'),
  ('rs-rinite', 'azelastina', 'active', 'Spray nasal anti-histamínico; opção na rinite.', 'Antihistamine nasal spray; an option in rhinitis.', 'dailymed-label'),
  ('rs-rinite', 'levocabastina', 'active', 'Colírio anti-histamínico na conjuntivite alérgica.', 'Antihistamine eye drops in allergic conjunctivitis.', 'dailymed-label'),
  ('rs-rinite', 'budesonida', 'active', 'Spray nasal útil na rinite alérgica.', 'Nasal spray useful in allergic rhinitis.', 'dailymed-label'),
  ('rs-rinite', 'fluticasona', 'active', 'Spray nasal de primeira linha na rinite alérgica.', 'First-line nasal spray in allergic rhinitis.', 'dailymed-label'),
  ('rs-rinite', 'montelukast', 'active', 'Opção na rinite alérgica, sobretudo com asma.', 'An option in allergic rhinitis, especially with asthma.', 'dailymed-label'),
  ('rs-rinite', 'pseudoefedrina', 'active', 'Alívio da congestão nasal na rinite.', 'Relief of nasal congestion in rhinitis.', 'dailymed-label'),
  -- Obstrução nasal e constipação comum
  ('rs-congestao-nasal', 'pseudoefedrina', 'recommended', 'Descongestionante nasal oral; evitar em HTA não controlada.', 'Oral nasal decongestant; avoid in uncontrolled hypertension.', 'dailymed-label'),
  -- Tosse seca
  ('rs-tosse', 'dextrometorfano', 'active', 'Antitússico para tosse seca não produtiva.', 'Antitussive for non-productive dry cough.', 'dailymed-label'),
  -- Síndrome de desconforto respiratório neonatal
  ('rs-sdr-neonatal', 'poractant_alfa', 'recommended', 'Surfactante de escolha na síndrome de desconforto respiratório do recém-nascido.', 'Surfactant of choice in neonatal respiratory distress syndrome.', 'dailymed-label'),
  -- Gravidez e amamentação
  ('rs-gravidez', 'salbutamol', 'active', 'Opção no broncoespasmo da gravidez.', 'An option for bronchospasm in pregnancy.', 'dailymed-label'),
  ('rs-gravidez', 'salmeterol', 'variable', 'Dados limitados; manter se necessário.', 'Limited data; continue if needed.', 'dailymed-label'),
  ('rs-gravidez', 'formoterol', 'variable', 'Dados limitados; manter se necessário.', 'Limited data; continue if needed.', 'dailymed-label'),
  ('rs-gravidez', 'indacaterol', 'variable', 'Dados limitados; usar apenas se necessário.', 'Limited data; use only if needed.', 'dailymed-label'),
  ('rs-gravidez', 'beclometasona', 'active', 'Opção na asma da gravidez.', 'An option in asthma in pregnancy.', 'dailymed-label'),
  ('rs-gravidez', 'budesonida', 'active', 'Opção na asma da gravidez.', 'An option in asthma in pregnancy.', 'dailymed-label'),
  ('rs-gravidez', 'fluticasona', 'active', 'Opção na asma da gravidez.', 'An option in asthma in pregnancy.', 'dailymed-label'),
  ('rs-gravidez', 'ipratropio', 'variable', 'Dados limitados; usar se necessário.', 'Limited data; use if needed.', 'dailymed-label'),
  ('rs-gravidez', 'tiotropio', 'variable', 'Dados limitados; usar apenas se necessário.', 'Limited data; use only if needed.', 'dailymed-label'),
  ('rs-gravidez', 'teofilina', 'variable', 'Evitar; dados limitados e risco de toxicidade.', 'Avoid; limited data and toxicity risk.', 'dailymed-label'),
  ('rs-gravidez', 'aminofilina', 'variable', 'Evitar; dados limitados e risco de toxicidade.', 'Avoid; limited data and toxicity risk.', 'dailymed-label'),
  ('rs-gravidez', 'montelukast', 'variable', 'Dados limitados; manter se necessário.', 'Limited data; continue if needed.', 'dailymed-label'),
  ('rs-gravidez', 'roflumilast', 'ineffective', 'Dados limitados; evitar.', 'Limited data; avoid.', 'dailymed-label'),
  ('rs-gravidez', 'dextrometorfano', 'variable', 'Dados limitados; evitar no 1.º trimestre.', 'Limited data; avoid in the 1st trimester.', 'dailymed-label'),
  ('rs-gravidez', 'cetirizina', 'active', 'Opção na gravidez, se necessário.', 'An option in pregnancy, if needed.', 'dailymed-label'),
  ('rs-gravidez', 'levocetirizina', 'active', 'Opção na gravidez, se necessário.', 'An option in pregnancy, if needed.', 'dailymed-label'),
  ('rs-gravidez', 'loratadina', 'active', 'Opção na gravidez, se necessário.', 'An option in pregnancy, if needed.', 'dailymed-label'),
  ('rs-gravidez', 'desloratadina', 'active', 'Opção na gravidez, se necessário.', 'An option in pregnancy, if needed.', 'dailymed-label'),
  ('rs-gravidez', 'fexofenadina', 'active', 'Opção na gravidez, se necessário.', 'An option in pregnancy, if needed.', 'dailymed-label'),
  ('rs-gravidez', 'azelastina', 'variable', 'Dados limitados; usar apenas se necessário.', 'Limited data; use only if needed.', 'dailymed-label'),
  ('rs-gravidez', 'levocabastina', 'variable', 'Dados limitados; usar apenas se necessário.', 'Limited data; use only if needed.', 'dailymed-label'),
  ('rs-gravidez', 'pseudoefedrina', 'variable', 'Evitar; dados limitados e risco de vasoconstrição.', 'Avoid; limited data and risk of vasoconstriction.', 'dailymed-label'),
  ('rs-gravidez', 'poractant_alfa', 'variable', 'Uso no recém-nascido; não se aplica à mãe.', 'Use in the newborn; not applicable to the mother.', 'dailymed-label')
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
SELECT cc.id, 'published', to_jsonb(cc), 'seed 324'
FROM public.comparison_coverage cc
JOIN public.comparison_targets t ON t.id = cc.target_id
JOIN public.comparison_groups g ON g.id = t.group_id
WHERE g.slug = 'respiratorios'
  AND cc.status = 'published' AND cc.is_archived = false
  AND NOT EXISTS (
    SELECT 1 FROM public.comparison_coverage_history h WHERE h.coverage_id = cc.id
  );
