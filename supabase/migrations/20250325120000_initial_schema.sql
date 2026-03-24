-- Initial schema for Football / League Manager app
-- Indexes: common filter/join columns (query-*, schema-* best practices)
-- RLS: enabled, no policies for anon/authenticated — deny direct PostgREST access;
--      server uses service_role which bypasses RLS.

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.users (
  id uuid primary key default gen_random_uuid(),
  username text not null unique,
  password text not null,
  is_admin boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.tournaments (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  tournament_date date null,
  created_at timestamptz not null default now()
);

create table public.teams (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.tournaments (id) on delete cascade,
  name text not null,
  jersey_color text not null default '#ffffff'
);

create table public.players (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz not null default now()
);

create table public.team_players (
  team_id uuid not null references public.teams (id) on delete cascade,
  player_id uuid not null references public.players (id) on delete cascade,
  primary key (team_id, player_id)
);

create table public.matches (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.tournaments (id) on delete cascade,
  team_a_id uuid not null references public.teams (id) on delete cascade,
  team_b_id uuid not null references public.teams (id) on delete cascade,
  team_a_name text not null,
  team_b_name text not null,
  start_time timestamptz null,
  match_order integer not null default 0,
  match_type text not null default 'normal',
  score_a integer null,
  score_b integer null,
  status text not null default 'scheduled',
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Indexes (FK / filter columns used in API queries)
-- ---------------------------------------------------------------------------

create index idx_teams_tournament_id on public.teams (tournament_id);

create index idx_matches_tournament_id on public.matches (tournament_id);
create index idx_matches_tournament_match_order on public.matches (tournament_id, match_order);

create index idx_team_players_team_id on public.team_players (team_id);
create index idx_team_players_player_id on public.team_players (player_id);

create index idx_tournaments_date_desc on public.tournaments (tournament_date desc nulls last);

create index idx_players_name on public.players (name);

-- ---------------------------------------------------------------------------
-- Row Level Security — defense in depth when not using service_role
-- ---------------------------------------------------------------------------

alter table public.users enable row level security;
alter table public.tournaments enable row level security;
alter table public.teams enable row level security;
alter table public.players enable row level security;
alter table public.team_players enable row level security;
alter table public.matches enable row level security;

-- No policies: anon and authenticated JWT roles cannot read/write via PostgREST.
-- Backend uses SUPABASE_SERVICE_ROLE_KEY which bypasses RLS.
