-- 335: Comparador — nova classe "Imunossupressores" (ATC L04 na base)
-- Grupo kind 'class' + 6 alvos + cobertura dos 7 fármacos ativos da classe.
-- Fontes: DailyMed (rótulos FDA, com setid por célula) e openFDA drug/label
-- como confirmação da mesma indicação.

-- ============================================================
-- 1. Grupo por classe terapêutica
-- ============================================================
INSERT INTO public.comparison_groups (slug, name_pt, name_en, kind, scope_class, sort_order, status)
VALUES
  ('imunossupressores', 'Imunossupressores', 'Immunosuppressants', 'class', 'Imunossupressores', 260, 'published')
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
  ('imunossupressores', 'im-transplante', 'Prevenção da rejeição de transplante', 'Prevention of transplant rejection', '', '', 10, false),
  ('imunossupressores', 'im-autoimune', 'Artrite reumatoide e doenças autoimunes', 'Rheumatoid arthritis and autoimmune diseases', '', '', 20, false),
  ('imunossupressores', 'im-corticoide', 'Terapêutica corticosteróide sistémica', 'Systemic corticosteroid therapy', '', '', 30, false),
  ('imunossupressores', 'im-oncologia', 'Neoplasias', 'Neoplasms', 'Esquemas de combinação', 'Combination regimens', 40, false),
  ('imunossupressores', 'im-lam', 'Linfangioleiomiomatose', 'Lymphangioleiomyomatosis', '', '', 50, false),
  ('imunossupressores', 'im-gravidez', 'Gravidez e amamentação', 'Pregnancy and breastfeeding', '', '', 60, true)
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
-- 3. Cobertura — Imunossupressores
-- ============================================================
WITH cells(target_slug, drug_slug, level, note_pt, note_en, source_slug) AS (
  VALUES
  -- Prevenção da rejeição de transplante
  ('im-transplante', 'tacrolimus', 'recommended', 'Indicado na profilaxia da rejeição de órgão em transplantes alogénicos de fígado, rim ou coração, em associação com outros imunossupressores.', 'Indicated for prophylaxis of organ rejection in allogeneic liver, kidney or heart transplants, in combination with other immunosuppressants.', 'dailymed-label'),
  ('im-transplante', 'micofenolato', 'recommended', 'Indicado na profilaxia da rejeição em transplantes alogénicos de rim, coração ou fígado, em associação com outros imunossupressores.', 'Indicated for prophylaxis of organ rejection in allogeneic kidney, heart or liver transplants, in combination with other immunosuppressants.', 'dailymed-label'),
  ('im-transplante', 'sirolimus', 'recommended', 'Indicado na profilaxia da rejeição em transplante renal, em associação com ciclosporina e corticosteroides.', 'Indicated for prophylaxis of organ rejection in renal transplantation, in combination with cyclosporine and corticosteroids.', 'dailymed-label'),
  ('im-transplante', 'azatioprina', 'recommended', 'Indicado como adjuvante na prevenção da rejeição em transplante renal.', 'Indicated as an adjunct for prevention of rejection in renal homotransplantation.', 'dailymed-label'),
  -- Artrite reumatoide e doenças autoimunes
  ('im-autoimune', 'metotrexato', 'recommended', 'Indicado na artrite reumatoide, artrite idiopática juvenil poliarticular e psoríase grave.', 'Indicated for rheumatoid arthritis, polyarticular juvenile idiopathic arthritis and severe psoriasis.', 'dailymed-label'),
  ('im-autoimune', 'leflunomida', 'recommended', 'Indicado no tratamento de adultos com artrite reumatoide ativa.', 'Indicated for the treatment of adults with active rheumatoid arthritis.', 'dailymed-label'),
  ('im-autoimune', 'azatioprina', 'recommended', 'Indicado no tratamento da artrite reumatoide ativa para reduzir sinais e sintomas.', 'Indicated for the management of active rheumatoid arthritis to reduce signs and symptoms.', 'dailymed-label'),
  -- Terapêutica corticosteróide sistémica
  ('im-corticoide', 'metilprednisolona', 'recommended', 'Indicado em distúrbios endócrinos, reumáticos, dermatológicos, alérgicos, oftálmicos, respiratórios, hematológicos, neoplásicos, edematosos, gastrointestinais e neurológicos; contraindicado em infeções fúngicas sistémicas.', 'Indicated for endocrine, rheumatic, dermatologic, allergic, ophthalmic, respiratory, hematologic, neoplastic, edematous, gastrointestinal and neurologic disorders; contraindicated in systemic fungal infections.', 'dailymed-label'),
  -- Neoplasias
  ('im-oncologia', 'metotrexato', 'recommended', 'Indicado na leucemia linfoblástica aguda, micose fungoide e linfoma não-Hodgkin recidivante/refratário, em esquemas de combinação.', 'Indicated for acute lymphoblastic leukaemia, mycosis fungoides and relapsed or refractory non-Hodgkin lymphoma, in combination regimens.', 'dailymed-label'),
  -- Linfangioleiomiomatose
  ('im-lam', 'sirolimus', 'recommended', 'Indicado no tratamento de doentes com linfangioleiomiomatose (LAM).', 'Indicated for the treatment of patients with lymphangioleiomyomatosis (LAM).', 'dailymed-label'),
  -- Gravidez e amamentação
  ('im-gravidez', 'leflunomida', 'ineffective', 'Contraindicada na gravidez por risco de dano fetal.', 'Contraindicated in pregnancy because of the potential for fetal harm.', 'dailymed-label'),
  ('im-gravidez', 'metotrexato', 'ineffective', 'Contraindicado na gravidez em doenças não neoplásicas (toxicidade embrio-fetal).', 'Contraindicated in pregnancy for non-neoplastic diseases (embryo-fetal toxicity).', 'dailymed-label'),
  ('im-gravidez', 'micofenolato', 'ineffective', 'Evitar na gravidez: risco de perda no 1.º trimestre e malformações congénitas.', 'Avoid in pregnancy: risk of first-trimester pregnancy loss and congenital malformations.', 'dailymed-label'),
  ('im-gravidez', 'azatioprina', 'ineffective', 'Evitar na gravidez; pode causar dano fetal (categoria D); não usar na artrite reumatoide.', 'Avoid in pregnancy; can cause fetal harm (category D); do not use for rheumatoid arthritis.', 'dailymed-label'),
  ('im-gravidez', 'tacrolimus', 'variable', 'Pode causar dano fetal; usar apenas quando necessário, com monitorização.', 'Can cause fetal harm; use only when necessary, with monitoring.', 'dailymed-label'),
  ('im-gravidez', 'sirolimus', 'variable', 'Dados limitados; pode causar dano fetal com base em estudos animais.', 'Limited data; may cause fetal harm based on animal studies.', 'dailymed-label'),
  ('im-gravidez', 'metilprednisolona', 'variable', 'Usar apenas se o benefício justificar o risco; vigiar hipoadrenalismo no recém-nascido.', 'Use only if benefit justifies risk; monitor the newborn for hypoadrenalism.', 'dailymed-label')
)
INSERT INTO public.comparison_coverage
  (target_id, drug_id, level, note_pt, note_en, source_id, source_locator, off_label, status, reviewed_at, next_review_at, is_archived)
