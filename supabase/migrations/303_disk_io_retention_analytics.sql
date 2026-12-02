-- =====================================================================
-- 303_disk_io_retention_analytics.sql
-- Objectivo: estender a retenção diária (migration 302) às duas tabelas
-- de aplicação que crescem com o tráfego e não tinham qualquer limite.
--
-- Janelas escolhidas a partir de quem lê os dados (não por palpite):
--   page_views    — getPageViewsByPeriod() em lib/actions/dashboard.js
--                   tem um período 'year' (12 meses) → manter 13 meses
--                   (400 dias) para o gráfico anual nunca perder dados.
--   auth_attempts — lida só por check_rate_limit() e check_gate_lockout()
--                   (migration 031), com janelas de 300 s → 30 dias é
--                   folgado para depurar lockouts e limita o crescimento.
--
-- Notas de implementação:
--   * Remoção em lotes de 5 000 linhas (máx. 40 por execução) para não
--     manter locks longos nem gerar um pico de WAL na primeira limpeza.
--   * Sem índice novo em auth_attempts.created_at: a tabela cresce ~15
--     linhas/dia (~6 600/ano), o varrimento diário custa poucas páginas, e
--     um índice custaria uma escrita por tentativa de login, para sempre.
--   * page_views já tem idx_page_views_created_at, portanto a limpeza é
--     indexada.
-- =====================================================================

create or replace function public.disk_io_retention()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  c_page_views_keep    constant interval := interval '400 days';
  c_auth_attempts_keep constant interval := interval '30 days';
  c_batch              constant integer  := 5000;
  c_max_batches        constant integer  := 40;

  v_cutoff_pv  timestamptz;
  v_cutoff_aa  timestamptz;
  v_runs       integer;
  v_resp       integer;
  v_page_views integer := 0;
  v_auth       integer := 0;
  v_batch_rows integer;
  v_batches    integer := 0;
begin
  -- 1) Histórico pg_cron (3 dias chegam para depurar; ~4 MB em regime).
  delete from cron.job_run_details
  where start_time < now() - interval '3 days';
  get diagnostics v_runs = row_count;

  -- 2) Histórico pg_net (alinha com pg_net.ttl = 6 hours).
  delete from net._http_response
  where created < now() - interval '6 hours';
  get diagnostics v_resp = row_count;

  -- 3) page_views — 13 meses, para preservar o período 'year' do dashboard.
  v_cutoff_pv := now() - c_page_views_keep;
  loop
    exit when v_batches >= c_max_batches;

    delete from public.page_views
    where ctid in (
      select ctid
      from public.page_views
      where created_at < v_cutoff_pv
      order by created_at
      limit c_batch
    );

    get diagnostics v_batch_rows = row_count;
    v_page_views := v_page_views + v_batch_rows;
    v_batches := v_batches + 1;
    exit when v_batch_rows = 0;
  end loop;

  -- 4) auth_attempts — 30 dias (janelas de rate limit são de 300 s).
  v_cutoff_aa := now() - c_auth_attempts_keep;
  v_batches := 0;
  loop
    exit when v_batches >= c_max_batches;

    delete from public.auth_attempts
    where ctid in (
      select ctid
      from public.auth_attempts
      where created_at < v_cutoff_aa
      order by created_at
      limit c_batch
    );

    get diagnostics v_batch_rows = row_count;
    v_auth := v_auth + v_batch_rows;
    v_batches := v_batches + 1;
    exit when v_batch_rows = 0;
  end loop;

  raise log 'disk_io_retention: job_run_details=%, http_response=%, page_views=%, auth_attempts=%',
    v_runs, v_resp, v_page_views, v_auth;
end;
$$;

revoke all on function public.disk_io_retention() from public, anon, authenticated;

comment on function public.disk_io_retention() is
  'Retenção diária: pg_cron/pg_net (3d/6h), page_views (400d), auth_attempts (30d).';
