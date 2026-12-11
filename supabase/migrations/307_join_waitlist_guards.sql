-- 307: guardas do join_waitlist
--
-- A 301 aceitava lista de espera em qualquer evento publicado, mesmo com
-- vagas livres e mesmo depois de o evento acontecer. Agora que o botão de
-- espera está na página do evento (só aparece quando está cheio), a RPC
-- passa a ser a fonte de verdade das mesmas condições:
--
--   not_full            -> ainda há vagas; inscrever em vez de esperar
--   event_started       -> o evento já aconteceu
--   registration_closed -> inscrições fechadas no admin
--   event_not_found     -> inexistente, não publicado ou arquivado
--
-- As guardas correm dentro do mesmo lock (`for update` no evento) da
-- verificação de duplicados e do insert, para que duas chamadas concorrentes
-- não consigam entrar na fila de um evento que acabou de ficar cheio.

begin;

create or replace function public.join_waitlist(
  p_evento_id uuid,
  p_email text,
  p_form jsonb
)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_slug text;
  v_capacity int;
  v_date date;
  v_status text;
  v_archived boolean;
  v_registration boolean;
  v_confirmed int;
  v_email text := lower(trim(p_email));
begin
  if p_evento_id is null or v_email is null or length(v_email) = 0 then
    return 'invalid_input';
  end if;

  if p_form->>'faixa_etaria' = 'menor-18'
     and coalesce((p_form->>'menor_consentimento')::boolean, false) = false then
    return 'invalid_input';
  end if;

  select e.slug, e.capacity, e.date, e.status, e.is_archived, e.registration_enabled
    into v_slug, v_capacity, v_date, v_status, v_archived, v_registration
  from events e
  where e.id = p_evento_id
  for update;

  if not found
     or coalesce(v_status, 'published') <> 'published'
     or coalesce(v_archived, false) then
    return 'event_not_found';
  end if;

  if v_registration is false then
    return 'registration_closed';
  end if;

  if v_date is not null and v_date < current_date then
    return 'event_started';
  end if;

  -- Duplicado primeiro: quem já está na fila não deve receber «ainda há
  -- vagas» só porque uma vaga abriu entretanto.
  if exists (
    select 1 from inscricoes i
    where i.evento_id = p_evento_id
      and lower(i.email) = v_email
      and i.status in ('confirmada', 'lista_espera')
  ) then
    return 'duplicate';
  end if;

  -- Capacidade NULL = vagas ilimitadas: nunca está cheio.
  select count(*) into v_confirmed
  from inscricoes i
  where i.evento_id = p_evento_id
    and i.status = 'confirmada';

  if v_capacity is not null and v_confirmed < v_capacity then
    return 'not_full';
  end if;

  insert into inscricoes (
    nome, email, telefone, profissao, genero, faixa_etaria,
    nivel_escolaridade, menor_consentimento, origem_evento,
    evento_id, evento_slug, status, municipio, user_id, created_at
  ) values (
    p_form->>'nome',
    v_email,
    p_form->>'telefone',
    p_form->>'profissao',
    nullif(p_form->>'genero', ''),
    nullif(p_form->>'faixa_etaria', ''),
    nullif(p_form->>'nivel_escolaridade', ''),
    coalesce((p_form->>'menor_consentimento')::boolean, false),
    coalesce(nullif(p_form->>'origem_evento', ''), 'outro'),
    p_evento_id,
    coalesce(nullif(p_form->>'evento_slug', ''), v_slug),
    'lista_espera',
    nullif(p_form->>'municipio', ''),
    nullif(p_form->>'user_id', '')::uuid,
    now()
  );

  return 'ok';
exception
  when unique_violation then
    return 'duplicate';
end;
$$;

revoke all on function public.join_waitlist(uuid, text, jsonb)
  from public, anon, authenticated;
grant execute on function public.join_waitlist(uuid, text, jsonb)
  to service_role;

commit;
