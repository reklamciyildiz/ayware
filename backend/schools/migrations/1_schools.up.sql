-- Schools and institutions (14 December 2026, Selim: Ayware's panel for the institutions Matemo is sold to; plan:
-- `apps/matematik-macerasi/docs/selim/ayware-hesap-plani.md` → "Okul paneli").
--
--   schools    the institution (a school, a dershane, a course); `code` is what pupils type next to their username
--   licences   what Ayware sold it: an app's entitlement (Matemo's `premium`) for so many pupils, between two days
--   members    who runs it in the panel: `manager` (adds the team, sees the licence) or `teacher`
--   invites    an e-mail invited before it has an account; it becomes a member the first time that account opens the panel
--   classes    the school's classes; a pupil sits in one (or none yet)
--   pupils     a pupil's account (`public.users`, kind `school`): username and password, no sign-in method linked
--
-- Only the backend reaches these tables (row level security on, no policies), as everywhere in Ayware.

create schema if not exists schools;

create table schools.schools (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  code text not null unique check (code ~ '^[A-Z2-9]{6}$'),
  city text check (city is null or char_length(city) between 1 and 60),
  created_at timestamptz not null default now()
);

create table schools.licences (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references schools.schools(id) on delete cascade,
  app text not null check (app ~ '^[a-z0-9_-]{1,40}$'),
  entitlement text not null check (entitlement ~ '^[a-z0-9_]{1,40}$'),
  seats integer not null check (seats between 1 and 100000),
  starts_on date not null,
  ends_on date not null,
  note text check (note is null or char_length(note) <= 200),
  created_at timestamptz not null default now(),
  revoked_at timestamptz,
  check (ends_on >= starts_on)
);
create index licences_school_id_idx on schools.licences (school_id);

create table schools.members (
  school_id uuid not null references schools.schools(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  role text not null check (role in ('manager', 'teacher')),
  created_at timestamptz not null default now(),
  primary key (school_id, user_id)
);
create index members_user_id_idx on schools.members (user_id);

create table schools.invites (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references schools.schools(id) on delete cascade,
  email text not null check (email = lower(email) and position('@' in email) > 1),
  role text not null check (role in ('manager', 'teacher')),
  created_at timestamptz not null default now(),
  unique (school_id, email)
);
create index invites_email_idx on schools.invites (email);

create table schools.classes (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references schools.schools(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  grade smallint check (grade between 1 and 12),
  created_at timestamptz not null default now()
);
create index classes_school_id_idx on schools.classes (school_id);

create table schools.pupils (
  user_id uuid primary key references public.users(id) on delete cascade,
  school_id uuid not null references schools.schools(id) on delete cascade,
  class_id uuid references schools.classes(id) on delete set null,
  username text not null check (username ~ '^[a-z0-9]+(\.[a-z0-9]+)?$' and char_length(username) <= 40),
  password_hash text not null,
  created_at timestamptz not null default now(),
  password_set_at timestamptz not null default now(),
  last_sign_in_at timestamptz,
  unique (school_id, username)
);
create index pupils_class_id_idx on schools.pupils (class_id);

alter table schools.schools enable row level security;
alter table schools.licences enable row level security;
alter table schools.members enable row level security;
alter table schools.invites enable row level security;
alter table schools.classes enable row level security;
alter table schools.pupils enable row level security;

revoke all on schema schools from public, anon, authenticated;
revoke all on all tables in schema schools from public, anon, authenticated;
grant usage on schema schools to service_role;
grant all on all tables in schema schools to service_role;

notify pgrst, 'reload schema';
