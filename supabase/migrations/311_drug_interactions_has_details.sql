-- =====================================================================
-- 311_drug_interactions_has_details.sql
-- Objectivo: otimizar getPublishedInteractions() em lib/actions/interacoes.js.
--
-- Antes: para saber quais interações têm detalhe, a action fazia
--   select id from drug_interactions where NOT explanation_pt = '' OR ...
--   (14 colunas de texto, todas TOAST-able) AND status AND is_archived
-- com 6 074 chamadas acumuladas, média 104 ms (o planner lê as 14 colunas
-- em todas as linhas publicadas).
--
-- Depois: coluna gerada `has_details` (mantida pelo Postgres em cada
-- insert/update) + índice parcial que cobre a query só com o `id`.
-- A semântica mantém-se: true quando pelo menos um dos 14 campos de
-- detalhe é diferente de string vazia.
-- =====================================================================

alter table public.drug_interactions
  add column if not exists has_details boolean
  generated always as (
    explanation_pt <> '' or explanation_en <> ''
    or mechanism_pt <> '' or mechanism_en <> ''
    or management_pt <> '' or management_en <> ''
    or monitoring_pt <> '' or monitoring_en <> ''
    or red_flags_pt <> '' or red_flags_en <> ''
    or source_pt <> '' or source_en <> ''
    or summary_pro_pt <> '' or summary_pro_en <> ''
  ) stored;

create index if not exists idx_drug_interactions_published_has_details
  on public.drug_interactions (id)
  where has_details and status = 'published' and is_archived = false;
