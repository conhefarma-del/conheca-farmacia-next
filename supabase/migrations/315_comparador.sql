-- 315: Comparador de medicamentos — dados curados
-- Fase 1: grupos, alvos, fontes, cobertura (níveis), histórico, fila de revisão
-- e IDs externos dos fármacos existentes (tabela drugs).
-- Padrão espelhado de 043/060: RLS admin_all + anon_read (só published),
-- soft-delete, status, trigger update_updated_at_column.
-- Nota: o público só vê comparison_groups/targets/sources/coverage com
-- status = 'published' e is_archived = false. As notas PT/EN e a fonte são
-- obrigatórias para publicar (validação nas server actions).

-- ============================================================
-- 1. comparison_groups
-- ============================================================
CREATE TABLE IF NOT EXISTS public.comparison_groups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,
  name_pt TEXT NOT NULL,
  name_en TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'bacteria' CHECK (kind IN ('bacteria', 'chronic')),
  scope_class TEXT NOT NULL DEFAULT '',
  sort_order INT NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
  is_archived BOOLEAN NOT NULL DEFAULT false,
  archived_at TIMESTAMPTZ,
  archived_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================
-- 2. comparison_targets
-- ============================================================
CREATE TABLE IF NOT EXISTS public.comparison_targets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id UUID NOT NULL REFERENCES public.comparison_groups(id) ON DELETE RESTRICT,
  slug TEXT NOT NULL,
  name_pt TEXT NOT NULL,
  name_en TEXT NOT NULL,
  note_pt TEXT NOT NULL DEFAULT '',
  note_en TEXT NOT NULL DEFAULT '',
  sort_order INT NOT NULL DEFAULT 0,
  requires_second_review BOOLEAN NOT NULL DEFAULT true,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
  is_archived BOOLEAN NOT NULL DEFAULT false,
  archived_at TIMESTAMPTZ,
  archived_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT comparison_targets_group_slug_unique UNIQUE (group_id, slug)
);

CREATE INDEX IF NOT EXISTS idx_comparison_targets_group ON public.comparison_targets (group_id);

-- ============================================================
-- 3. comparison_sources
-- ============================================================
CREATE TABLE IF NOT EXISTS public.comparison_sources (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  source_type TEXT NOT NULL DEFAULT 'other'
    CHECK (source_type IN ('label', 'smpc', 'breakpoint', 'guideline', 'review', 'armac', 'other')),
  url TEXT NOT NULL DEFAULT '',
  jurisdiction TEXT NOT NULL DEFAULT '',
  source_date DATE,
  accessed_at DATE,
  snapshot TEXT NOT NULL DEFAULT '',
  snapshot_hash TEXT NOT NULL DEFAULT '',
  drug_id UUID REFERENCES public.drugs(id) ON DELETE SET NULL,
  is_public BOOLEAN NOT NULL DEFAULT true,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
  is_archived BOOLEAN NOT NULL DEFAULT false,
  archived_at TIMESTAMPTZ,
  archived_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_comparison_sources_drug ON public.comparison_sources (drug_id);

-- ============================================================
-- 4. comparison_coverage (níveis curados)
-- ============================================================
CREATE TABLE IF NOT EXISTS public.comparison_coverage (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  target_id UUID NOT NULL REFERENCES public.comparison_targets(id) ON DELETE RESTRICT,
  drug_id UUID NOT NULL REFERENCES public.drugs(id) ON DELETE RESTRICT,
  level TEXT NOT NULL CHECK (level IN ('recommended', 'active', 'variable', 'ineffective')),
  note_pt TEXT NOT NULL DEFAULT '',
  note_en TEXT NOT NULL DEFAULT '',
  source_id UUID NOT NULL REFERENCES public.comparison_sources(id) ON DELETE RESTRICT,
  source_locator TEXT NOT NULL DEFAULT '',
  off_label BOOLEAN NOT NULL DEFAULT false,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'in_review', 'published')),
  created_by UUID,
  reviewed_by UUID,
  reviewed_at TIMESTAMPTZ,
  next_review_at TIMESTAMPTZ,
  is_archived BOOLEAN NOT NULL DEFAULT false,
  archived_at TIMESTAMPTZ,
  archived_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT comparison_coverage_target_drug_unique UNIQUE (target_id, drug_id)
);

CREATE INDEX IF NOT EXISTS idx_comparison_coverage_drug ON public.comparison_coverage (drug_id);
CREATE INDEX IF NOT EXISTS idx_comparison_coverage_target ON public.comparison_coverage (target_id);
CREATE INDEX IF NOT EXISTS idx_comparison_coverage_published
  ON public.comparison_coverage (drug_id, target_id)
  WHERE status = 'published' AND is_archived = false;

