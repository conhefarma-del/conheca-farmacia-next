-- 338: Comparador — fechar os 6 fármacos em falta das classes Nutrição e
-- Antimicobacteriais usando outras fontes públicas do plano:
-- Drugs@FDA (rótulos arquivados), Health Canada (monografia), OMS
-- pré-qualificação (WHOPAR SmPC) e NAFDAC (SmPC).

INSERT INTO public.comparison_sources
  (slug, name, source_type, url, jurisdiction, source_date, accessed_at, snapshot, snapshot_hash, is_public, status)
VALUES
  ('fda-drugsfda-label', 'FDA — Drugs@FDA rótulos arquivados', 'label', 'https://www.accessdata.fda.gov/scripts/cder/daf/', 'US', '2027-01-01', '2027-01-01',
   'Rotulos FDA arquivados: Trecator (etionamida) NDA 013026 e Capastat (capreomicina) NDA 050095.',
   md5('Rotulos FDA arquivados: Trecator (etionamida) NDA 013026 e Capastat (capreomicina) NDA 050095.'), true, 'published'),
  ('health-canada-monograph', 'Health Canada — Monografias de Produto (DPD)', 'label', 'https://pdf.hres.ca/dpd_pm/00073773.PDF', 'CA', '2027-01-01', '2027-01-01',
   'Monografia Health Canada LUXA-D (colecalciferol) 2023: indicacoes e contraindicacoes.',
   md5('Monografia Health Canada LUXA-D (colecalciferol) 2023: indicacoes e contraindicacoes.'), true, 'published'),
  ('who-prequal-smpc', 'OMS — Pré-qualificação (WHOPAR SmPC)', 'label', 'https://extranet.who.int/prequal/medicines', 'INT', '2027-01-01', '2027-01-01',
   'WHOPAR parte 4 (SmPC): protionamida TB345 e terizidona TB346.',
   md5('WHOPAR parte 4 (SmPC): protionamida TB345 e terizidona TB346.'), true, 'published'),
  ('nafdac-smpc', 'NAFDAC — SmPC (Nigéria)', 'label', 'https://admin.greenbook.nafdac.gov.ng/uploadImage/smpc_files/2023/10/05/20231005be8f4783-de6b-5a9c-a5d6-12b520dcff6a.pdf', 'NG', '2027-01-01', '2027-01-01',
   'SmPC REASULF (sulfato ferroso 200 mg), NAFDAC 2022.',
   md5('SmPC REASULF (sulfato ferroso 200 mg), NAFDAC 2022.'), true, 'published')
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

-- Novo alvo em Nutrição: anemia ferropriva
INSERT INTO public.comparison_targets
  (group_id, slug, name_pt, name_en, note_pt, note_en, sort_order, requires_second_review, status)
SELECT g.id, 'nu-anemia-ferropriva', 'Anemia ferropriva', 'Iron-deficiency anaemia', '', '', 15, false, 'published'
FROM public.comparison_groups g
WHERE g.slug = 'nutricao'
ON CONFLICT (group_id, slug) DO UPDATE SET
  name_pt = EXCLUDED.name_pt,
  name_en = EXCLUDED.name_en,
  sort_order = EXCLUDED.sort_order,
  requires_second_review = EXCLUDED.requires_second_review,
  status = 'published',
  is_archived = false;

