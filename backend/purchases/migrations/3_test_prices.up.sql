-- The test store's prices (10 December 2026, RevenueCat's Test Store has them too): what the paywall shows on a local
-- backend, where no store gives a price. Per package, since one Play subscription has a price per base plan. Shown as
-- written ("₺49,99"); set in Speys' panel. The stores' real prices still come from the store on the device.
alter table purchases.packages add column if not exists test_price text check (char_length(test_price) <= 24);
