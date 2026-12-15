-- Assignments (15 December 2026): a teacher gives a class (or the whole school) lessons to finish, by a day. Whether a
-- pupil has finished is read from its progress summary (matemo.child_states.summary), not kept here.

create table schools.assignments (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references schools.schools(id) on delete cascade,
  -- Null: every pupil of the school. A class that goes takes its assignments with it.
  class_id uuid references schools.classes(id) on delete cascade,
  app text not null default 'matemo',
  lessons text[] not null check (cardinality(lessons) between 1 and 12),
  due_on date,
  note text check (char_length(note) <= 200),
  created_by uuid references public.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index assignments_school_idx on schools.assignments (school_id, created_at desc);

alter table schools.assignments enable row level security;

revoke all on all tables in schema schools from public, anon, authenticated;
grant all on all tables in schema schools to service_role;
