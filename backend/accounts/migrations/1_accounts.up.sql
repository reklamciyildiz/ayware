-- Ayware's single account system. Every Ayware app keeps its own data in its own schema and points here.
-- Only the backend (service role) reaches these tables: row level security is on and there are no policies.

create schema if not exists accounts;

create table accounts.users (
  id uuid primary key default gen_random_uuid(),
  -- personal: opened by a parent with Speys, Google or Apple.
  -- school: opened by a teacher for a pupil (username and password, later); no sign-in methods are linked to it.
  kind text not null default 'personal' check (kind in ('personal', 'school')),
  display_name text,
  email text,
  created_at timestamptz not null default now()
);

-- Sign-in methods of a personal account. Losing one (e.g. the Speys link) never loses the account.
create table accounts.identities (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references accounts.users(id) on delete cascade,
  provider text not null check (provider in ('speys', 'google', 'apple', 'dev')),
  subject text not null,
  email text,
  created_at timestamptz not null default now(),
  last_used_at timestamptz not null default now(),
  unique (provider, subject),
  unique (user_id, provider)
);

create table accounts.sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references accounts.users(id) on delete cascade,
  -- SHA-256 of the token; the token itself is never stored.
  token_hash text not null unique,
  -- Which app opened it: 'matemo', 'panel'.
  app text not null,
  created_at timestamptz not null default now(),
  last_used_at timestamptz not null default now(),
  expires_at timestamptz not null,
  revoked_at timestamptz
);
create index sessions_user_id_idx on accounts.sessions (user_id);

alter table accounts.users enable row level security;
alter table accounts.identities enable row level security;
alter table accounts.sessions enable row level security;

-- Signs in with a verified identity: finds its account or opens one, then opens a session.
create function accounts.sign_in(
  p_provider text,
  p_subject text,
  p_email text,
  p_name text,
  p_token_hash text,
  p_app text,
  p_expires_at timestamptz
) returns table (user_id uuid, session_id uuid, created boolean)
language plpgsql
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_user uuid;
  v_created boolean := false;
  v_session uuid;
begin
  select i.user_id into v_user
  from accounts.identities i
  where i.provider = p_provider and i.subject = p_subject;

  if v_user is null then
    insert into accounts.users (display_name, email) values (p_name, p_email) returning id into v_user;
    insert into accounts.identities (user_id, provider, subject, email)
    values (v_user, p_provider, p_subject, p_email)
    on conflict (provider, subject) do nothing;

    if found then
      v_created := true;
    else
      -- Another request opened the same account a moment ago: use that one.
      delete from accounts.users u where u.id = v_user;
      select i.user_id into v_user
      from accounts.identities i
      where i.provider = p_provider and i.subject = p_subject;
    end if;
  else
    update accounts.identities i
    set last_used_at = now(), email = coalesce(p_email, i.email)
    where i.provider = p_provider and i.subject = p_subject;
  end if;

  insert into accounts.sessions (user_id, token_hash, app, expires_at)
  values (v_user, p_token_hash, p_app, p_expires_at)
  returning id into v_session;

  return query select v_user, v_session, v_created;
end;
$$;

-- Resolves a session token's hash to its account. Marks the session used and pushes its expiry forward at most once
-- an hour, so a request doesn't write every time.
create function accounts.find_session(p_token_hash text, p_lifetime interval)
returns table (user_id uuid, session_id uuid, kind text)
language plpgsql
set search_path = ''
as $$
#variable_conflict use_column
begin
  update accounts.sessions s
  set last_used_at = now(), expires_at = greatest(s.expires_at, now() + p_lifetime)
  where s.token_hash = p_token_hash
    and s.revoked_at is null
    and s.expires_at > now()
    and s.last_used_at < now() - interval '1 hour';

  return query
  select s.user_id, s.id, u.kind
  from accounts.sessions s
  join accounts.users u on u.id = s.user_id
  where s.token_hash = p_token_hash
    and s.revoked_at is null
    and s.expires_at > now();
end;
$$;

revoke all on schema accounts from public, anon, authenticated;
revoke all on all tables in schema accounts from public, anon, authenticated;
revoke all on all functions in schema accounts from public, anon, authenticated;
grant usage on schema accounts to service_role;
grant all on all tables in schema accounts to service_role;
grant execute on all functions in schema accounts to service_role;
