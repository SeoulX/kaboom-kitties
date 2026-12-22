-- Single-round-trip game transition.
--
-- Folds the per-action writes (optimistic-concurrency games update, snapshot,
-- events, player sync) into one server-side function so a move costs one
-- database round-trip instead of several sequential ones. Returns the new
-- version, or null when the optimistic-concurrency guard fails (caller retries).

create or replace function public.apply_game_transition(
  p_game_id          uuid,
  p_expected_version int,
  p_new_version      int,
  p_state            jsonb,
  p_status           text,
  p_winner_id        text,
  p_players          jsonb,
  p_events           jsonb
) returns int
language plpgsql
as $$
declare
  updated int;
begin
  -- Guarded update: only advance if nobody else moved the version.
  update public.games
     set state         = p_state,
         status        = p_status,
         state_version = p_new_version,
         winner_id     = p_winner_id,
         updated_at    = now()
   where id = p_game_id
     and state_version = p_expected_version;
  get diagnostics updated = row_count;
  if updated = 0 then
    return null; -- version conflict
  end if;

  insert into public.game_snapshots (game_id, version, state)
  values (p_game_id, p_new_version, p_state);

  if jsonb_array_length(coalesce(p_events, '[]'::jsonb)) > 0 then
    insert into public.game_events (game_id, seq, type, payload)
    select p_game_id,
           (e ->> 'seq')::int,
           e ->> 'type',
           coalesce(e -> 'payload', '{}'::jsonb)
      from jsonb_array_elements(p_events) as e;
  end if;

  insert into public.game_players (game_id, player_id, seat, is_bot, status)
  select p_game_id,
         pl ->> 'player_id',
         (pl ->> 'seat')::int,
         (pl ->> 'is_bot')::boolean,
         pl ->> 'status'
    from jsonb_array_elements(p_players) as pl
  on conflict (game_id, player_id)
  do update set status = excluded.status,
                seat   = excluded.seat,
                is_bot = excluded.is_bot;

  return p_new_version;
end;
$$;

grant execute on function public.apply_game_transition(uuid, int, int, jsonb, text, text, jsonb, jsonb) to service_role;
