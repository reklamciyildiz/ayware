-- Matemo's App Store products (22 December 2026, the iPhone app sells Premium; `matemo/store/README.md` → Uygulama içi
-- satın almalar): Apple has no base plans, so each subscription period is its own product; the lifetime one keeps Play's
-- name. The default offering's packages get them, so one package sells the same plan in both stores.
insert into purchases.products (app, store, product_id, kind, name, entitlements) values
  ('matemo', 'apple', 'matematik_macerasi_premium', 'one_time', 'Premium, lifetime', '{premium}'),
  ('matemo', 'apple', 'matematik_macerasi_premium_yearly', 'subscription', 'Premium, yearly', '{premium}'),
  ('matemo', 'apple', 'matematik_macerasi_premium_monthly', 'subscription', 'Premium, monthly', '{premium}')
on conflict (app, store, product_id) do nothing;

update purchases.packages set apple_product = 'matematik_macerasi_premium_yearly'
  where app = 'matemo' and offering = 'default' and key = 'yearly' and apple_product is null;
update purchases.packages set apple_product = 'matematik_macerasi_premium_monthly'
  where app = 'matemo' and offering = 'default' and key = 'monthly' and apple_product is null;
update purchases.packages set apple_product = 'matematik_macerasi_premium'
  where app = 'matemo' and offering = 'default' and key = 'lifetime' and apple_product is null;

notify pgrst, 'reload schema';
