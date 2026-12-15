import { Service } from "encore.dev/service";

// In-app purchases of Ayware's apps: store purchases checked with @speys/store-purchases, RevenueCat's layers
// (entitlements, products, offerings, customers) in the `purchases` schema. The apps call /purchases/<app>/...,
// the stores send their notifications there, Speys' panel manages it all through /admin/purchases/...
export default new Service("purchases");
