import { api, APIError } from "encore.dev/api";
import { getAuthData } from "~encore/auth";
import { StorePurchaseError, verifyReceipt } from "@speys/store-purchases";
import { purchaseApp } from "./apps";
import { failed, purchasesDb } from "./db";
import { entitlementViews, holdings, linkedCustomers, savePurchase, touchCustomer, type EntitlementView } from "./ledger";
import { withSchool, schoolEntitlements } from "./schools";
import { storesFor } from "./stores";
import { testPurchase, testStoreOpen } from "./test-store";

/**
 * The apps' side. Signing in is optional: an install is a customer on its own (a random id the app keeps), and once
 * someone signs in, what any of the account's installs bought opens on all of them.
 */

// ---------- the offering ----------

export interface OfferingPackage {
  /** `yearly`, `monthly`, `lifetime`… the app knows how to show each. */
  key: string;
  play: { productId: string; plan: string | null } | null;
  apple: { productId: string } | null;
  /** The test store's price, as written ("₺49,99"); null when none is set, and anywhere the test store is closed. */
  testPrice: string | null;
}

export interface OfferingResponse {
  /** The current offering; null when the app has none (nothing on sale). */
  offering: { key: string; packages: OfferingPackage[] } | null;
  /** The test store is open (a local backend): the app may offer test purchases (test-store.ts). */
  testStore: boolean;
}

interface PackageRow {
  key: string;
  position: number;
  play_product: string | null;
  play_plan: string | null;
  apple_product: string | null;
  test_price: string | null;
}

export const toPackage = (row: PackageRow): OfferingPackage => ({
  key: row.key,
  play: row.play_product ? { productId: row.play_product, plan: row.play_plan } : null,
  apple: row.apple_product ? { productId: row.apple_product } : null,
  testPrice: row.test_price,
});

/** What the paywall shows, in order. Prices come from the store on the device. */
export const offering = api(
  { expose: true, auth: false, method: "GET", path: "/purchases/:app/offering" },
  async ({ app }: { app: string }): Promise<OfferingResponse> => {
    const { id } = purchaseApp(app);
    const { data: current, error } = await purchasesDb().from("offerings").select("key").eq("app", id).eq("is_current", true).maybeSingle();
    if (error) failed("read_offering", error);
    if (!current) return { offering: null, testStore: testStoreOpen() };
    const { data, error: packagesError } = await purchasesDb()
      .from("packages")
      .select("key, position, play_product, play_plan, apple_product, test_price")
      .eq("app", id)
      .eq("offering", current.key)
      .order("position");
    if (packagesError) failed("read_packages", packagesError);
    const testStore = testStoreOpen();
    const packages = (data as PackageRow[]).map(toPackage).map((p) => (testStore ? p : { ...p, testPrice: null }));
    return { offering: { key: current.key, packages }, testStore };
  },
);

// ---------- purchases ----------

/** What the device sends for one purchase (`toReceipt` in @speys/store-purchases/client). */
export interface ReceiptInput {
  /** `test`: the test store, local backend only (test-store.ts). */
  store: "apple" | "play" | "test";
  /** Apple: StoreKit 2's `jwsRepresentation`. */
  jws?: string;
  /** Play. */
  kind?: "one_time" | "subscription";
  productId?: string;
  purchaseToken?: string;
  /** Test store: a subscription's base plan (`monthly`, `yearly`). */
  plan?: string | null;
}

export interface ReceiptResult {
  store: string;
  productId: string | null;
  /** Kept; `error` otherwise: `malformed`, `untrusted`, `wrong_app`, `not_found` (no use sending again), or
   * `store_not_configured`, `store_error` (try again later). */
  ok: boolean;
  error: string | null;
}

interface SyncParams {
  app: string;
  /** The install's customer id (a random UUID the app made). */
  customer: string;
  receipts?: ReceiptInput[];
}

export interface SyncResponse {
  customer: string;
  /** What is open now; an app opens its features by these keys (Matemo: `premium`). */
  entitlements: EntitlementView[];
  receipts: ReceiptResult[];
}

const MAX_RECEIPTS = 20;
const LASTING_ERRORS = new Set(["malformed", "untrusted", "wrong_app", "wrong_environment", "not_found"]);

/**
 * The device's purchases, checked with their stores and kept, and what the customer has now. Sent after a purchase
 * and when the app opens (restores, renewals, purchases from another install arrive this way); with no receipts it
 * only answers what is open (a signed-in account on a new phone, Premium given from the panel).
 */
export const sync = api(
  { expose: true, auth: false, method: "POST", path: "/purchases/:app/sync" },
  async ({ app, customer, receipts = [] }: SyncParams): Promise<SyncResponse> => {
    const purchaseAppInfo = purchaseApp(app);
    if (receipts.length > MAX_RECEIPTS) throw APIError.invalidArgument("too_many_receipts");
    const userId = getAuthData()?.userID ?? null;
    const row = await touchCustomer(purchaseAppInfo, customer, userId);

    const stores = storesFor(purchaseAppInfo);
    const results: ReceiptResult[] = [];
    for (const receipt of receipts) {
      const productId = receipt.store === "apple" ? null : (receipt.productId ?? null);
      try {
        const purchase =
          receipt.store === "test"
            ? await testPurchase(purchaseAppInfo, { store: "test", productId: receipt.productId, plan: receipt.plan }, row.id)
            : await verifyReceipt(receipt, stores);
        await savePurchase(purchaseAppInfo, purchase, row.id);
        results.push({ store: receipt.store, productId: purchase.productId, ok: true, error: null });
      } catch (err) {
        if (err instanceof StorePurchaseError) {
          const code = err.code === "config" ? "store_not_configured" : LASTING_ERRORS.has(err.code) ? err.code : "store_error";
          if (!LASTING_ERRORS.has(err.code)) console.error(`[purchases] ${receipt.store} receipt: ${err.code}`, err.message);
          results.push({ store: receipt.store, productId, ok: false, error: code });
        } else if (err instanceof APIError) {
          results.push({ store: receipt.store, productId, ok: false, error: err.message });
        } else {
          throw err;
        }
      }
    }

    const { entitlements } = await holdings(purchaseAppInfo.id, await linkedCustomers(purchaseAppInfo.id, row));
    // A pupil's account also holds what its school's licence opens.
    const open = getAuthData()?.kind === "school" && userId ? withSchool(entitlements, await schoolEntitlements(purchaseAppInfo.id, userId)) : entitlements;
    return { customer: row.id, entitlements: entitlementViews(open), receipts: results };
  },
);
