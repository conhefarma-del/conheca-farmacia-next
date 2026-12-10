-- 306: confirmação de presença e promoção em lote da lista de espera
--
-- 1. `inscricoes.presenca_estado` separa o RSVP (antes do evento) de
--    `compareceu` (presença real, que habilita o certificado). Valores:
--    pendente | confirmou | nao_vai.
-- 2. `promote_waitlist(evento, slots)` é a única porta de promoção: ordena
--    por `created_at`, bloqueia a linha do evento (mesma ordem
--    events -> inscricoes da RPC de inscrição) e devolve os ids promovidos.
-- 3. `cancel_inscription` passa a promover todas as vagas livres e devolve
--    `promoted_ids` (mantém `promoted_id` para compatibilidade).
-- 4. `set_event_capacity` promove dentro da própria transacção e devolve os
--    ids — aumentar a capacidade abre vagas para a fila.
-- 5. `set_presence` aplica a resposta do email; «nao_vai» cancela e promove.
--
-- Nada aqui envia emails: as Server Actions usam os ids devolvidos para
-- chamar a Edge `send-event-email`. Uma falha de email nunca desfaz a vaga.

begin;

-- ---------------------------------------------------------------------
-- 1. Estado de confirmação
-- ---------------------------------------------------------------------
alter table public.inscricoes
  add column if not exists presenca_estado text not null default 'pendente',
  add column if not exists presenca_confirmada_em timestamptz,
  add column if not exists email_rsvp_enviado_em timestamptz,
  add column if not exists promovida_em timestamptz;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'inscricoes_presenca_estado_check'
      and conrelid = 'public.inscricoes'::regclass
  ) then
    alter table public.inscricoes
      add constraint inscricoes_presenca_estado_check
      check (presenca_estado in ('pendente', 'confirmou', 'nao_vai'));
  end if;
end $$;

-- Quem já tem presença marcada compareceu: o RSVP passa a «confirmou».
-- As restantes ficam «pendente» (não inventamos uma resposta que não houve).
update public.inscricoes
set presenca_estado = 'confirmou'
where compareceu is true
  and status <> 'cancelada'
  and presenca_estado = 'pendente';

-- ---------------------------------------------------------------------
-- 2. Índice da fila
-- ---------------------------------------------------------------------
create index if not exists idx_inscricoes_lista_espera
  on public.inscricoes (evento_id, created_at)
  where status = 'lista_espera';

-- ---------------------------------------------------------------------
-- 3. Promoção em lote
-- ---------------------------------------------------------------------
-- `p_slots` nulo = todas as vagas livres (capacidade - confirmadas). Com
-- capacidade ilimitada, promove a fila inteira até `p_slots` (ou toda, se
-- nulo). Nunca promove com o evento arquivado ou com inscrições fechadas,
-- para não contradizer o `join_waitlist`.
create or replace function public.promote_waitlist(
  p_evento_id uuid,
  p_slots int default null
)
returns table (id text)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_capacity int;
  v_archived boolean;
  v_registration boolean;
  v_confirmed int;
  v_waiting int;
  v_free int;
begin
  if p_evento_id is null then
    return;
  end if;

  select e.capacity, e.is_archived, e.registration_enabled
    into v_capacity, v_archived, v_registration
  from events e
  where e.id = p_evento_id
  for update;

  if not found then
    return;
  end if;

  if coalesce(v_archived, false) or v_registration is false then
    return;
  end if;

  select count(*) into v_confirmed
  from inscricoes i
  where i.evento_id = p_evento_id
    and i.status = 'confirmada';

  select count(*) into v_waiting
  from inscricoes i
  where i.evento_id = p_evento_id
    and i.status = 'lista_espera';

  if v_waiting = 0 then
    return;
  end if;

  if v_capacity is null then
    v_free := v_waiting;
  else
    v_free := v_capacity - v_confirmed;
  end if;

  if p_slots is not null then
    v_free := least(v_free, p_slots);
  end if;

  if v_free is null or v_free <= 0 then
    return;
  end if;

  return query
  with candidates as (
    select i.id
    from inscricoes i
    where i.evento_id = p_evento_id
      and i.status = 'lista_espera'
    order by i.created_at, i.id
    limit v_free
    for update skip locked
  ),
  promoted as (
    update inscricoes i
    set status = 'confirmada',
        promovida_em = now()
    from candidates c
    where i.id = c.id
    returning i.id
  )
  select p.id::text from promoted p;
end;
$$;

revoke all on function public.promote_waitlist(uuid, int)
  from public, anon, authenticated;
grant execute on function public.promote_waitlist(uuid, int)
  to service_role;

-- ---------------------------------------------------------------------
-- 4. Cancelamento: promove todas as vagas livres
-- ---------------------------------------------------------------------
-- O tipo de retorno muda (promoted_ids), por isso a função é recriada. O
-- contrato antigo (`promoted_id`) mantém-se para os callers actuais.
drop function if exists public.cancel_inscription(text, text, uuid, text, boolean);

create function public.cancel_inscription(
  p_id text,
  p_email text,
  p_actor uuid default null,
  p_motivo text default null,
  p_is_admin boolean default false
)
returns table (code text, promoted_id text, promoted_ids text[])
language plpgsql
security definer
set search_path = public
as $$
declare
  v_event uuid;
  v_row_email text;
  v_status text;
  v_attended boolean;
  v_date date;
  v_promoted text[];
