-- Who runs Ayware (10 December 2026, Selim: Ayware's own panel, `apps/ayware/frontend`). `admin` opens the panel and
-- its endpoints (`/admin/...`); empty for everyone else. Set with `bun run admin <e-mail>` (scripts/admin.ts), never
-- from an app: the account's sign-in method doesn't matter (Speys, Google, Apple).
alter table public.users add column if not exists role text check (role in ('admin'));

notify pgrst, 'reload schema';