SELECT
  t.id, d.id, c.level, c.note_pt, c.note_en, s.id,
  'DailyMed — rotulo aprovado (setid ' ||
  CASE c.drug_slug
    WHEN 'metilprednisolona' THEN '3885151c-963e-4d22-b5b4-58968503ad8c'
    WHEN 'micofenolato' THEN '37241e87-4af4-4dc3-a1aa-ea6f20d8dc40'
    WHEN 'leflunomida' THEN '753453c5-8a7a-878e-3ce7-1d1edce718a9'
    WHEN 'tacrolimus' THEN '6b89e8a4-9f11-42e3-8e79-fe617e7c461f'
    WHEN 'sirolimus' THEN '1bef7d8f-524b-4218-8fef-6c3f3628d33e'
    WHEN 'azatioprina' THEN '4d62b6e4-a9d4-4818-e063-6394a90aa208'
    WHEN 'metotrexato' THEN '2609da8f-80dc-448e-8eba-35d11488ce7f'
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
SELECT cc.id, 'published', to_jsonb(cc), 'seed 335'
FROM public.comparison_coverage cc
JOIN public.comparison_targets t ON t.id = cc.target_id
JOIN public.comparison_groups g ON g.id = t.group_id
WHERE g.slug = 'imunossupressores'
  AND cc.status = 'published' AND cc.is_archived = false
  AND NOT EXISTS (
    SELECT 1 FROM public.comparison_coverage_history h WHERE h.coverage_id = cc.id
  );
