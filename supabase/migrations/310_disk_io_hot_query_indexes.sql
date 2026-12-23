-- =====================================================================
-- 310_disk_io_hot_query_indexes.sql
-- Objectivo: eliminar os seq scans + sorts das listagens públicas/admin
-- das tabelas de fármacos (e flashcards).
--
-- Contexto (2026-12-23, pg_stat_statements acumulado desde 2026-04-18):
--   drug_interactions          seq_scan 16 609 / seq_tup_read 11,9 M
--   drugs                      seq_scan 19 961 / seq_tup_read  6,6 M
--   drug_disease_interactions  seq_scan  7 982 / seq_tup_read  4,9 M
--   drug_food_interactions     seq_scan  7 855 / seq_tup_read  3,4 M
--   drug_pregnancy_info        seq_scan  6 338 / seq_tup_read  2,0 M
--   flashcards                 seq_scan  2 882
--
-- As queries PostgREST filtram sempre por (status, is_archived) e várias
-- ordenam por severity / sort_order / name_pt com LIMIT. Sem índice
-- composto, o plano é Seq Scan + Sort em cada chamada.
--
-- Os índices são pequenos (~40-100 kB cada) e as tabelas mudam pouco
-- (conteúdo editorial), por isso o custo de escrita é desprezável.
-- =====================================================================

-- Lista pública / admin: WHERE status AND is_archived ORDER BY severity
create index if not exists idx_drug_interactions_status_arch_severity
  on public.drug_interactions (status, is_archived, severity);

-- Lista pública / admin: WHERE status AND is_archived ORDER BY sort_order
create index if not exists idx_drug_disease_interactions_status_arch_sort
  on public.drug_disease_interactions (status, is_archived, sort_order);

create index if not exists idx_drug_food_interactions_status_arch_sort
  on public.drug_food_interactions (status, is_archived, sort_order);

-- Lista pública / admin: WHERE status AND is_archived (sem ORDER BY)
create index if not exists idx_drug_pregnancy_info_status_arch
  on public.drug_pregnancy_info (status, is_archived);

create index if not exists idx_drug_pharmacology_status_arch
  on public.drug_pharmacology (status, is_archived);

-- Listas de fármacos: WHERE status AND is_archived ORDER BY name_pt
-- e variante filtrada por class_id.
create index if not exists idx_drugs_status_arch_name
  on public.drugs (status, is_archived, name_pt);

create index if not exists idx_drugs_class_status_arch_name
  on public.drugs (class_id, status, is_archived, name_pt);

-- Flashcards: WHERE status AND is_archived (listagens)
create index if not exists idx_flashcards_status_arch
  on public.flashcards (status, is_archived);
