import { APIError } from "encore.dev/api";
import type { Purchase } from "@speys/store-purchases";
import { activeEntitlements, isCustomerId, type ActiveEntitlement, type CatalogProduct, type OwnedGrant, type OwnedPurchase, type Store } from "../lib/entitlements";
import type { PurchaseApp } from "./apps";
import { failed, iso, ms, purchasesDb } from "./db";
import { playFor } from "./stores";

/**
 * The rows behind every endpoint: customers, purchases, what they open. The app's endpoints (api.ts), the stores'
 * notifications (notifications.ts) and the panel (admin.ts) all go through here.
 */

export interface CustomerRow {
  id: string;
  app: string;
  user_id: string | null;
  created_at: string;
  last_seen_at: string;
}

export interface PurchaseRow {
  store: Store;
  id: string;
  app: string;
  customer_id: string | null;
  product_id: string;
  kind: "one_time" | "subscription";
  state: Purchase["state"];
  purchased_at: string | null;
  expires_at: string | null;
  revoked_at: string | null;
  will_renew: boolean | null;
  environment: "production" | "sandbox";
  family_shared: boolean;
  replaced_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface GrantRow {
  id: string;
  app: string;
  customer_id: string;
  entitlement: string;
  expires_at: string | null;
  note: string | null;
  created_at: string;
  revoked_at: string | null;
}

export const PURCHASE_COLUMNS =
  "store, id, app, customer_id, product_id, kind, state, purchased_at, expires_at, revoked_at, will_renew, environment, family_shared, replaced_by, created_at, updated_at";

// ---------- customers ----------

/**
 * The install's customer, opened on first use. Signed in, it is linked to the account (and moves to whoever signs in
 * on that device next); signed out it stays as it was, so Premium doesn't leave the device with the account.
 */
export async function touchCustomer(app: PurchaseApp, id: string, userId: string | null): Promise<CustomerRow> {
  if (!isCustomerId(id)) throw APIError.invalidArgument("invalid_customer");
  const now = new Date().toISOString();
  const { data: found, error } = await purchasesDb().from("customers").select("*").eq("id", id).maybeSingle();
  if (error) failed("read_customer", error);
  if (found && found.app !== app.id) throw APIError.invalidArgument("invalid_customer");

  const changes: Record<string, unknown> = { last_seen_at: now };
  if (userId && found?.user_id !== userId) changes.user_id = userId;
  const { data, error: writeError } = found
    ? await purchasesDb().from("customers").update(changes).eq("id", id).select("*").single()
    : await purchasesDb()
        .from("customers")
        .upsert({ id, app: app.id, user_id: userId, last_seen_at: now }, { onConflict: "id" })
        .select("*")
        .single();
  if (writeError) failed("write_customer", writeError);
  return data as CustomerRow;
}

/** The customer and the others on the same account (an account's devices share what was bought). */
export async function linkedCustomers(app: string, customer: Pick<CustomerRow, "id" | "user_id">): Promise<string[]> {
  if (!customer.user_id) return [customer.id];
  const { data, error } = await purchasesDb().from("customers").select("id").eq("app", app).eq("user_id", customer.user_id);
  if (error) failed("linked_customers", error);
  const ids = new Set((data as { id: string }[]).map((row) => row.id));
  ids.add(customer.id);
  return [...ids];
}

// ---------- purchases ----------

/** A verified purchase: a store's (@speys/store-purchases) or the test store's (test-store.ts). */
export type StoredPurchase = Omit<Purchase, "store"> & { store: Store };

export interface SavedPurchase {
  row: PurchaseRow;
  /** It was someone else's (a reinstall restoring it, another device): RevenueCat's "transfer". */
  transferredFrom: string | null;
}

/**
 * Keeps a verified purchase. `customerId` is who sent it (the app); null when a store notification brought it, and then
 * it stays with its customer, or goes to the one the app attached at purchase (`accountToken`) when that one is known.
 */
export async function savePurchase(app: PurchaseApp, purchase: StoredPurchase, customerId: string | null): Promise<SavedPurchase> {
  const { data: existing, error } = await purchasesDb()
    .from("purchases")
    .select("customer_id, app")
    .eq("store", purchase.store)
    .eq("id", purchase.id)
    .maybeSingle();
  if (error) failed("read_purchase", error);
  if (existing && existing.app !== app.id) throw APIError.invalidArgument("wrong_app");

  let owner: string | null = customerId ?? existing?.customer_id ?? null;
  if (!owner && purchase.accountToken && isCustomerId(purchase.accountToken)) {
    const { data: known } = await purchasesDb().from("customers").select("id").eq("id", purchase.accountToken).eq("app", app.id).maybeSingle();
    owner = known?.id ?? null;
  }
  const transferredFrom = customerId && existing?.customer_id && existing.customer_id !== customerId ? existing.customer_id : null;
  if (transferredFrom) console.info(`[purchases] ${purchase.store} purchase moved from ${transferredFrom} to ${customerId}`);

  const { data, error: writeError } = await purchasesDb()
    .from("purchases")
    .upsert(
      {
        store: purchase.store,
        id: purchase.id,
        app: app.id,
        customer_id: owner,
        product_id: purchase.productId,
        kind: purchase.kind,
        state: purchase.state,
        purchased_at: iso(purchase.purchasedAt),
        expires_at: iso(purchase.expiresAt),
        revoked_at: iso(purchase.revokedAt),
        will_renew: purchase.willRenew,
        environment: purchase.environment,
        family_shared: purchase.familyShared,
        raw: purchase.raw ?? null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "store,id" },
    )
    .select(PURCHASE_COLUMNS)
    .single();
  if (writeError) failed("save_purchase", writeError);

  if (purchase.replaces) {
    await purchasesDb().from("purchases").update({ replaced_by: purchase.id }).eq("store", purchase.store).eq("id", purchase.replaces);
  }
  // Play refunds a purchase nobody acknowledged within three days; the plugin acknowledges too, this is the safety net.
  if (purchase.store === "play" && purchase.acknowledged === false && purchase.active && purchase.purchaseToken) {
    await playFor(app)
      ?.acknowledge({ kind: purchase.kind, productId: purchase.productId, purchaseToken: purchase.purchaseToken })
      .catch((err) => console.error("[purchases] acknowledge failed:", err));
  }
  return { row: data as PurchaseRow, transferredFrom };
}

// ---------- what a customer has ----------

export async function readProducts(app: string): Promise<CatalogProduct[]> {
  const { data, error } = await purchasesDb().from("products").select("store, product_id, entitlements").eq("app", app);
  if (error) failed("read_products", error);
  return (data as { store: "apple" | "play"; product_id: string; entitlements: string[] }[]).map((row) => ({
    store: row.store,
    productId: row.product_id,
    entitlements: row.entitlements,
  }));
}

export const toOwnedPurchase = (row: PurchaseRow): OwnedPurchase => ({
  store: row.store,
  id: row.id,
  productId: row.product_id,
  state: row.state,
  expiresAt: ms(row.expires_at),
  willRenew: row.will_renew,
});

export const toOwnedGrant = (row: GrantRow): OwnedGrant => ({
  id: row.id,
  entitlement: row.entitlement,
  expiresAt: ms(row.expires_at),
  revokedAt: ms(row.revoked_at),
});

export interface CustomerHoldings {
  purchases: PurchaseRow[];
  grants: GrantRow[];
  entitlements: Record<string, ActiveEntitlement>;
}

/** Everything the customers bought or were given, and what that opens now. */
export async function holdings(app: string, customerIds: string[], now = Date.now()): Promise<CustomerHoldings> {
  const [purchases, grants, products] = await Promise.all([
    purchasesDb().from("purchases").select(PURCHASE_COLUMNS).eq("app", app).in("customer_id", customerIds).order("updated_at", { ascending: false }),
    purchasesDb().from("grants").select("*").eq("app", app).in("customer_id", customerIds).order("created_at", { ascending: false }),
    readProducts(app),
  ]);
  if (purchases.error) failed("read_purchases", purchases.error);
  if (grants.error) failed("read_grants", grants.error);
  const purchaseRows = purchases.data as PurchaseRow[];
  const grantRows = grants.data as GrantRow[];
  return {
    purchases: purchaseRows,
    grants: grantRows,
    entitlements: activeEntitlements(purchaseRows.map(toOwnedPurchase), products, grantRows.map(toOwnedGrant), now),
  };
}

// ---------- what the apps see ----------

/** An entitlement as the app and the panel see it. */
export interface EntitlementView {
  key: string;
  expiresAt: string | null;
  willRenew: boolean | null;
  source: "purchase" | "grant" | "school";
  store: Store | null;
  productId: string | null;
}

export const entitlementViews = (open: Record<string, ActiveEntitlement>): EntitlementView[] =>
  Object.entries(open).map(([key, e]) => ({
    key,
    expiresAt: iso(e.expiresAt),
    willRenew: e.willRenew,
    source: e.source,
    store: e.store,
    productId: e.productId,
  }));
