-- Sign-in moves to an outside auth provider (Firebase today). We keep no sessions and no sign-in methods: the app
-- sends the provider's ID token, the backend verifies it and finds the account by the provider's user id.
--
-- The account list moves to `public.users`, so it shows first in the Supabase dashboard. Foreign keys pointing at it
-- (matemo.children) follow the table on their own. `accounts` is left empty and dropped.

drop function accounts.sign_in(text, text, text, text, text, text, timestamptz);
drop function accounts.find_session(text, interval);
drop table accounts.sessions;
drop table accounts.identities;

alter table accounts.users set schema public;
drop schema accounts;

-- The provider's user id (Firebase `uid`). Named generically so the provider can change without a schema change.
alter table public.users add column external_id text;
-- Accounts opened before this (local test accounts) have none; they can no longer be signed into.
update public.users set external_id = 'legacy:' || id where external_id is null;
alter table public.users alter column external_id set not null;
alter table public.users add constraint users_external_id_key unique (external_id);

-- `public` is open to anon and authenticated by default on Supabase: only the backend (service role) reaches it.
alter table public.users enable row level security;
revoke all on table public.users from public, anon, authenticated;
grant all on table public.users to service_role;

notify pgrst, 'reload schema';
