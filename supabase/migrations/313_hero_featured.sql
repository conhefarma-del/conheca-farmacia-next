-- 313: destaque no Hero da homepage (campos separados de featured_langs)
--
-- O bloco "Eventos em Destaque" usa `featured_langs`. O Hero (topo da
-- homepage) passa a ter destaque próprio:
--   - hero_featured_langs TEXT[] NOT NULL DEFAULT '{}' — idiomas em que o
--     evento aparece no Hero (pt/en).
--   - hero_order INT — ordem numérica (menor aparece primeiro; NULL = fim).
--
-- O RPC público `get_events_with_inscription_counts` passa a projectar as
-- duas colunas novas. O shape de RETURNS TABLE muda, por isso é obrigatório
-- DROP FUNCTION antes do CREATE.
--
-- Idempotente: ADD COLUMN IF NOT EXISTS, constraint via pg_constraint,
-- CREATE INDEX IF NOT EXISTS, DROP FUNCTION IF EXISTS.

begin;

-- ---------------------------------------------------------------------
-- 1. Colunas
-- ---------------------------------------------------------------------
alter table public.events
  add column if not exists hero_featured_langs text[] not null default array[]::text[],
  add column if not exists hero_order integer;

comment on column public.events.hero_featured_langs is 'Idiomas em que o evento aparece no Hero da homepage (pt/en). Migration 313.';
comment on column public.events.hero_order is 'Ordem no Hero (menor primeiro; NULL = fim). Migration 313.';

-- ---------------------------------------------------------------------
-- 2. CHECK: hero_featured_langs <@ ARRAY['pt','en']
-- ---------------------------------------------------------------------
do $$
begin
  if not exists (
    select 1
    from pg_constraint c
    join pg_class t on t.oid = c.conrelid
    join pg_namespace n on n.oid = t.relnamespace
    where n.nspname = 'public'
      and t.relname = 'events'
      and c.conname = 'events_hero_featured_langs_check'
  ) then
    alter table public.events
      add constraint events_hero_featured_langs_check
      check (hero_featured_langs <@ array['pt', 'en']::text[]);
  end if;
end $$;

-- ---------------------------------------------------------------------
-- 3. Índice GIN (filtro por idioma no Hero)
-- ---------------------------------------------------------------------
create index if not exists events_hero_featured_langs_gin
  on public.events using gin (hero_featured_langs);

-- ---------------------------------------------------------------------
-- 4. RPC público — projecta hero_featured_langs e hero_order
-- ---------------------------------------------------------------------
drop function if exists public.get_events_with_inscription_counts();

create function public.get_events_with_inscription_counts()
returns table (
  id uuid, slug text, title text, excerpt text, image_url text,
  category text, category_label text, date date,
  "time" time without time zone, end_time time without time zone,
  location text, type text, capacity integer, hosts jsonb, status text,
  featured_langs text[], hero_featured_langs text[], hero_order integer,
  registration_link text,
  platform text, access_link text, meeting_id text, password text,
  materials text, topic text, registration_enabled boolean,
  inscription_count bigint
)
language plpgsql
security definer
set search_path to 'public'
as $function$
begin
  return query
  select
    e.id, e.slug, e.title, e.excerpt, e.image_url,
    e.category, e.category_label, e.date, e.time, e.end_time,
    e.location, e.type, e.capacity, e.hosts, e.status,
    e.featured_langs, e.hero_featured_langs, e.hero_order, e.registration_link,
    e.platform, e.access_link, e.meeting_id, e.password, e.materials,
    e.topic, e.registration_enabled,
    count(i.id)::bigint as inscription_count
  from events e
  left join inscricoes i
    on i.evento_id = e.id
   and i.status = 'confirmada'
  where e.status = 'published'
  group by e.id, e.slug, e.title, e.excerpt, e.image_url,
    e.category, e.category_label, e.date, e.time, e.end_time,
    e.location, e.type, e.capacity, e.hosts, e.status,
    e.featured_langs, e.hero_featured_langs, e.hero_order, e.registration_link,
    e.platform, e.access_link, e.meeting_id, e.password, e.materials,
    e.topic, e.registration_enabled
  order by e.date asc;
end;
$function$;

commit;
