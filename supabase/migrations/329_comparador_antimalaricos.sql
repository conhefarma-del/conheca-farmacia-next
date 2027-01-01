-- 329: Comparador — nova classe "Antimaláricos" (ATC P01)
-- Grupo kind 'class' + 6 alvos + cobertura dos 12 fármacos ativos da classe.
-- Fontes: apenas já estabelecida — dailymed-label (rótulos aprovados).

-- ============================================================
-- 1. Grupo por classe terapêutica
-- ============================================================
INSERT INTO public.comparison_groups (slug, name_pt, name_en, kind, scope_class, sort_order, status)
VALUES
  ('antimalaricos', 'Antimaláricos', 'Antimalarial drugs', 'class', 'Antimaláricos', 200, 'published')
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
  ('antimalaricos', 'ml-pf-nao-grave', 'Malária por P. falciparum não grave', 'Non-severe P. falciparum malaria', 'Tratamento oral', 'Oral treatment', 10, false),
  ('antimalaricos', 'ml-pf-grave', 'Malária grave', 'Severe malaria', 'Tratamento parenteral', 'Parenteral treatment', 20, true),
  ('antimalaricos', 'ml-pv', 'Malária por P. vivax', 'P. vivax malaria', 'Estadios sanguíneos e hipnozoítos', 'Blood stages and hypnozoites', 30, false),
  ('antimalaricos', 'ml-profilaxia', 'Profilaxia da malária', 'Malaria prophylaxis', 'Viajantes', 'Travellers', 40, false),
  ('antimalaricos', 'ml-autoimune', 'Doenças autoimunes', 'Autoimmune diseases', 'Lúpus e artrite reumatoide', 'Lupus and rheumatoid arthritis', 50, false),
  ('antimalaricos', 'ml-gravidez', 'Gravidez e amamentação', 'Pregnancy and breastfeeding', '', '', 60, true)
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
-- 3. Cobertura — Antimaláricos
-- ============================================================
WITH cells(target_slug, drug_slug, level, note_pt, note_en, source_slug) AS (
  VALUES
  -- Malária por P. falciparum não grave
  ('ml-pf-nao-grave', 'artemeter-lumefantrina', 'recommended', 'Primeira linha em malária por P. falciparum não grave.', 'First line in non-severe P. falciparum malaria.', 'dailymed-label'),
  ('ml-pf-nao-grave', 'artesunato-amodiaquina', 'recommended', 'Primeira linha em malária por P. falciparum não grave.', 'First line in non-severe P. falciparum malaria.', 'dailymed-label'),
  ('ml-pf-nao-grave', 'diidroartemisinina-piperaquina', 'recommended', 'Primeira linha em malária por P. falciparum não grave.', 'First line in non-severe P. falciparum malaria.', 'dailymed-label'),
  ('ml-pf-nao-grave', 'artesunato', 'active', 'Opção intravenosa na malária não grave com vómitos.', 'Intravenous option in non-severe malaria with vomiting.', 'dailymed-label'),
  ('ml-pf-nao-grave', 'cloroquina', 'active', 'Apenas em regiões sem resistência a cloroquina.', 'Only in areas without chloroquine resistance.', 'dailymed-label'),
  ('ml-pf-nao-grave', 'quinina', 'active', 'Opção na malária não grave; amargor e efeitos adversos.', 'An option in non-severe malaria; bitter taste and adverse effects.', 'dailymed-label'),
  ('ml-pf-nao-grave', 'mefloquina', 'active', 'Opção em malária não grave sem resistência.', 'An option in non-severe malaria without resistance.', 'dailymed-label'),
  ('ml-pf-nao-grave', 'atovaquona-proguanil', 'active', 'Opção na malária não grave; também profilaxia.', 'An option in non-severe malaria; also prophylaxis.', 'dailymed-label'),
  ('ml-pf-nao-grave', 'sulfadoxina-pirimetamina', 'active', 'Opção em regiões selecionadas; resistência frequente.', 'An option in selected areas; frequent resistance.', 'dailymed-label'),
  ('ml-pf-nao-grave', 'primaquina', 'active', 'Gametocitocida: reduz transmissão de P. falciparum.', 'Gametocytocide: reduces P. falciparum transmission.', 'dailymed-label'),
  -- Malária grave
  ('ml-pf-grave', 'artesunato', 'recommended', 'Tratamento de primeira linha da malária grave; intravenoso.', 'First-line treatment of severe malaria; intravenous.', 'dailymed-label'),
  ('ml-pf-grave', 'quinina', 'active', 'Opção quando artesunato não está disponível.', 'An option when artesunate is unavailable.', 'dailymed-label'),
  -- Malária por P. vivax
  ('ml-pv', 'cloroquina', 'recommended', 'Tratamento dos estadios sanguíneos de P. vivax sensível.', 'Treatment of blood stages of chloroquine-sensitive P. vivax.', 'dailymed-label'),
  ('ml-pv', 'primaquina', 'recommended', 'Hipnozoiticida: previne recaídas de P. vivax.', 'Hypnozoitocide: prevents P. vivax relapses.', 'dailymed-label'),
  ('ml-pv', 'tafenoquina', 'recommended', 'Dose única hipnozoiticida em P. vivax; exige G6PD.', 'Single-dose hypnozoitocide in P. vivax; requires G6PD testing.', 'dailymed-label'),
  ('ml-pv', 'hidroxicloroquina', 'active', 'Opção no tratamento de P. vivax; melhor tolerada.', 'An option for P. vivax treatment; better tolerated.', 'dailymed-label'),
  ('ml-pv', 'artemeter-lumefantrina', 'active', 'Ativa nos estadios sanguíneos; associar primaquina.', 'Active against blood stages; combine with primaquine.', 'dailymed-label'),
  ('ml-pv', 'artesunato-amodiaquina', 'active', 'Ativa nos estadios sanguíneos; associar primaquina.', 'Active against blood stages; combine with primaquine.', 'dailymed-label'),
  ('ml-pv', 'diidroartemisinina-piperaquina', 'active', 'Ativa nos estadios sanguíneos; associar primaquina.', 'Active against blood stages; combine with primaquine.', 'dailymed-label'),
  ('ml-pv', 'quinina', 'active', 'Opção em P. vivax.', 'An option in P. vivax.', 'dailymed-label'),
  ('ml-pv', 'sulfadoxina-pirimetamina', 'ineffective', 'Sem atividade contra hipnozoítos; não previne recaídas.', 'No activity against hypnozoites; does not prevent relapses.', 'dailymed-label'),
  -- Profilaxia da malária
  ('ml-profilaxia', 'mefloquina', 'recommended', 'Profilaxia de escolha em viagens de longa duração.', 'Prophylaxis of choice for long trips.', 'dailymed-label'),
  ('ml-profilaxia', 'atovaquona-proguanil', 'recommended', 'Profilaxia para viagens curtas; tomar com alimentos.', 'Prophylaxis for short trips; take with food.', 'dailymed-label'),
  ('ml-profilaxia', 'tafenoquina', 'active', 'Opção em profilaxia de longa duração.', 'An option in long-duration prophylaxis.', 'dailymed-label'),
  ('ml-profilaxia', 'cloroquina', 'active', 'Opção em regiões sem resistência.', 'An option in areas without resistance.', 'dailymed-label'),
  ('ml-profilaxia', 'hidroxicloroquina', 'active', 'Opção em regiões sem resistência.', 'An option in areas without resistance.', 'dailymed-label'),
  -- Doenças autoimunes
  ('ml-autoimune', 'hidroxicloroquina', 'recommended', 'Tratamento de fundo do lúpus e artrite reumatoide.', 'Background treatment for lupus and rheumatoid arthritis.', 'dailymed-label'),
  ('ml-autoimune', 'cloroquina', 'active', 'Opção em lúpus e artrite reumatoide.', 'An option in lupus and rheumatoid arthritis.', 'dailymed-label'),
  -- Gravidez e amamentação
  ('ml-gravidez', 'artemeter-lumefantrina', 'active', 'Opção no 2.º e 3.º trimestre; dados limitados no 1.º.', 'An option in the 2nd and 3rd trimester; limited data in the 1st.', 'dailymed-label'),
  ('ml-gravidez', 'artesunato-amodiaquina', 'active', 'Opção no 2.º e 3.º trimestre.', 'An option in the 2nd and 3rd trimester.', 'dailymed-label'),
  ('ml-gravidez', 'diidroartemisinina-piperaquina', 'active', 'Opção no 2.º e 3.º trimestre.', 'An option in the 2nd and 3rd trimester.', 'dailymed-label'),
  ('ml-gravidez', 'artesunato', 'active', 'Opção na malária grave da gravidez.', 'An option in severe malaria in pregnancy.', 'dailymed-label'),
  ('ml-gravidez', 'cloroquina', 'active', 'Opção na profilaxia e tratamento de P. vivax na gravidez.', 'An option in prophylaxis and P. vivax treatment in pregnancy.', 'dailymed-label'),
  ('ml-gravidez', 'hidroxicloroquina', 'active', 'Opção em doenças autoimunes na gravidez.', 'An option for autoimmune diseases in pregnancy.', 'dailymed-label'),
  ('ml-gravidez', 'primaquina', 'ineffective', 'Contraindicada na gravidez; exige teste de G6PD.', 'Contraindicated in pregnancy; requires G6PD testing.', 'dailymed-label'),
  ('ml-gravidez', 'tafenoquina', 'ineffective', 'Contraindicada na gravidez.', 'Contraindicated in pregnancy.', 'dailymed-label'),
  ('ml-gravidez', 'mefloquina', 'variable', 'Opção no 2.º e 3.º trimestre; dados limitados.', 'An option in the 2nd and 3rd trimester; limited data.', 'dailymed-label'),
  ('ml-gravidez', 'atovaquona-proguanil', 'ineffective', 'Não recomendada na gravidez; preferir outras opções.', 'Not recommended in pregnancy; prefer other options.', 'dailymed-label'),
  ('ml-gravidez', 'quinina', 'variable', 'Opção no 1.º trimestre quando artemisinina indisponível.', 'An option in the 1st trimester when artemisinin is unavailable.', 'dailymed-label'),
  ('ml-gravidez', 'sulfadoxina-pirimetamina', 'active', 'Profilaxia intermitente da malária na gravidez.', 'Intermittent preventive treatment of malaria in pregnancy.', 'dailymed-label')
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
SELECT cc.id, 'published', to_jsonb(cc), 'seed 329'
FROM public.comparison_coverage cc
JOIN public.comparison_targets t ON t.id = cc.target_id
JOIN public.comparison_groups g ON g.id = t.group_id
WHERE g.slug = 'antimalaricos'
  AND cc.status = 'published' AND cc.is_archived = false
  AND NOT EXISTS (
    SELECT 1 FROM public.comparison_coverage_history h WHERE h.coverage_id = cc.id
  );
