-- In-app purchases of Ayware's apps, in RevenueCat's layers. Speys' panel edits them through /admin/purchases; the
-- data stays here, so the apps keep selling when Speys is down and the data moves with Ayware.
--
--   entitlements  what a customer gets (Matemo: premium)
--   products      a store's product (Play or App Store id) and the entitlements it grants
--   offerings     what the paywall shows: packages (yearly, monthly, lifetime), each a product per store; one current
--   customers     an install's random id (the app makes it), linked to an account once someone signs in
--   purchases     every verified store purchase, one row per (store, id), as @speys/store-purchases reads it
--   grants        an entitlement given by hand from the panel (a gift, a school, a fix)
--   events        the stores' notifications, kept once per id (both stores send the same one again)
--
-- Checking a purchase is @speys/store-purchases'; what it unlocks is decided by these rows.

create schema if not exists purchases;

create table purchases.entitlements (
  app text not null,
  key text not null check (key ~ '^[a-z0-9_]{1,40}$'),
  name text not null check (char_length(name) between 1 and 80),
  created_at timestamptz not null default now(),
  primary key (app, key)
);

create table purchases.products (
  app text not null,
  store text not null check (store in ('apple', 'play')),
  product_id text not null check (char_length(product_id) between 1 and 150),
  kind text not null check (kind in ('one_time', 'subscription')),
  name text check (char_length(name) <= 80),
  -- Entitlement keys; a key that no longer exists grants nothing.
  entitlements text[] not null default '{}',
  created_at timestamptz not null default now(),
  primary key (app, store, product_id)
);

create table purchases.offerings (
  app text not null,
  key text not null check (key ~ '^[a-z0-9_]{1,40}$'),
  name text not null check (char_length(name) between 1 and 80),
  is_current boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (app, key)
);
create unique index offerings_one_current_idx on purchases.offerings (app) where is_current;

create table purchases.packages (
  app text not null,
  offering text not null,
  key text not null check (key ~ '^[a-z0-9_]{1,40}$'),
  position smallint not null default 0,
  -- Play: the product, and for a subscription its base plan. App Store: the product. Empty: not sold in that store.
  play_product text,
  play_plan text,
  apple_product text,
  primary key (app, offering, key),
  foreign key (app, offering) references purchases.offerings (app, key) on delete cascade on update cascade
);

create table purchases.customers (
  -- Made by the app (a random UUID); Apple's appAccountToken and Play's obfuscatedExternalAccountId carry it.
  id uuid primary key,
  app text not null,
  user_id uuid references public.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);
create index customers_user_id_idx on purchases.customers (user_id) where user_id is not null;
create index customers_app_seen_idx on purchases.customers (app, last_seen_at desc);

create table purchases.purchases (
  store text not null check (store in ('apple', 'play')),
  -- Apple's originalTransactionId, Play's purchase token: the same across renewals.
  id text not null,
  app text not null,
  -- Kept when the customer goes (an account deleted): the store's record, no longer anyone's.
  customer_id uuid references purchases.customers(id) on delete set null,
  product_id text not null,
  kind text not null check (kind in ('one_time', 'subscription')),
  state text not null check (state in ('active', 'grace', 'on_hold', 'paused', 'pending', 'expired', 'revoked')),
  purchased_at timestamptz,
  expires_at timestamptz,
  revoked_at timestamptz,
  will_renew boolean,
  environment text not null check (environment in ('production', 'sandbox')),
  family_shared boolean not null default false,
  -- Play: the purchase that replaced this one (upgrade, downgrade, resubscribe).
  replaced_by text,
  raw jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (store, id)
);
create index purchases_customer_id_idx on purchases.purchases (customer_id);
create index purchases_app_updated_idx on purchases.purchases (app, updated_at desc);

create table purchases.grants (
  id uuid primary key default gen_random_uuid(),
  app text not null,
  customer_id uuid not null references purchases.customers(id) on delete cascade,
  entitlement text not null,
  -- Null: for good.
  expires_at timestamptz,
  note text check (char_length(note) <= 200),
  created_at timestamptz not null default now(),
  revoked_at timestamptz
);
create index grants_customer_id_idx on purchases.grants (customer_id);

create table purchases.events (
  store text not null,
  -- The store's notification id (Apple's notificationUUID, Pub/Sub's messageId).
  id text not null,
  app text not null,
  type text not null,
  purchase_id text,
  received_at timestamptz not null default now(),
  primary key (store, id)
);
create index events_app_idx on purchases.events (app, received_at desc);

alter table purchases.entitlements enable row level security;
alter table purchases.products enable row level security;
alter table purchases.offerings enable row level security;
alter table purchases.packages enable row level security;
alter table purchases.customers enable row level security;
alter table purchases.purchases enable row level security;
alter table purchases.grants enable row level security;
alter table purchases.events enable row level security;

revoke all on schema purchases from public, anon, authenticated;
revoke all on all tables in schema purchases from public, anon, authenticated;
grant usage on schema purchases to service_role;
grant all on all tables in schema purchases to service_role;

-- Matemo's Premium, as the Kotlin app sold it: one lifetime product and one subscription with two base plans, on
-- Google Play. The App Store products come with Apple's developer account (added from the panel).
insert into purchases.entitlements (app, key, name) values ('matemo', 'premium', 'Premium');
insert into purchases.products (app, store, product_id, kind, name, entitlements) values
  ('matemo', 'play', 'matematik_macerasi_premium', 'one_time', 'Premium, lifetime', '{premium}'),
  ('matemo', 'play', 'matematik_macerasi_premium_subscription', 'subscription', 'Premium subscription', '{premium}');
insert into purchases.offerings (app, key, name, is_current) values ('matemo', 'default', 'Default', true);
insert into purchases.packages (app, offering, key, position, play_product, play_plan) values
  ('matemo', 'default', 'yearly', 0, 'matematik_macerasi_premium_subscription', 'yearly'),
  ('matemo', 'default', 'monthly', 1, 'matematik_macerasi_premium_subscription', 'monthly'),
  ('matemo', 'default', 'lifetime', 2, 'matematik_macerasi_premium', null);

notify pgrst, 'reload schema';
