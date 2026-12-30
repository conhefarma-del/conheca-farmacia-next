-- =====================================================================
-- 314 — Organizações em eventos: Patrocinadores, Parceiros e Apoios
--
-- Permite associar organizações (reutilizáveis entre eventos) a eventos.
-- Três tipos fixos (kind): 'patrocinador' | 'parceiro' | 'apoio_institucional'.
-- Os níveis de destaque são configuráveis no admin, por tipo
-- (event_organization_tiers), e cada organização pertence a um nível
-- opcional. A página de detalhe do evento mostra os cards expansivos
-- agrupados por tipo e por nível.
--
-- Idempotente: IF NOT EXISTS, DROP POLICY IF EXISTS.
-- =====================================================================

begin;

-- ---------------------------------------------------------------------
-- 1. Níveis de destaque configuráveis (por tipo de organização)
-- ---------------------------------------------------------------------
create table if not exists public.event_organization_tiers (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('patrocinador', 'parceiro', 'apoio_institucional')),
  name_pt text not null,
  name_en text not null default '',
  position integer not null default 0,
  created_at timestamptz not null default now(),
  unique (kind, name_pt)
);

comment on table public.event_organization_tiers is
  'Níveis de destaque configuráveis por tipo de organização (ex.: Destaque, Ouro, Prata). Migration 314.';

-- ---------------------------------------------------------------------
-- 2. Organizações (reutilizáveis entre eventos)
-- ---------------------------------------------------------------------
create table if not exists public.event_organizations (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('patrocinador', 'parceiro', 'apoio_institucional')),
  name text not null,
  logo_url text,
  description_pt text,
  description_en text,
  website_url text,
  instagram_url text,
  linkedin_url text,
  facebook_url text,
  tier_id uuid references public.event_organization_tiers(id) on delete set null,
  is_archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.event_organizations is
  'Organizações (patrocinadores, parceiros, apoios institucionais) reutilizáveis entre eventos. Migration 314.';

create index if not exists event_organizations_kind_idx on public.event_organizations (kind);
create index if not exists event_organizations_tier_idx on public.event_organizations (tier_id);

-- ---------------------------------------------------------------------
-- 3. Ligação evento ↔ organização
-- ---------------------------------------------------------------------
create table if not exists public.event_organization_links (
  event_id uuid not null references public.events(id) on delete cascade,
  organization_id uuid not null references public.event_organizations(id) on delete cascade,
  position integer not null default 0,
  created_at timestamptz not null default now(),
  primary key (event_id, organization_id)
);

create index if not exists event_organization_links_event_idx
  on public.event_organization_links (event_id);
create index if not exists event_organization_links_org_idx
  on public.event_organization_links (organization_id);

-- ---------------------------------------------------------------------
-- 4. RLS
-- ---------------------------------------------------------------------
alter table public.event_organization_tiers enable row level security;
alter table public.event_organizations enable row level security;
alter table public.event_organization_links enable row level security;

-- Admin: acesso total (sessão autenticada + linha em admin_users)
drop policy if exists admin_all_event_organization_tiers on public.event_organization_tiers;
create policy admin_all_event_organization_tiers on public.event_organization_tiers
  for all to authenticated
  using (exists (select 1 from public.admin_users where user_id = auth.uid()))
  with check (exists (select 1 from public.admin_users where user_id = auth.uid()));

drop policy if exists admin_all_event_organizations on public.event_organizations;
create policy admin_all_event_organizations on public.event_organizations
  for all to authenticated
  using (exists (select 1 from public.admin_users where user_id = auth.uid()))
  with check (exists (select 1 from public.admin_users where user_id = auth.uid()));

drop policy if exists admin_all_event_organization_links on public.event_organization_links;
create policy admin_all_event_organization_links on public.event_organization_links
  for all to authenticated
  using (exists (select 1 from public.admin_users where user_id = auth.uid()))
  with check (exists (select 1 from public.admin_users where user_id = auth.uid()));

-- Leitura pública
drop policy if exists anon_read_event_organization_tiers on public.event_organization_tiers;
create policy anon_read_event_organization_tiers on public.event_organization_tiers
  for select to anon, authenticated
  using (true);

drop policy if exists anon_read_event_organizations on public.event_organizations;
create policy anon_read_event_organizations on public.event_organizations
  for select to anon, authenticated
  using (not is_archived);

drop policy if exists anon_read_event_organization_links on public.event_organization_links;
create policy anon_read_event_organization_links on public.event_organization_links
  for select to anon, authenticated
  using (true);

-- ---------------------------------------------------------------------
-- 5. Seed: níveis por omissão (configuráveis/removíveis no admin)
-- ---------------------------------------------------------------------
insert into public.event_organization_tiers (kind, name_pt, name_en, position)
values
  ('patrocinador', 'Destaque', 'Featured', 10),
  ('patrocinador', 'Ouro', 'Gold', 20),
  ('patrocinador', 'Prata', 'Silver', 30),
  ('patrocinador', 'Apoio', 'Supporter', 40),
  ('parceiro', 'Parceiro', 'Partner', 10),
  ('apoio_institucional', 'Apoio Institucional', 'Institutional Support', 10)
on conflict (kind, name_pt) do nothing;

commit;
