import { isActive, type Purchase } from "@speys/store-purchases";

/**
 * What a customer has, RevenueCat's way: a store product grants entitlements (`purchases.products.entitlements`), and
 * the panel can grant one by hand (`purchases.grants`). Pure, so it is tested without Encore or a database; the
 * purchases service reads the rows and calls this. Times are milliseconds since epoch.
 */

/**
 * `test`: the test store, RevenueCat's "Test Store": purchases made on a local backend without a store or payment
 * (purchases/test-store.ts). It sells the Play products, so a test purchase opens what the Play product opens.
 */
export type Store = "apple" | "play" | "test";

export interface OwnedPurchase {
  store: Store;
  id: string;
  productId: string;
  state: Purchase["state"];
  expiresAt: number | null;
  willRenew: boolean | null;
}

export interface CatalogProduct {
  store: "apple" | "play";
  productId: string;
  entitlements: string[];
}

export interface OwnedGrant {
  id: string;
  entitlement: string;
  expiresAt: number | null;
  revokedAt: number | null;
}

export interface ActiveEntitlement {
  /** Null: for good (a lifetime purchase, a grant without an end). */
  expiresAt: number | null;
  /** The subscription behind it renews; null for lifetime purchases and grants. */
  willRenew: boolean | null;
  source: "purchase" | "grant" | "school";
  /** The purchase's id (`store`, `id`) or the grant's. */
  sourceId: string;
  store: Store | null;
  productId: string | null;
}

/** The later end wins; null (for good) is later than any date. */
function lasts(a: ActiveEntitlement, than: ActiveEntitlement): boolean {
  if (than.expiresAt === null) return false;
  if (a.expiresAt === null) return true;
  return a.expiresAt > than.expiresAt;
}

/** The entitlements open at `now`, each with what keeps it open the longest. */
export function activeEntitlements(
  purchases: OwnedPurchase[],
  products: CatalogProduct[],
  grants: OwnedGrant[],
  now = Date.now(),
): Record<string, ActiveEntitlement> {
  const granted = new Map<string, string[]>();
  for (const product of products) granted.set(`${product.store}:${product.productId}`, product.entitlements);

  const open: Record<string, ActiveEntitlement> = {};
  const offer = (key: string, entitlement: ActiveEntitlement) => {
    const held = open[key];
    if (!held || lasts(entitlement, held)) open[key] = entitlement;
  };

  for (const purchase of purchases) {
    if (!isActive(purchase, now)) continue;
    for (const key of granted.get(`${purchase.store === "test" ? "play" : purchase.store}:${purchase.productId}`) ?? []) {
      offer(key, {
        expiresAt: purchase.expiresAt,
        willRenew: purchase.willRenew,
        source: "purchase",
        sourceId: purchase.id,
        store: purchase.store,
        productId: purchase.productId,
      });
    }
  }
  for (const grant of grants) {
    if (grant.revokedAt !== null) continue;
    if (grant.expiresAt !== null && grant.expiresAt <= now) continue;
    offer(grant.entitlement, {
      expiresAt: grant.expiresAt,
      willRenew: null,
      source: "grant",
      sourceId: grant.id,
      store: null,
      productId: null,
    });
  }
  return open;
}

/** The customer id the app makes: a random UUID (Apple wants one for `appAccountToken`). */
export const isCustomerId = (value: unknown): value is string =>
  typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);

/** Keys of entitlements, offerings and packages. */
export const isKey = (value: unknown): value is string => typeof value === "string" && /^[a-z0-9_]{1,40}$/.test(value);
