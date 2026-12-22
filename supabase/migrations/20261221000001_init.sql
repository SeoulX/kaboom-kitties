-- Kaboom Kitties — Phase 3 schema + RLS.
--
-- Security model:
--   * `games.state` holds the full, private authoritative GameState (hands, deck
--     order, See-the-Future peeks). It has RLS enabled with NO client policies,
--     so only the service-role server (which bypasses RLS) can read/write it.
--     Clients never read game state from the DB; they get a per-viewer SANITIZED
--     view from an authenticated server route, and a realtime "state_changed"
--     ping tells them when to refetch.
--   * Everything else is scoped to room membership via SECURITY DEFINER helpers
--     (which avoid RLS self-recursion).

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  username    text not null,
  created_at  timestamptz not null default now()
);

create table public.player_statistics (
  user_id       uuid primary key references auth.users (id) on delete cascade,
  games_played  int not null default 0,
  wins          int not null default 0,
  losses        int not null default 0,
  updated_at    timestamptz not null default now()
);

create table public.rooms (
  id           uuid primary key default gen_random_uuid(),
  code         text not null unique,
  host_id      uuid not null references auth.users (id) on delete cascade,
  status       text not null default 'WAITING'
               check (status in ('WAITING','READY','IN_PROGRESS','FINISHED','CANCELLED')),
  is_public    boolean not null default false,
  max_players  int not null default 5 check (max_players between 2 and 5),
  settings     jsonb not null default '{}'::jsonb,
  game_id      uuid,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index rooms_status_public_idx on public.rooms (status, is_public);

create table public.room_players (
  room_id    uuid not null references public.rooms (id) on delete cascade,
  user_id    uuid not null references auth.users (id) on delete cascade,
  seat       int not null,
  is_ready   boolean not null default false,
  joined_at  timestamptz not null default now(),
  primary key (room_id, user_id),
  unique (room_id, seat)
);

create table public.games (
  id             uuid primary key default gen_random_uuid(),
  room_id        uuid not null references public.rooms (id) on delete cascade,
  status         text not null,
  state          jsonb not null,            -- PRIVATE authoritative GameState
  state_version  int not null default 1,
  winner_id      text,                       -- engine player id (may be a bot)
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index games_room_idx on public.games (room_id);

alter table public.rooms
  add constraint rooms_game_fk foreign key (game_id) references public.games (id) on delete set null;

create table public.game_players (
  game_id    uuid not null references public.games (id) on delete cascade,
  player_id  text not null,                  -- engine player id
  user_id    uuid references auth.users (id) on delete set null, -- null for bots
  seat       int not null,
  is_bot     boolean not null default false,
  status     text not null default 'ACTIVE',
  primary key (game_id, player_id)
);
create index game_players_user_idx on public.game_players (user_id);

create table public.game_events (
  id          bigserial primary key,
  game_id     uuid not null references public.games (id) on delete cascade,
  seq         int not null,
  type        text not null,
  payload     jsonb not null default '{}'::jsonb,  -- public, non-secret only
  created_at  timestamptz not null default now(),
  unique (game_id, seq)
);
create index game_events_game_idx on public.game_events (game_id, seq);

-- Full-state snapshots for crash recovery. Service-role only (no client policies).
create table public.game_snapshots (
  id          bigserial primary key,
  game_id     uuid not null references public.games (id) on delete cascade,
  version     int not null,
  state       jsonb not null,
  created_at  timestamptz not null default now(),
  unique (game_id, version)
);

create table public.chat_messages (
  id          bigserial primary key,
  room_id     uuid not null references public.rooms (id) on delete cascade,
  user_id     uuid not null references auth.users (id) on delete cascade,
  username    text not null,
  body        text not null check (char_length(body) between 1 and 500),
  created_at  timestamptz not null default now()
);
create index chat_messages_room_idx on public.chat_messages (room_id, created_at);

-- ---------------------------------------------------------------------------
-- Helpers (SECURITY DEFINER to avoid RLS recursion)
-- ---------------------------------------------------------------------------

create or replace function public.is_room_member(_room uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.room_players
    where room_id = _room and user_id = auth.uid()
  );
$$;

create or replace function public.is_game_member(_game uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1
    from public.games g
    join public.room_players rp on rp.room_id = g.room_id
    where g.id = _game and rp.user_id = auth.uid()
  );
$$;

-- New auth user -> profile + stats row.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, username)
  values (new.id, coalesce(new.raw_user_meta_data->>'username', 'Player-' || left(new.id::text, 4)))
  on conflict (id) do nothing;
  insert into public.player_statistics (user_id) values (new.id)
  on conflict (user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- updated_at maintenance.
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end;
$$;

create trigger rooms_touch before update on public.rooms
  for each row execute function public.touch_updated_at();
create trigger games_touch before update on public.games
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------

alter table public.profiles          enable row level security;
alter table public.player_statistics enable row level security;
alter table public.rooms             enable row level security;
alter table public.room_players      enable row level security;
alter table public.games             enable row level security;  -- NO client policies
alter table public.game_players      enable row level security;
alter table public.game_events       enable row level security;
alter table public.game_snapshots    enable row level security;  -- NO client policies
alter table public.chat_messages     enable row level security;

-- profiles: readable by any authenticated user; writable only by owner.
create policy profiles_select on public.profiles
  for select to authenticated using (true);
create policy profiles_update on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- player_statistics: readable by all authenticated; owner may update.
create policy stats_select on public.player_statistics
  for select to authenticated using (true);
create policy stats_update on public.player_statistics
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- rooms: any authenticated user may look one up (to join by code); host manages it.
create policy rooms_select on public.rooms
  for select to authenticated using (true);
create policy rooms_insert on public.rooms
  for insert to authenticated with check (host_id = auth.uid());
create policy rooms_update on public.rooms
  for update to authenticated using (host_id = auth.uid()) with check (host_id = auth.uid());

-- room_players: members see the roster; you manage only your own row.
create policy room_players_select on public.room_players
  for select to authenticated using (public.is_room_member(room_id));
create policy room_players_insert on public.room_players
  for insert to authenticated with check (user_id = auth.uid());
create policy room_players_update on public.room_players
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy room_players_delete on public.room_players
  for delete to authenticated using (user_id = auth.uid());

-- game_players: visible to members of the game's room.
create policy game_players_select on public.game_players
  for select to authenticated using (public.is_game_member(game_id));

-- game_events: public-safe history, visible to members of the game's room.
create policy game_events_select on public.game_events
  for select to authenticated using (public.is_game_member(game_id));

-- chat: room members read; you may post as yourself.
create policy chat_select on public.chat_messages
  for select to authenticated using (public.is_room_member(room_id));
create policy chat_insert on public.chat_messages
  for insert to authenticated with check (user_id = auth.uid() and public.is_room_member(room_id));

-- NOTE: `games` and `game_snapshots` intentionally have RLS enabled with no
-- policies. Authenticated clients cannot read or write them; only the
-- service-role server can, which is what keeps hands and deck order private.

-- ---------------------------------------------------------------------------
-- Grants
-- ---------------------------------------------------------------------------
-- Supabase normally applies these automatically when objects are created by the
-- `postgres` role in the SQL Editor. When the migration is applied another way
-- (e.g. the Management API), the grants may not be inherited, so set them
-- explicitly. RLS still governs which ROWS each role may touch.
grant usage on schema public to anon, authenticated, service_role;
grant all privileges on all tables in schema public to service_role;
grant all privileges on all sequences in schema public to service_role;
grant all privileges on all functions in schema public to service_role;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
alter default privileges in schema public grant all on tables to service_role;
alter default privileges in schema public grant all on sequences to service_role;
