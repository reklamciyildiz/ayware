import { randomUUID } from "node:crypto";
import { appMeta } from "encore.dev";
import { api, APIError } from "encore.dev/api";
import { getAuthData } from "~encore/auth";
import { purchaseApp, type PurchaseApp } from "./apps";
import { failed, purchasesDb } from "./db";
import { linkedCustomers, touchCustomer, type StoredPurchase } from "./ledger";

/**
 * The test store, RevenueCat's "Test Store" (10 December 2026): on the local backend an app buys without a store or a
 * payment, so the paywall, Premium and Speys' panel can be tried on the dev server (Matemo's /premium on the web).
 * A test purchase goes through `sync` like a store's receipt (`{ store: "test", productId, plan }`) and is kept as
 * `test`, `sandbox`. It sells the Play products: the product must be in the catalog as a Play product, and opens what
 * that one opens (lib/entitlements.ts). Closed anywhere but on a local backend.
 */

export const testStoreOpen = (): boolean => appMeta().environment.cloud === "local";

export interface TestReceipt {
  store: "test";
  productId?: string;
  /** A subscription's base plan (`monthly`, `yearly`): how long the test period runs. */
  plan?: string | null;
}

const DAY = 24 * 60 * 60 * 1000;

/** A purchase made in the test store, as a store's verified purchase looks. */
export async function testPurchase(app: PurchaseApp, receipt: TestReceipt, customerId: string): Promise<StoredPurchase> {
  if (!testStoreOpen()) throw APIError.failedPrecondition("test_store_closed");
  const productId = receipt.productId ?? "";
  const { data, error } = await purchasesDb()
    .from("products")
    .select("kind")
    .eq("app", app.id)
    .eq("store", "play")
    .eq("product_id", productId)
    .maybeSingle();
  if (error) failed("read_product", error);
  if (!data) throw APIError.notFound("not_found");

  const now = Date.now();
  const kind = data.kind as "one_time" | "subscription";
  const subscription = kind === "subscription";
  const days = /month/i.test(receipt.plan ?? "") ? 30 : 365;
  return {
    store: "test",
    kind,
    productId,
    id: `test_${randomUUID()}`,
    transactionId: null,
    purchaseToken: null,
    replaces: null,
    purchasedAt: now,
    expiresAt: subscription ? now + days * DAY : null,
    state: "active",
    active: true,
    willRenew: subscription ? true : null,
    revokedAt: null,
    acknowledged: null,
    accountToken: customerId,
    environment: "sandbox",
    familyShared: false,
    raw: { testStore: true, plan: receipt.plan ?? null },
  };
}

interface ResetParams {
  app: string;
  customer: string;
}

/** Takes back the customer's (and their account's) test purchases, to try buying again. Local backend only. */
export const resetTestPurchases = api(
  { expose: true, auth: false, method: "POST", path: "/purchases/:app/test/reset" },
  async ({ app, customer }: ResetParams): Promise<{ removed: number }> => {
    if (!testStoreOpen()) throw APIError.notFound("test_store_closed");
    const info = purchaseApp(app);
    const row = await touchCustomer(info, customer, getAuthData()?.userID ?? null);
    const ids = await linkedCustomers(info.id, row);
    const { data, error } = await purchasesDb()
      .from("purchases")
      .delete()
      .eq("app", info.id)
      .eq("store", "test")
      .in("customer_id", ids)
      .select("id");
    if (error) failed("reset_test_purchases", error);
    return { removed: (data ?? []).length };
  },
);
