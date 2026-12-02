-- =====================================================================
-- Queries de diagnóstico do Disk I/O budget (read-only).
-- Executar via Supabase Management API / SQL Editor.
-- Referência: docs/disk-io-budget/2026-12-02-disk-io-budget.md
-- =====================================================================

-- §1. Onde está o disco (o histórico de extensões aparece primeiro se houver regressão)
select n.nspname, c.relname,
       c.reltuples::bigint                                     as est_rows,
       pg_size_pretty(pg_total_relation_size(c.oid))           as total,
       pg_size_pretty(pg_relation_size(c.oid))                 as heap,
       pg_size_pretty(pg_total_relation_size(c.oid)
                      - pg_relation_size(c.oid))               as idx_toast
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where c.relkind = 'r'
  and (n.nspname in ('net', 'cron')
       or (n.nspname = 'public' and pg_total_relation_size(c.oid) > 100 * 1024))
order by pg_total_relation_size(c.oid) desc
limit 25;

select pg_size_pretty(pg_database_size('postgres')) as db_size,
       (select count(*) from cron.job_run_details)   as cron_run_rows,
       (select count(*) from net._http_response)     as http_response_rows;

-- §2. Top statements por escrita e por leitura (cumulativo desde stats_since)
with ranked as (
  select queryid, query, calls, rows,
         total_exec_time, mean_exec_time,
         shared_blks_read, shared_blks_written, shared_blks_dirtied,
         temp_blks_written,
         rank() over (order by shared_blks_written desc) as write_rank,
         rank() over (order by shared_blks_read    desc) as read_rank
  from extensions.pg_stat_statements
)
select left(regexp_replace(query, '\s+', ' ', 'g'), 140) as query,
       calls,
       round(total_exec_time::numeric, 0) as total_exec_ms,
       shared_blks_read, shared_blks_written, shared_blks_dirtied, temp_blks_written,
       write_rank, read_rank
from ranked
where write_rank <= 12 or read_rank <= 12
order by write_rank
limit 25;

-- §3. I/O físico por tipo de backend (PG17). Comparar deltas, não absolutos.
select backend_type, object, context,
       sum(reads) as reads, sum(writes) as writes,
       sum(writebacks) as writebacks, sum(extends) as extends
from pg_stat_io
group by 1, 2, 3
order by sum(writes) desc nulls last
limit 20;

-- §4. Jobs e histórico (quem escreve, com que frequência)
select jobid, jobname, schedule, active, left(command, 180) as command
from cron.job order by jobid;

select jobid, count(*) as runs, min(start_time) as first_run, max(start_time) as last_run
from cron.job_run_details group by jobid order by runs desc;

-- §5. Bloat / autovacuum nas tabelas internas
select n.nspname, s.relname, s.n_live_tup, s.n_dead_tup,
       s.n_tup_ins, s.n_tup_del, s.last_autovacuum, s.autovacuum_count,
       pg_size_pretty(pg_total_relation_size(s.relid)) as total
from pg_stat_user_tables s
join pg_class c on c.oid = s.relid
join pg_namespace n on n.oid = c.relnamespace
where n.nspname in ('net', 'cron')
order by pg_total_relation_size(s.relid) desc;

-- §6. Fila de webhooks (se isto volta a crescer, o job de minuto volta a ter trabalho)
select count(*)                                       as total,
       count(*) filter (where delivered_at is null)   as non_delivered,
       count(*) filter (where delivered_at is null
                          and attempts < max_attempts
                          and next_attempt_at <= now()) as due_now
from localizador.webhook_deliveries;

-- §7. Verificar retenção (esperado: 0 a poucas linhas em todas)
select 'cron.job_run_details (>3d)' as rule,
       count(*) as rows_outside_retention
from cron.job_run_details where start_time < now() - interval '3 days'
union all
select 'net._http_response (>6h)',
       count(*) from net._http_response where created < now() - interval '6 hours'
union all
select 'public.page_views (>400d)',
       count(*) from public.page_views where created_at < now() - interval '400 days'
union all
select 'public.auth_attempts (>30d)',
       count(*) from public.auth_attempts where created_at < now() - interval '30 days';

-- =====================================================================
-- Manutenção (não correr às cegas; ver §5.3 do relatório)
-- =====================================================================
-- select public.disk_io_retention();          -- retenção manual
-- vacuum full cron.job_run_details;           -- devolve espaço ao SO
-- vacuum full net._http_response;             -- idem
-- select extensions.pg_stat_statements_reset();  -- só após exportar evidência