begin
  select i.evento_id, i.email, i.status, i.compareceu
    into v_event, v_row_email, v_status, v_attended
  from inscricoes i
  where i.id::text = p_id
  for update;

  if not found then
    return query select 'not_found'::text, null::text, null::text[];
    return;
  end if;

  if not p_is_admin
     and lower(trim(coalesce(v_row_email, ''))) <> lower(trim(coalesce(p_email, ''))) then
    return query select 'forbidden'::text, null::text, null::text[];
    return;
  end if;

  if v_status = 'cancelada' then
    return query select 'already_cancelled'::text, null::text, null::text[];
    return;
  end if;

  if v_attended then
    return query select 'attended'::text, null::text, null::text[];
    return;
  end if;

  if v_event is not null then
    select e.date into v_date
    from events e
    where e.id = v_event
    for update;

    if v_date is not null and v_date < current_date then
      return query select 'event_started'::text, null::text, null::text[];
      return;
    end if;
  end if;

  update inscricoes
  set status = 'cancelada',
      cancelada_em = now(),
      cancelada_por = p_actor,
      motivo_cancelamento = nullif(trim(coalesce(p_motivo, '')), ''),
      -- Quem estava confirmado e desiste passa a «nao_vai». Uma linha em
      -- lista de espera cancelada não ganha um estado de presença.
      presenca_estado = case
        when v_status = 'confirmada' then 'nao_vai'
        else presenca_estado
      end
  where id::text = p_id;

  if v_event is null then
    return query select 'ok'::text, null::text, null::text[];
    return;
  end if;

  select coalesce(array_agg(p.id), '{}'::text[])
    into v_promoted
  from public.promote_waitlist(v_event, null) p;

  return query select
    'ok'::text,
    case when coalesce(array_length(v_promoted, 1), 0) > 0 then v_promoted[1] else null end,
    v_promoted;
end;
$$;

revoke all on function public.cancel_inscription(text, text, uuid, text, boolean)
  from public, anon, authenticated;
grant execute on function public.cancel_inscription(text, text, uuid, text, boolean)
  to service_role;

-- ---------------------------------------------------------------------
-- 5. Capacidade: promove dentro da transacção
-- ---------------------------------------------------------------------
create or replace function public.set_event_capacity(
  p_event_id uuid,
  p_capacity int,
  p_force boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count int;
  v_promoted text[];
begin
  if p_capacity is not null and p_capacity <= 0 then
    return jsonb_build_object('ok', false, 'code', 'invalid_capacity');
  end if;

  perform 1 from events where id = p_event_id for update;
  if not found then
    return jsonb_build_object('ok', false, 'code', 'event_not_found');
  end if;

  select count(*) into v_count
  from inscricoes
  where evento_id = p_event_id
    and status = 'confirmada';

  if p_capacity is not null and p_capacity < v_count and not p_force then
    return jsonb_build_object(
      'ok', false,
      'code', 'below_count',
      'count', v_count
    );
  end if;

  if p_force and p_capacity is not null and p_capacity < v_count then
    perform set_config('app.capacity_below_count_ok', 'on', true);
  end if;

  update events set capacity = p_capacity where id = p_event_id;

  perform set_config('app.capacity_below_count_ok', 'off', true);

  -- Passar de finita para ilimitada (capacity NULL) abre todas as vagas: a
  -- fila inteira é promovida. Reduzir ou manter não promove ninguém.
  select coalesce(array_agg(p.id), '{}'::text[])
    into v_promoted
  from public.promote_waitlist(p_event_id, null) p;

  return jsonb_build_object(
    'ok', true,
    'count', v_count,
    'promoted_ids', to_jsonb(v_promoted)
  );
end;
$$;

revoke all on function public.set_event_capacity(uuid, int, boolean)
  from public, anon, authenticated;
grant execute on function public.set_event_capacity(uuid, int, boolean)
  to service_role;

-- ---------------------------------------------------------------------
-- 6. Resposta do email (RSVP)
-- ---------------------------------------------------------------------
-- Autorizada pela Server Action: token assinado no caminho público, sessão
-- de admin no painel. `p_is_admin` só dispensa a comparação de email.
drop function if exists public.set_presence(text, text, uuid, boolean);

create function public.set_presence(
  p_id text,
  p_estado text,
  p_actor uuid default null,
  p_is_admin boolean default false
)
returns table (code text, promoted_id text, promoted_ids text[])
language plpgsql
security definer
set search_path = public
as $$
declare
  v_email text;
  v_status text;
  v_attended boolean;
begin
  if p_estado not in ('pendente', 'confirmou', 'nao_vai') then
    return query select 'invalid_state'::text, null::text, null::text[];
    return;
  end if;

  select i.email, i.status, i.compareceu
    into v_email, v_status, v_attended
  from inscricoes i
  where i.id::text = p_id
  for update;

  if not found then
    return query select 'not_found'::text, null::text, null::text[];
    return;
  end if;

  if v_status = 'cancelada' then
    return query select 'not_active'::text, null::text, null::text[];
    return;
  end if;

  -- Quem está na fila não tem lugar para confirmar: só pode sair dela.
  if v_status = 'lista_espera' and p_estado <> 'nao_vai' then
    return query select 'not_confirmed'::text, null::text, null::text[];
    return;
  end if;

  if p_estado = 'nao_vai' then
    if v_attended then
      return query select 'attended'::text, null::text, null::text[];
      return;
    end if;

    return query
    select c.code, c.promoted_id, c.promoted_ids
    from public.cancel_inscription(
      p_id,
      v_email,
      p_actor,
      'desistência',
      p_is_admin
    ) c;
    return;
  end if;

  update inscricoes
  set presenca_estado = p_estado,
      presenca_confirmada_em = case
        when p_estado = 'confirmou' then now()
        else null
      end
  where id::text = p_id;

  return query select 'ok'::text, null::text, null::text[];
end;
$$;

revoke all on function public.set_presence(text, text, uuid, boolean)
  from public, anon, authenticated;
grant execute on function public.set_presence(text, text, uuid, boolean)
  to service_role;

commit;