-- ============================================================
-- 5. comparison_coverage_history
-- ============================================================
CREATE TABLE IF NOT EXISTS public.comparison_coverage_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  coverage_id UUID NOT NULL REFERENCES public.comparison_coverage(id) ON DELETE CASCADE,
  action TEXT NOT NULL CHECK (action IN ('created', 'updated', 'submitted', 'published', 'rejected', 'reopened')),
  before JSONB,
  after JSONB,
  reason TEXT NOT NULL DEFAULT '',
  changed_by UUID,
  changed_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_comparison_coverage_history_coverage
  ON public.comparison_coverage_history (coverage_id, changed_at DESC);

-- ============================================================
-- 6. comparison_review_queue
-- ============================================================
CREATE TABLE IF NOT EXISTS public.comparison_review_queue (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  coverage_id UUID REFERENCES public.comparison_coverage(id) ON DELETE SET NULL,
  kind TEXT NOT NULL CHECK (kind IN ('stale', 'source_changed', 'user_report', 'new_guideline')),
  details TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved', 'dismissed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  resolved_by UUID,
  resolved_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_comparison_review_queue_status
  ON public.comparison_review_queue (status, created_at DESC);

-- ============================================================
-- 7. comparison_drug_external_ids
-- ============================================================
CREATE TABLE IF NOT EXISTS public.comparison_drug_external_ids (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  drug_id UUID NOT NULL REFERENCES public.drugs(id) ON DELETE CASCADE,
  source TEXT NOT NULL CHECK (source IN ('dailymed', 'openfda', 'health_canada', 'ema', 'abdm', 'infarmed', 'armed')),
  external_id TEXT NOT NULL,
  url TEXT NOT NULL DEFAULT '',
  meta JSONB NOT NULL DEFAULT '{}'::jsonb,
  fetched_at TIMESTAMPTZ,
  last_hash TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT comparison_drug_external_ids_unique UNIQUE (drug_id, source, external_id)
);

CREATE INDEX IF NOT EXISTS idx_comparison_drug_external_ids_drug
  ON public.comparison_drug_external_ids (drug_id);

-- ============================================================
-- RLS
-- ============================================================
ALTER TABLE public.comparison_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.comparison_targets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.comparison_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.comparison_coverage ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.comparison_coverage_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.comparison_review_queue ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.comparison_drug_external_ids ENABLE ROW LEVEL SECURITY;

-- admin_all
CREATE POLICY "admin_all_comparison_groups" ON public.comparison_groups
  FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.admin_users WHERE user_id = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.admin_users WHERE user_id = auth.uid()));

CREATE POLICY "admin_all_comparison_targets" ON public.comparison_targets
  FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.admin_users WHERE user_id = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.admin_users WHERE user_id = auth.uid()));

CREATE POLICY "admin_all_comparison_sources" ON public.comparison_sources
  FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.admin_users WHERE user_id = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.admin_users WHERE user_id = auth.uid()));

CREATE POLICY "admin_all_comparison_coverage" ON public.comparison_coverage
  FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.admin_users WHERE user_id = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.admin_users WHERE user_id = auth.uid()));

CREATE POLICY "admin_all_comparison_coverage_history" ON public.comparison_coverage_history
  FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.admin_users WHERE user_id = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.admin_users WHERE user_id = auth.uid()));

CREATE POLICY "admin_all_comparison_review_queue" ON public.comparison_review_queue
  FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.admin_users WHERE user_id = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.admin_users WHERE user_id = auth.uid()));

CREATE POLICY "admin_all_comparison_drug_external_ids" ON public.comparison_drug_external_ids
  FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.admin_users WHERE user_id = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.admin_users WHERE user_id = auth.uid()));

-- anon_read (só published, não arquivado)
CREATE POLICY "anon_read_comparison_groups" ON public.comparison_groups
  FOR SELECT TO anon, authenticated
  USING (status = 'published' AND is_archived = false);

CREATE POLICY "anon_read_comparison_targets" ON public.comparison_targets
  FOR SELECT TO anon, authenticated
  USING (status = 'published' AND is_archived = false);

CREATE POLICY "anon_read_comparison_sources" ON public.comparison_sources
  FOR SELECT TO anon, authenticated
  USING (status = 'published' AND is_archived = false AND is_public = true);

CREATE POLICY "anon_read_comparison_coverage" ON public.comparison_coverage
  FOR SELECT TO anon, authenticated
  USING (status = 'published' AND is_archived = false);

-- histórico, fila e IDs externos: só admin (sem anon_read)