WITH cells(target_slug, drug_slug, level, note_pt, note_en, source_slug, locator) AS (
  VALUES
  -- Nutrição: anemia ferropriva (NAFDAC SmPC)
  ('nu-anemia-ferropriva', 'sulfato-ferroso', 'recommended', 'Indicado no tratamento da anemia por deficiência de ferro.', 'Indicated for the treatment of iron-deficiency anaemia.', 'nafdac-smpc', 'NAFDAC — SmPC REASULF (sulfato ferroso 200 mg), 2022'),
  -- Nutrição: deficiência de vitaminas (Health Canada)
  ('nu-deficiencia-vitaminas', 'vitamina-d', 'recommended', 'Indicado no tratamento e prevenção da deficiência de vitamina D, no tratamento de raquitismo refratário, hipofosfatemia familiar e hipoparatiroidismo e na prevenção da osteoporose primária e induzida por corticosteroides (com cálcio).', 'Indicated for treatment and prevention of vitamin D deficiency, treatment of refractory rickets, familial hypophosphataemia and hypoparathyroidism, and prevention of primary and corticosteroid-induced osteoporosis (with calcium).', 'health-canada-monograph', 'Health Canada — Monografia LUXA-D (colecalciferol), 2023'),
  -- Antimicobacteriais: tuberculose resistente
  ('am-tb-resistente', 'etionamida', 'active', 'Indicado no tratamento da tuberculose ativa por M. tuberculosis resistente à isoniazida ou rifampicina, ou quando há intolerância a outros fármacos; usar sempre em associação.', 'Indicated for the treatment of active tuberculosis in patients with M. tuberculosis resistant to isoniazid or rifampin, or when there is intolerance to other drugs; always use in combination.', 'fda-drugsfda-label', 'FDA Drugs@FDA — rotulo Trecator (NDA 013026), 2023'),
  ('am-tb-resistente', 'protionamida', 'active', 'Indicado como fármaco de segunda linha no tratamento de todas as formas e fases da tuberculose pulmonar e extrapulmonar por M. tuberculosis multirresistente, em associação e após prova de suscetibilidade.', 'Indicated as a second-line drug for the treatment of all forms and stages of pulmonary and extrapulmonary tuberculosis due to multidrug-resistant M. tuberculosis, in combination and after susceptibility testing.', 'who-prequal-smpc', 'OMS WHOPAR parte 4 (SmPC) — protionamida (TB345)'),
  ('am-tb-resistente', 'terizidona', 'active', 'Indicado em adultos, em associação, no tratamento da tuberculose por M. tuberculosis quando faltam parceiros de combinação disponíveis por resistências ou incompatibilidades comprovadas.', 'Indicated in adults, in combination, for the treatment of tuberculosis caused by M. tuberculosis when insufficient combination partners are available due to verified resistance or incompatibility.', 'who-prequal-smpc', 'OMS WHOPAR parte 4 (SmPC) — terizidona (TB346), 2023'),
  ('am-tb-resistente', 'capreomicina', 'active', 'Indicado em infeções pulmonares por estirpes de M. tuberculosis sensíveis à capreomicina, em associação, quando os agentes primários foram ineficazes ou não podem ser usados.', 'Indicated for pulmonary infections caused by capreomycin-susceptible strains of M. tuberculosis, in combination, when primary agents have been ineffective or cannot be used.', 'fda-drugsfda-label', 'FDA Drugs@FDA — rotulo Capastat (NDA 050095), 2023'),
  -- Antimicobacteriais: lepra
  ('am-lepra', 'protionamida', 'active', 'Indicado no tratamento da lepra em regimes terapêuticos modificados, em associação com outros anti-micobacterianos.', 'Indicated for the treatment of leprosy in the context of modified therapy regimens, in combination with other antimycobacterial drugs.', 'who-prequal-smpc', 'OMS WHOPAR parte 4 (SmPC) — protionamida (TB345)')
)
INSERT INTO public.comparison_coverage
  (target_id, drug_id, level, note_pt, note_en, source_id, source_locator, off_label, status, reviewed_at, next_review_at, is_archived)
SELECT
  t.id, d.id, c.level, c.note_pt, c.note_en, s.id, c.locator,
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

INSERT INTO public.comparison_coverage_history (coverage_id, action, after, reason)
SELECT cc.id, 'published', to_jsonb(cc), 'seed 338'
FROM public.comparison_coverage cc
JOIN public.comparison_targets t ON t.id = cc.target_id
JOIN public.comparison_groups g ON g.id = t.group_id
WHERE g.slug IN ('nutricao', 'antimicobacteriais')
  AND cc.status = 'published' AND cc.is_archived = false
  AND NOT EXISTS (
    SELECT 1 FROM public.comparison_coverage_history h WHERE h.coverage_id = cc.id
  );
