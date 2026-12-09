-- `external_id` reads better as `auth_id`: the user's id at the auth provider (Firebase `uid` today).
alter table public.users rename column external_id to auth_id;
alter table public.users rename constraint users_external_id_key to users_auth_id_key;

notify pgrst, 'reload schema';