-- ============================================================
-- Triggers updated_at
-- ============================================================
CREATE TRIGGER set_comparison_groups_updated_at
  BEFORE UPDATE ON public.comparison_groups
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER set_comparison_targets_updated_at
  BEFORE UPDATE ON public.comparison_targets
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER set_comparison_sources_updated_at
  BEFORE UPDATE ON public.comparison_sources
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER set_comparison_coverage_updated_at
  BEFORE UPDATE ON public.comparison_coverage
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER set_comparison_drug_external_ids_updated_at
  BEFORE UPDATE ON public.comparison_drug_external_ids
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ============================================================
-- Seed estrutural (sem níveis de cobertura)
-- ============================================================
INSERT INTO public.comparison_groups (slug, name_pt, name_en, kind, scope_class, sort_order, status)
VALUES
  ('gram-positivos', 'Gram-positivos', 'Gram-positive', 'bacteria', 'Antibacterianos', 10, 'published'),
  ('gram-negativos', 'Gram-negativos', 'Gram-negative', 'bacteria', 'Antibacterianos', 20, 'published'),
  ('anaerobios', 'Anaeróbios', 'Anaerobes', 'bacteria', 'Antibacterianos', 30, 'published'),
  ('atipicos', 'Atípicos', 'Atypical bacteria', 'bacteria', 'Antibacterianos', 40, 'published'),
  ('fases-tratamento', 'Fases de tratamento', 'Treatment stages', 'chronic', '', 50, 'published'),
  ('comorbilidades', 'Comorbilidades', 'Comorbidities', 'chronic', '', 60, 'published'),
  ('situacoes-especiais', 'Situações especiais', 'Special situations', 'chronic', '', 70, 'published')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.comparison_targets
  (group_id, slug, name_pt, name_en, note_pt, note_en, sort_order, requires_second_review, status)
SELECT g.id, v.slug, v.name_pt, v.name_en, v.note_pt, v.note_en, v.sort_order, v.req, 'published'
FROM (VALUES
  ('gram-positivos', 'mssa', 'Staphylococcus aureus (MSSA)', 'Staphylococcus aureus (MSSA)', 'Sensível à meticilina', 'Sensitive to meticillin', 10, true),
  ('gram-positivos', 'mrsa', 'Staphylococcus aureus (MRSA)', 'Staphylococcus aureus (MRSA)', 'Resistente à meticilina', 'Meticillin-resistant', 20, true),
  ('gram-positivos', 'pneumo', 'Streptococcus pneumoniae', 'Streptococcus pneumoniae', 'Pneumococo', 'Pneumococcus', 30, true),
  ('gram-positivos', 'entero', 'Enterococcus faecalis', 'Enterococcus faecalis', 'Enterococos', 'Enterococci', 40, true),
  ('gram-negativos', 'ecoli', 'Escherichia coli', 'Escherichia coli', '', '', 10, true),
  ('gram-negativos', 'kleb', 'Klebsiella pneumoniae', 'Klebsiella pneumoniae', 'Betalactamases plasmídicas', 'Plasmid beta-lactamases', 20, true),
  ('gram-negativos', 'pseudo', 'Pseudomonas aeruginosa', 'Pseudomonas aeruginosa', '', '', 30, true),
  ('anaerobios', 'anaer', 'Bacteroides fragilis', 'Bacteroides fragilis', 'Anaeróbio Gram-negativo', 'Gram-negative anaerobe', 10, true),
  ('anaerobios', 'cdiff', 'Clostridioides difficile', 'Clostridioides difficile', 'Anaeróbio Gram-positivo', 'Gram-positive anaerobe', 20, true),
  ('atipicos', 'myco', 'Mycoplasma pneumoniae', 'Mycoplasma pneumoniae', 'Sem parede celular', 'No cell wall', 10, true),
  ('atipicos', 'chlam', 'Chlamydia trachomatis', 'Chlamydia trachomatis', 'Intracelular obrigatória', 'Obligate intracellular', 20, true),
  ('fases-tratamento', 'dm2-inicial', 'DM2 — diagnóstico / fase inicial', 'T2DM — diagnosis / initial stage', 'HbA1c < 7,5%', 'HbA1c < 7.5%', 10, false),
  ('fases-tratamento', 'dm2-intens', 'DM2 — intensificação', 'T2DM — intensification', 'HbA1c 7,5–9%', 'HbA1c 7.5–9%', 20, false),
  ('fases-tratamento', 'dm2-avanc', 'DM2 — fase avançada', 'T2DM — advanced stage', 'HbA1c > 9% ou sintomas', 'HbA1c > 9% or symptoms', 30, false),
  ('comorbilidades', 'dcv', 'Doença cardiovascular estabelecida', 'Established cardiovascular disease', 'EAM, AVC, DAP', 'MI, stroke, PAD', 10, false),
  ('comorbilidades', 'drc', 'Doença renal crónica', 'Chronic kidney disease', 'TFG 30–60', 'eGFR 30–60', 20, false),
  ('comorbilidades', 'ic', 'Insuficiência cardíaca', 'Heart failure', 'FE reduzida ou preservada', 'Reduced or preserved EF', 30, false),
  ('comorbilidades', 'obes', 'Obesidade', 'Obesity', 'IMC ≥ 30', 'BMI ≥ 30', 40, false),
  ('situacoes-especiais', 'gravidez', 'Gravidez / lactação', 'Pregnancy / lactation', '', '', 10, false)
) AS v(group_slug, slug, name_pt, name_en, note_pt, note_en, sort_order, req)
JOIN public.comparison_groups g ON g.slug = v.group_slug
ON CONFLICT (group_id, slug) DO NOTHING;
