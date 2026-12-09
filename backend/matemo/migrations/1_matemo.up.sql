-- Matemo's data. A parent's account (accounts.users) holds one or more children; each child's progress is the app's
-- on-device state, kept as one document with a version so two devices can't overwrite each other unseen.

create schema if not exists matemo;

create table matemo.children (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references accounts.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  grade smallint check (grade between 1 and 8),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index children_user_id_idx on matemo.children (user_id);

create table matemo.child_states (
  child_id uuid primary key references matemo.children(id) on delete cascade,
  -- The app's `mm.*` records (stars, game records, lessons, avatars), as the app writes them.
  state jsonb not null default '{}'::jsonb,
  version integer not null default 0,
  updated_at timestamptz not null default now()
);

alter table matemo.children enable row level security;
alter table matemo.child_states enable row level security;

-- Saves a child's state if nobody saved since `p_base_version`. Returns the stored version and whether it was saved;
-- on a conflict the app loads the newer state and merges.
create function matemo.save_state(p_user_id uuid, p_child_id uuid, p_base_version integer, p_state jsonb)
returns table (saved boolean, version integer)
language plpgsql
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_version integer;
begin
  if not exists (select 1 from matemo.children c where c.id = p_child_id and c.user_id = p_user_id) then
    raise exception 'child_not_found' using errcode = 'P0002';
  end if;

  insert into matemo.child_states as s (child_id, state, version, updated_at)
  values (p_child_id, p_state, 1, now())
  on conflict (child_id) do update
    set state = excluded.state, version = s.version + 1, updated_at = now()
    where s.version = p_base_version
  returning s.version into v_version;

  if v_version is not null then
    return query select true, v_version;
  else
    return query select false, s.version from matemo.child_states s where s.child_id = p_child_id;
  end if;
end;
$$;

revoke all on schema matemo from public, anon, authenticated;
revoke all on all tables in schema matemo from public, anon, authenticated;
revoke all on all functions in schema matemo from public, anon, authenticated;
grant usage on schema matemo to service_role;
grant all on all tables in schema matemo to service_role;
grant execute on all functions in schema matemo to service_role;
