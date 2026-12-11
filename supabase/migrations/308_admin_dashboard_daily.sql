-- =====================================================================
-- 308_admin_dashboard_daily.sql
-- Objectivo: dar ao dashboard do admin uma série por dia, para o gráfico de
-- actividade deixar de ser "duas barras para um período".
--
-- Porquê uma RPC e não uma consulta normal: o PostgREST não faz GROUP BY,
-- por isso o dashboard só sabia pedir totais com `head: true`. A agregação
-- tem de viver na base de dados.
--
-- Contrato:
--   admin_dashboard_daily(p_days int) → (dia date, visitas int, inscricoes int)
--   * Um ponto por dia, com dias vazios incluídos (generate_series), para a
--     linha do gráfico não ter buracos.
--   * A janela termina hoje e tem `p_days` dias, hoje incluído.
--   * `p_days` fica preso a 2..400: 400 dias cabe na retenção de page_views
--     (13 meses, migration 303) e o mínimo de 2 garante os dois pontos que
--     uma linha precisa para ser desenhada.
--
-- Segurança: `security invoker` (o omissão). A RLS de page_views (migration
-- 014) e a de inscricoes continuam a ser aplicadas, por isso a série só
-- aparece a quem já pode ler as tabelas — ou seja, a um admin. Anon e
-- authenticated não recebem EXECUTE, para a função não entrar no contrato
-- público por omissão.
--
-- Fuso: os dias são de Angola (Africa/Luanda, UTC+1 e sem hora de Verão).
-- Sem isto, uma visita às 23h30 contava no dia seguinte.
-- =====================================================================

begin;

create or replace function public.admin_dashboard_daily(p_days int default 7)
returns table (dia date, visitas int, inscricoes int)
language sql
stable
set search_path = ''
as $$
  with params as (
    select
      least(greatest(coalesce(p_days, 7), 2), 400) as n,
      (now() at time zone 'Africa/Luanda')::date as hoje
  ),
  janela as (
    select g::date as dia
    from params,
         generate_series(
           (params.hoje - (params.n - 1))::timestamp,
           params.hoje::timestamp,
           interval '1 day'
         ) as g
  )
  select
    j.dia,
    coalesce((
      select count(*)
      from public.page_views p
      where p.created_at >= (j.dia::timestamp at time zone 'Africa/Luanda')
        and p.created_at <  ((j.dia + 1)::timestamp at time zone 'Africa/Luanda')
    ), 0)::int as visitas,
    coalesce((
      select count(*)
      from public.inscricoes i
      where i.created_at >= (j.dia::timestamp at time zone 'Africa/Luanda')
        and i.created_at <  ((j.dia + 1)::timestamp at time zone 'Africa/Luanda')
    ), 0)::int as inscricoes
  from janela j
  order by j.dia;
$$;

comment on function public.admin_dashboard_daily(int) is
  'Série diária (visitas e inscrições) do dashboard do admin. Dias de Angola.';

revoke all on function public.admin_dashboard_daily(int) from public;
revoke all on function public.admin_dashboard_daily(int) from anon;
revoke all on function public.admin_dashboard_daily(int) from authenticated;

-- `authenticated` chega: a RLS das duas tabelas só deixa ler a quem está na
-- admin_users. O service_role existe para scripts e testes.
grant execute on function public.admin_dashboard_daily(int) to authenticated;
grant execute on function public.admin_dashboard_daily(int) to service_role;

commit;
