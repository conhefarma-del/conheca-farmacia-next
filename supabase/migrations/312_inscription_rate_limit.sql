-- =====================================================================
-- 312_inscription_rate_limit.sql
-- Objectivo: limite de tentativas de inscrição que não penaliza IPs
-- partilhados (Wi-Fi de escola/empresa, CGNAT de operadora móvel).
--
-- Porque: check_rate_limit (031) conta 5 tentativas/5 min por IP OU por
-- email, incluindo sucessos. Num pico de inscrições, o 6.º utilizador
-- atrás do mesmo IP ficava bloqueado.
--
-- Novo limite (só para attempt = 'inscription'):
--   * por email: 5 tentativas em 5 min (todas contam; o email é único
--     por evento de qualquer forma, por isso não afeta outros utilizadores);
--   * por IP: 20 FALHAS (success = false) em 5 min. Sucessos (inscrições
--     confirmadas ou entrada na lista de espera) não contam.
--
-- A função partilhada check_rate_limit fica intacta (login, feedback,
-- newsletter, analytics continuam a usá-la).
-- =====================================================================

create or replace function public.check_inscription_rate_limit(
  p_ip inet default null,
  p_email_hash text default null,
  p_email_max integer default 5,
  p_ip_fail_max integer default 20,
  p_window_seconds integer default 300
)
returns boolean
language sql
stable
security definer
set search_path = 'public'
as $$
  select
    coalesce(
      (
        select count(*) >= p_email_max
        from public.auth_attempts
        where attempt = 'inscription'
          and created_at > now() - (p_window_seconds || ' seconds')::interval
          and p_email_hash is not null
          and email = p_email_hash
      ),
      false
    )
    or
    coalesce(
      (
        select count(*) >= p_ip_fail_max
        from public.auth_attempts
        where attempt = 'inscription'
          and success = false
          and created_at > now() - (p_window_seconds || ' seconds')::interval
          and p_ip is not null
          and ip = p_ip
      ),
      false
    );
$$;

revoke all on function public.check_inscription_rate_limit(inet, text, integer, integer, integer)
  from public, anon, authenticated;
grant execute on function public.check_inscription_rate_limit(inet, text, integer, integer, integer)
  to service_role;

comment on function public.check_inscription_rate_limit(inet, text, integer, integer, integer) is
  'Rate limit de inscrições: 5 tentativas/5min por email + 20 falhas/5min por IP (sucessos não contam para o IP).';
