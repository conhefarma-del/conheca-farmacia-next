-- 325: Comparador — nova classe "Antirretrovirais" (ATC J05 na base)
-- Grupo kind 'class' + 5 alvos + cobertura dos 17 fármacos ativos da classe.
-- Fontes: apenas já estabelecida — dailymed-label (rótulos aprovados).

-- ============================================================
-- 1. Grupo por classe terapêutica
-- ============================================================
INSERT INTO public.comparison_groups (slug, name_pt, name_en, kind, scope_class, sort_order, status)
VALUES
  ('antiretrovirais', 'Antirretrovirais', 'Antiretrovirals', 'class', 'Antirretrovirais', 160, 'published')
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
  ('antiretrovirais', 'arv-inicio', 'Terapêutica inicial do VIH', 'Initial HIV therapy', 'Adulto sem terapêutica prévia', 'Treatment-naive adult', 10, false),
  ('antiretrovirais', 'arv-resgate', 'VIH com resistência ou falha terapêutica', 'HIV with resistance or treatment failure', 'Esquemas de resgate', 'Salvage regimens', 20, false),
  ('antiretrovirais', 'arv-profilaxia', 'Profilaxia pré e pós-exposição', 'Pre- and post-exposure prophylaxis', 'PrEP e PEP', 'PrEP and PEP', 30, false),
  ('antiretrovirais', 'arv-coinfecao-vhb', 'Coinfecção VIH e VHB', 'HIV and HBV coinfection', 'Fármacos com atividade anti-VHB', 'Drugs with anti-HBV activity', 40, false),
  ('antiretrovirais', 'arv-gravidez', 'Gravidez e amamentação', 'Pregnancy and breastfeeding', '', '', 50, true)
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
-- 3. Cobertura — Antirretrovirais
-- ============================================================
WITH cells(target_slug, drug_slug, level, note_pt, note_en, source_slug) AS (
  VALUES
  -- Terapêutica inicial do VIH
  ('arv-inicio', 'tenofovir', 'recommended', 'NRTI de primeira linha; base dos esquemas.', 'First-line NRTI; backbone of regimens.', 'dailymed-label'),
  ('arv-inicio', 'emtricitabina', 'recommended', 'NRTI de primeira linha; associação com tenofovir.', 'First-line NRTI; combined with tenofovir.', 'dailymed-label'),
  ('arv-inicio', 'lamivudina', 'recommended', 'NRTI de primeira linha; bem tolerada.', 'First-line NRTI; well tolerated.', 'dailymed-label'),
  ('arv-inicio', 'dolutegravir', 'recommended', 'Inibidor da integrase preferido na primeira linha.', 'Preferred integrase inhibitor in first-line therapy.', 'dailymed-label'),
  ('arv-inicio', 'raltegravir', 'recommended', 'Inibidor da integrase de primeira linha.', 'First-line integrase inhibitor.', 'dailymed-label'),
  ('arv-inicio', 'rilpivirina', 'recommended', 'NNRTI de primeira linha; esquema de uma toma diária.', 'First-line NNRTI; once-daily regimen.', 'dailymed-label'),
  ('arv-inicio', 'efavirenz', 'variable', 'NNRTI eficaz; efeitos no SNC e baixa barreira genética.', 'Effective NNRTI; CNS effects and low genetic barrier.', 'dailymed-label'),
  ('arv-inicio', 'nevirapina', 'variable', 'NNRTI; reações cutâneas e hepatotoxicidade; evitar se CD4 elevado.', 'NNRTI; rash and hepatotoxicity; avoid if CD4 is high.', 'dailymed-label'),
  ('arv-inicio', 'abacavir', 'active', 'NRTI eficaz; testar HLA-B*5701 antes de usar.', 'Effective NRTI; test HLA-B*5701 before use.', 'dailymed-label'),
  ('arv-inicio', 'zidovudina', 'active', 'NRTI eficaz; opção em situações selecionadas; anemia é frequente.', 'Effective NRTI; an option in selected situations; anaemia is common.', 'dailymed-label'),
  ('arv-inicio', 'atazanavir', 'active', 'IP potenciado; opção quando há contraindicação a outras classes.', 'Boosted PI; an option when other classes are contraindicated.', 'dailymed-label'),
  ('arv-inicio', 'darunavir', 'recommended', 'IP potenciado de primeira linha; preferido em gravidez quando IP indicado.', 'First-line boosted PI; preferred in pregnancy when a PI is indicated.', 'dailymed-label'),
  ('arv-inicio', 'ritonavir', 'active', 'Usado como potenciador farmacocinético de outros IP.', 'Used as a pharmacokinetic booster of other PIs.', 'dailymed-label'),
  ('arv-inicio', 'lopinavir-ritonavir', 'active', 'IP combinado; alternativa na primeira linha.', 'Combined PI; an alternative in first-line therapy.', 'dailymed-label'),
  ('arv-inicio', 'etravirina', 'variable', 'NNRTI de segunda geração; reservada a resistência.', 'Second-generation NNRTI; reserved for resistance.', 'dailymed-label'),
  ('arv-inicio', 'didanosina', 'variable', 'NRTI; toxicidade pancreática e neuropatia; usar apenas em resgate.', 'NRTI; pancreatic toxicity and neuropathy; use only in salvage.', 'dailymed-label'),
  ('arv-inicio', 'estavudina', 'variable', 'NRTI; toxicidade mitocondrial e lipoatrofia; uso restrito.', 'NRTI; mitochondrial toxicity and lipoatrophy; restricted use.', 'dailymed-label'),
  -- VIH com resistência ou falha terapêutica
  ('arv-resgate', 'dolutegravir', 'recommended', 'Ativo em multirresistência; primeira escolha em falha.', 'Active in multidrug resistance; first choice after failure.', 'dailymed-label'),
  ('arv-resgate', 'darunavir', 'recommended', 'IP de escolha em multirresistência.', 'PI of choice in multidrug resistance.', 'dailymed-label'),
  ('arv-resgate', 'etravirina', 'recommended', 'NNRTI ativa em multirresistência.', 'NNRTI active in multidrug resistance.', 'dailymed-label'),
  ('arv-resgate', 'raltegravir', 'recommended', 'Ativo em multirresistência; boa tolerabilidade.', 'Active in multidrug resistance; good tolerability.', 'dailymed-label'),
  ('arv-resgate', 'tenofovir', 'active', 'Opção em resgate; vigiar função renal.', 'An option in salvage; monitor renal function.', 'dailymed-label'),
  ('arv-resgate', 'emtricitabina', 'active', 'Mantida em resgate por boa barreira genética.', 'Kept in salvage for its good genetic barrier.', 'dailymed-label'),
  ('arv-resgate', 'lamivudina', 'active', 'Mantida em resgate por boa barreira genética.', 'Kept in salvage for its good genetic barrier.', 'dailymed-label'),
  ('arv-resgate', 'abacavir', 'active', 'Opção em resgate quando sensível.', 'An option in salvage when susceptible.', 'dailymed-label'),
  ('arv-resgate', 'rilpivirina', 'active', 'Opção em resgate com carga viral baixa.', 'An option in salvage with low viral load.', 'dailymed-label'),
  ('arv-resgate', 'atazanavir', 'active', 'Opção em resgate quando sensível.', 'An option in salvage when susceptible.', 'dailymed-label'),
  ('arv-resgate', 'lopinavir-ritonavir', 'active', 'Opção em resgate quando sensível.', 'An option in salvage when susceptible.', 'dailymed-label'),
  ('arv-resgate', 'ritonavir', 'active', 'Potenciador em esquemas de resgate.', 'Booster in salvage regimens.', 'dailymed-label'),
  ('arv-resgate', 'zidovudina', 'variable', 'Mantida em esquemas de resgate quando sensível.', 'Kept in salvage regimens when susceptible.', 'dailymed-label'),
  ('arv-resgate', 'nevirapina', 'active', 'Opção em resgate quando sensível.', 'An option in salvage when susceptible.', 'dailymed-label'),
  ('arv-resgate', 'efavirenz', 'variable', 'Pouco útil em falha; alta resistência.', 'Little use after failure; high resistance.', 'dailymed-label'),
  ('arv-resgate', 'didanosina', 'active', 'Opção em VIH multirresistente quando sensível.', 'An option in multidrug-resistant HIV when susceptible.', 'dailymed-label'),
  ('arv-resgate', 'estavudina', 'active', 'Opção em VIH multirresistente quando sensível.', 'An option in multidrug-resistant HIV when susceptible.', 'dailymed-label'),
  -- Profilaxia pré e pós-exposição
  ('arv-profilaxia', 'tenofovir', 'recommended', 'Base da profilaxia pré e pós-exposição.', 'Backbone of pre- and post-exposure prophylaxis.', 'dailymed-label'),
  ('arv-profilaxia', 'emtricitabina', 'recommended', 'Base da profilaxia pré e pós-exposição.', 'Backbone of pre- and post-exposure prophylaxis.', 'dailymed-label'),
  ('arv-profilaxia', 'lamivudina', 'recommended', 'Base da profilaxia pré e pós-exposição.', 'Backbone of pre- and post-exposure prophylaxis.', 'dailymed-label'),
  ('arv-profilaxia', 'dolutegravir', 'active', 'Opção em profilaxia pós-exposição.', 'An option in post-exposure prophylaxis.', 'dailymed-label'),
  ('arv-profilaxia', 'zidovudina', 'active', 'Opção na profilaxia pós-exposição.', 'An option in post-exposure prophylaxis.', 'dailymed-label'),
  ('arv-profilaxia', 'abacavir', 'variable', 'Uso raro na profilaxia.', 'Rare use in prophylaxis.', 'dailymed-label'),
  -- Coinfecção VIH e VHB
  ('arv-coinfecao-vhb', 'tenofovir', 'recommended', 'Ativo contra o VHB; primeira escolha na coinfecção.', 'Active against HBV; first choice in coinfection.', 'dailymed-label'),
  ('arv-coinfecao-vhb', 'lamivudina', 'recommended', 'Ativa contra o VHB; usada na coinfecção.', 'Active against HBV; used in coinfection.', 'dailymed-label'),
  ('arv-coinfecao-vhb', 'emtricitabina', 'recommended', 'Ativa contra o VHB; usada na coinfecção.', 'Active against HBV; used in coinfection.', 'dailymed-label'),
  -- Gravidez e amamentação
  ('arv-gravidez', 'dolutegravir', 'recommended', 'Opção de primeira linha na gravidez.', 'First-line option in pregnancy.', 'dailymed-label'),
  ('arv-gravidez', 'tenofovir', 'recommended', 'Opção de primeira linha na gravidez.', 'First-line option in pregnancy.', 'dailymed-label'),
  ('arv-gravidez', 'emtricitabina', 'recommended', 'Opção de primeira linha na gravidez.', 'First-line option in pregnancy.', 'dailymed-label'),
  ('arv-gravidez', 'lamivudina', 'recommended', 'Opção de primeira linha na gravidez.', 'First-line option in pregnancy.', 'dailymed-label'),
  ('arv-gravidez', 'darunavir', 'recommended', 'Opção de primeira linha com ritonavir.', 'First-line option with ritonavir.', 'dailymed-label'),
  ('arv-gravidez', 'zidovudina', 'recommended', 'Usada na profilaxia da transmissão vertical.', 'Used for prevention of vertical transmission.', 'dailymed-label'),
  ('arv-gravidez', 'abacavir', 'active', 'Opção na gravidez se HLA-B*5701 negativo.', 'An option in pregnancy if HLA-B*5701 negative.', 'dailymed-label'),
  ('arv-gravidez', 'raltegravir', 'active', 'Opção na gravidez.', 'An option in pregnancy.', 'dailymed-label'),
  ('arv-gravidez', 'rilpivirina', 'variable', 'Dados limitados; usar apenas se necessário.', 'Limited data; use only if needed.', 'dailymed-label'),
  ('arv-gravidez', 'etravirina', 'variable', 'Dados limitados.', 'Limited data.', 'dailymed-label'),
  ('arv-gravidez', 'atazanavir', 'active', 'Opção na gravidez com ritonavir; tomar com alimentos.', 'An option in pregnancy with ritonavir; take with food.', 'dailymed-label'),
  ('arv-gravidez', 'lopinavir-ritonavir', 'active', 'Opção na gravidez; preferir darunavir quando possível.', 'An option in pregnancy; prefer darunavir when possible.', 'dailymed-label'),
  ('arv-gravidez', 'ritonavir', 'active', 'Usado como potenciador na gravidez.', 'Used as a booster in pregnancy.', 'dailymed-label'),
  ('arv-gravidez', 'nevirapina', 'variable', 'Opção em gravidez selecionada; com CD4 < 250.', 'An option in selected pregnancy; with CD4 < 250.', 'dailymed-label'),
  ('arv-gravidez', 'efavirenz', 'variable', 'Evitar no 1.º trimestre se possível.', 'Avoid in the 1st trimester if possible.', 'dailymed-label'),
  ('arv-gravidez', 'didanosina', 'ineffective', 'Evitar; dados limitados e toxicidade.', 'Avoid; limited data and toxicity.', 'dailymed-label'),
  ('arv-gravidez', 'estavudina', 'ineffective', 'Evitar; toxicidade materna e fetal.', 'Avoid; maternal and fetal toxicity.', 'dailymed-label')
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
SELECT cc.id, 'published', to_jsonb(cc), 'seed 325'
FROM public.comparison_coverage cc
JOIN public.comparison_targets t ON t.id = cc.target_id
JOIN public.comparison_groups g ON g.id = t.group_id
WHERE g.slug = 'antiretrovirais'
  AND cc.status = 'published' AND cc.is_archived = false
  AND NOT EXISTS (
    SELECT 1 FROM public.comparison_coverage_history h WHERE h.coverage_id = cc.id
  );
