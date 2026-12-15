-- "Speys ile giriş": the person's id at Speys (one per app, Speys gives each its own). The Firebase user stays the
-- account's sign-in (`auth_id`); this only finds the account again when the same person comes back through Speys,
-- even after their e-mail changed. Empty for accounts never signed into with Speys.
alter table public.users add column speys_sub text;
alter table public.users add constraint users_speys_sub_key unique (speys_sub);

notify pgrst, 'reload schema';
