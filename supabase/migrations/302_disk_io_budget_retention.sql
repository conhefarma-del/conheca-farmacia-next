-- =====================================================================
-- 302_disk_io_budget_retention.sql
-- Objectivo: reduzir o consumo de "Disk IO budget" do projecto.
--
-- Contexto (2026-12-02): 120 MB dos 158 MB da base de dados eram
-- histórico interno das extensões, não dados de aplicação:
--   net._http_response   77 MB (360 linhas vivas, ~0.5 MB de dados reais)
--   cron.job_run_details 43 MB (52 939 linhas, sem retenção)
--
-- Causa: o job pg_cron 'webhook-deliveries' corria a cada minuto
-- (49 629 execuções em 35 dias) e chamava a API do localizador mesmo com a
-- fila localizador.webhook_deliveries vazia (0 linhas no momento da análise).
-- Cada execução escrevia 1 linha em cron.job_run_details + 1 pedido em
-- net.http_request_queue + 1 resposta em net._http_response.
--
-- Alterações:
--   1. public.disk_io_retention(): retenção diária do histórico pg_cron/pg_net.
--   2. cron job 'webhook-deliveries': mantém o schedule de 1 minuto, mas só
--      dispara HTTP quando existe entrega pendente e elegível. Sem fila, o
--      job não faz I/O de rede nem escreve em pg_net.
--   3. cron job 'disk-io-retention': corre a retenção todos os dias às 03:15.
-- =====================================================================

create or replace function public.disk_io_retention()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_runs integer;
  v_resp integer;
begin
  -- pg_cron guarda cada execução para sempre; manter 3 dias é suficiente
  -- para depurar e limita o crescimento a ~4 MB.
  delete from cron.job_run_details
  where start_time < now() - interval '3 days';
  get diagnostics v_runs = row_count;

  -- pg_net.ttl = '6 hours' já apaga as respostas, mas só quando o worker
  -- interno corre; apagar explicitamente garante que a tabela não deriva.
  delete from net._http_response
  where created < now() - interval '6 hours';
  get diagnostics v_resp = row_count;

  raise log 'disk_io_retention: job_run_details=%, http_response=%', v_runs, v_resp;
end;
$$;

revoke all on function public.disk_io_retention() from public, anon, authenticated;

comment on function public.disk_io_retention() is
  'Retenção diária do histórico pg_cron/pg_net para conter o Disk IO budget.';

-- Webhook worker: mesmo schedule, mas sem pedido HTTP quando não há nada
-- a entregar. A condição é conservadora — se existir uma entrega elegível,
-- o comportamento é idêntico ao anterior (latência máxima continua 1 minuto).
select cron.schedule(
  'webhook-deliveries',
  '* * * * *',
  $cmd$
  select net.http_get(
    url := 'https://localizador.conhecafarmacia.com/api/cron/webhooks?worker=pg_cron',
    headers := jsonb_build_object(
      'Authorization',
      'Bearer ' || btrim(
        (select decrypted_secret from vault.decrypted_secrets where name = 'cron_webhook_secret'),
        E' \n\r\t'
      ),
      'User-Agent', 'pg_net (Supabase cron)'
    ),
    timeout_milliseconds := 30000
  ) as request_id
  where exists (
    select 1 from vault.decrypted_secrets where name = 'cron_webhook_secret'
  )
  and exists (
    select 1
    from localizador.webhook_deliveries d
    where d.delivered_at is null
      and d.next_attempt_at <= now()
      and d.attempts < d.max_attempts
  )
  $cmd$
);

-- Retenção diária do histórico interno.
select cron.schedule(
  'disk-io-retention',
  '15 3 * * *',
  'select public.disk_io_retention();'
);
