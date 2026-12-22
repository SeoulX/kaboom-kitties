-- Google OAuth display names.
--
-- Fresh sign-ups: prefer an OAuth-provided name over the "Player-xxxx" fallback.
-- Guest upgrades (anonymous user links a Google identity): no new auth.users row
-- is inserted, so refresh a still-default username when the metadata gains a name.

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, username)
  values (
    new.id,
    coalesce(
      new.raw_user_meta_data->>'username',
      nullif(trim(new.raw_user_meta_data->>'full_name'), ''),
      nullif(trim(new.raw_user_meta_data->>'name'), ''),
      'Player-' || left(new.id::text, 4)
    )
  )
  on conflict (id) do nothing;
  insert into public.player_statistics (user_id) values (new.id)
  on conflict (user_id) do nothing;
  return new;
end;
$$;

-- Keep a default username in sync when a guest links a real identity.
create or replace function public.sync_profile_username()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  new_name text;
begin
  new_name := coalesce(
    new.raw_user_meta_data->>'username',
    nullif(trim(new.raw_user_meta_data->>'full_name'), ''),
    nullif(trim(new.raw_user_meta_data->>'name'), '')
  );
  if new_name is not null then
    update public.profiles
      set username = new_name
      where id = new.id
        and (username is null or username like 'Player-%');
  end if;
  return new;
end;
$$;

drop trigger if exists on_auth_user_updated on auth.users;
create trigger on_auth_user_updated
  after update of raw_user_meta_data on auth.users
  for each row execute function public.sync_profile_username();
