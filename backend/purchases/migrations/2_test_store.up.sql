-- The test store (10 December 2026), RevenueCat's "Test Store": on a local backend an app can buy without a store or
-- payment, to try the paywall, Premium and the panel (purchases/test-store.ts). Its purchases are kept as `test`,
-- environment `sandbox`; the cloud backend refuses them. They sell the Play products: no rows of their own in
-- purchases.products.

do $$
declare
  name text;
begin
  for name in
    select conname from pg_constraint
    where conrelid = 'purchases.purchases'::regclass and contype = 'c' and pg_get_constraintdef(oid) like '%store%'
  loop
    execute format('alter table purchases.purchases drop constraint %I', name);
  end loop;
end $$;

alter table purchases.purchases add constraint purchases_store_check check (store in ('apple', 'play', 'test'));
