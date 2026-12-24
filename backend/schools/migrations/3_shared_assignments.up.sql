-- Shared assignments and child links (23 December 2026): one table holds a school's assignments (school_id, for a
-- class or the whole school) and a parent's for one child (child_id); never both. A parent links a child to the
-- child's school account with the pupil's card (matemo.child_links); the link goes with the child or the pupil.
-- Kept in the schools service: on a new database matemo's migrations run before schools.pupils exists.

alter table schools.assignments alter column school_id drop not null;
alter table schools.assignments add column child_id uuid references matemo.children(id) on delete cascade;
alter table schools.assignments
  add constraint assignments_one_owner check ((school_id is null) <> (child_id is null)),
  add constraint assignments_class_for_school check (class_id is null or school_id is not null);
create index assignments_child_idx on schools.assignments (child_id, created_at desc) where child_id is not null;

create table matemo.child_links (
  child_id uuid primary key references matemo.children(id) on delete cascade,
  pupil_user_id uuid not null references schools.pupils(user_id) on delete cascade,
  created_at timestamptz not null default now()
);
create index child_links_pupil_idx on matemo.child_links (pupil_user_id);

alter table matemo.child_links enable row level security;
alter table schools.assignments enable row level security;

revoke all on table matemo.child_links from public, anon, authenticated;
revoke all on table schools.assignments from public, anon, authenticated;
grant all on table matemo.child_links to service_role;
grant all on table schools.assignments to service_role;

notify pgrst, 'reload schema';
