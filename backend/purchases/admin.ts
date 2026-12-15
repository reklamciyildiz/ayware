import { timingSafeEqual } from "node:crypto";
import { api, APIError, type Header, type Query } from "encore.dev/api";
import { getAuthData } from "~encore/auth";
import { secret } from "encore.dev/config";
import { isActive } from "@speys/store-purchases";
import { activeEntitlements, isCustomerId, isKey } from "../lib/entitlements";
import { toPackage, type OfferingPackage } from "./api";
import { PURCHASE_APPS, purchaseApp } from "./apps";
import { failed, ms, purchasesDb, usersTable } from "./db";
import {
  entitlementViews,
  holdings,
  linkedCustomers,
  PURCHASE_COLUMNS,
  readProducts,
  toOwnedGrant,
  toOwnedPurchase,
  type CustomerRow,
  type EntitlementView,
  type GrantRow,
  type PurchaseRow,
} from "./ledger";
import { playConfigured, readSecret } from "./stores";

/**
 * The purchases' management: the layers (entitlements, products, offerings), the customers, grants by hand. Ayware's
 * panel (`apps/ayware/frontend`, 10 December 2026) calls these with an admin's sign-in (`public.users.role`); Speys
 * Business' "Uygulama İçi Satın Almalar" with the key it keeps for its connection (`X-Admin-Key` = the
 * `PurchasesAdminKey` secret; the browser never sees it). Neither: closed.
 */

const adminKey = secret("PurchasesAdminKey");

interface AdminAuth {
  adminKey?: Header<"X-Admin-Key">;
}

interface AppParams extends AdminAuth {
  app: string;
}

interface KeyParams extends AppParams {
  key: string;
}

interface SaveEntitlementParams extends KeyParams {
  name: string;
}

interface ProductParams extends AppParams {
  store: string;
  productId: string;
}

interface CustomersParams extends AppParams {
  q?: Query<string>;
  entitlement?: Query<string>;
}

interface CustomerParams extends AppParams {
  customerId: string;
}

interface GrantIdParams extends AppParams {
  grantId: string;
}

/** An admin signed in, or the key: the panel's way and Speys Business'. */
function checkAdmin(given: string | undefined): void {
  const caller = getAuthData();
  if (caller?.admin) return;
  if (!given) throw caller ? APIError.permissionDenied("not_admin") : APIError.unauthenticated("not_signed_in");
  const expected = readSecret(adminKey);
  if (!expected) throw APIError.unavailable("admin_not_configured");
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) throw APIError.permissionDenied("invalid_admin_key");
}

// ---------- apps ----------

export interface AdminApp {
  id: string;
  name: string;
  bundleId: string;
  packageName: string;
  /** Play checks need the service account; Apple's are local. */
  playConfigured: boolean;
}

export const adminApps = api(
  { expose: true, auth: false, method: "GET", path: "/admin/purchases/apps" },
  async ({ adminKey }: AdminAuth): Promise<{ apps: AdminApp[] }> => {
    checkAdmin(adminKey);
    return { apps: Object.values(PURCHASE_APPS).map((app) => ({ ...app, playConfigured: playConfigured() })) };
  },
);

// ---------- overview ----------

export interface Overview {
  /** Installs that ever asked. */
  customers: number;
  /** People with each entitlement open now (an account's installs count once). */
  entitlements: { key: string; name: string; people: number }[];
  /** Open purchases by product. */
  products: { store: string; productId: string; active: number; renewing: number }[];
  /** The latest changes. */
  recent: PurchaseView[];
  events: { store: string; type: string; purchaseId: string | null; receivedAt: string }[];
}

export interface PurchaseView {
  /** `test`: the test store's (a local backend, test-store.ts). */
  store: "apple" | "play" | "test";
  id: string;
  customerId: string | null;
  productId: string;
  kind: string;
  state: string;
  active: boolean;
  purchasedAt: string | null;
  expiresAt: string | null;
  revokedAt: string | null;
  willRenew: boolean | null;
  environment: string;
  familyShared: boolean;
  replacedBy: string | null;
  updatedAt: string;
}

const toPurchaseView = (row: PurchaseRow, now = Date.now()): PurchaseView => ({
  store: row.store,
  id: row.id,
  customerId: row.customer_id,
  productId: row.product_id,
  kind: row.kind,
  state: row.state,
  active: isActive({ state: row.state, expiresAt: ms(row.expires_at) }, now),
  purchasedAt: row.purchased_at,
  expiresAt: row.expires_at,
  revokedAt: row.revoked_at,
  willRenew: row.will_renew,
  environment: row.environment,
  familyShared: row.family_shared,
  replacedBy: row.replaced_by,
  updatedAt: row.updated_at,
});

export const adminOverview = api(
  { expose: true, auth: false, method: "GET", path: "/admin/purchases/:app/overview" },
  async ({ adminKey, app }: AppParams): Promise<Overview> => {
    checkAdmin(adminKey);
    const { id } = purchaseApp(app);
    const now = Date.now();
    const [customers, open, grants, recent, events, entitlementNames, products] = await Promise.all([
      purchasesDb().from("customers").select("id", { count: "exact", head: true }).eq("app", id),
      purchasesDb().from("purchases").select(PURCHASE_COLUMNS).eq("app", id).in("state", ["active", "grace"]).limit(10_000),
      purchasesDb().from("grants").select("*").eq("app", id).is("revoked_at", null).limit(10_000),
      purchasesDb().from("purchases").select(PURCHASE_COLUMNS).eq("app", id).order("updated_at", { ascending: false }).limit(15),
      purchasesDb().from("events").select("store, type, purchase_id, received_at").eq("app", id).order("received_at", { ascending: false }).limit(10),
      purchasesDb().from("entitlements").select("key, name").eq("app", id).order("created_at"),
      readProducts(id),
    ]);
    for (const result of [customers, open, grants, recent, events, entitlementNames]) if (result.error) failed("overview", result.error);

    const openRows = (open.data as PurchaseRow[]).filter((row) => isActive({ state: row.state, expiresAt: ms(row.expires_at) }, now));
    const grantRows = grants.data as GrantRow[];

    // One person per account: an account's installs share what they hold.
    const customerIds = [...new Set([...openRows.map((r) => r.customer_id), ...grantRows.map((g) => g.customer_id)].filter((c): c is string => !!c))];
    const owners = new Map<string, string>();
    for (let i = 0; i < customerIds.length; i += 500) {
      const { data, error } = await purchasesDb().from("customers").select("id, user_id").in("id", customerIds.slice(i, i + 500));
      if (error) failed("overview_customers", error);
      for (const row of data as { id: string; user_id: string | null }[]) owners.set(row.id, row.user_id ? `u:${row.user_id}` : `c:${row.id}`);
    }
    const people = new Map<string, { purchases: PurchaseRow[]; grants: GrantRow[] }>();
    const person = (customerId: string | null) => {
      const key = (customerId && owners.get(customerId)) ?? `c:${customerId}`;
      let entry = people.get(key);
      if (!entry) people.set(key, (entry = { purchases: [], grants: [] }));
      return entry;
    };
    for (const row of openRows) if (row.customer_id) person(row.customer_id).purchases.push(row);
    for (const grant of grantRows) person(grant.customer_id).grants.push(grant);
    const counts = new Map<string, number>();
    for (const entry of people.values()) {
      const held = activeEntitlements(entry.purchases.map(toOwnedPurchase), products, entry.grants.map(toOwnedGrant), now);
      for (const key of Object.keys(held)) counts.set(key, (counts.get(key) ?? 0) + 1);
    }

    const byProduct = new Map<string, { store: string; productId: string; active: number; renewing: number }>();
    for (const row of openRows) {
      const key = `${row.store}:${row.product_id}`;
      const entry = byProduct.get(key) ?? { store: row.store, productId: row.product_id, active: 0, renewing: 0 };
      entry.active += 1;
      if (row.will_renew) entry.renewing += 1;
      byProduct.set(key, entry);
    }

    return {
      customers: customers.count ?? 0,
      entitlements: (entitlementNames.data as { key: string; name: string }[]).map((e) => ({ ...e, people: counts.get(e.key) ?? 0 })),
      products: [...byProduct.values()].sort((a, b) => b.active - a.active),
      recent: (recent.data as PurchaseRow[]).map((row) => toPurchaseView(row, now)),
      events: (events.data as { store: string; type: string; purchase_id: string | null; received_at: string }[]).map((e) => ({
        store: e.store,
        type: e.type,
        purchaseId: e.purchase_id,
        receivedAt: e.received_at,
      })),
    };
  },
);

// ---------- the layers ----------

export interface CatalogEntitlement {
  key: string;
  name: string;
}

export interface CatalogProductView {
  store: "apple" | "play";
  productId: string;
  kind: "one_time" | "subscription";
  name: string | null;
  entitlements: string[];
}

export interface CatalogOffering {
  key: string;
  name: string;
  current: boolean;
  packages: OfferingPackage[];
}

export interface Catalog {
  entitlements: CatalogEntitlement[];
  products: CatalogProductView[];
  offerings: CatalogOffering[];
}

async function readCatalog(app: string): Promise<Catalog> {
  const [entitlements, products, offerings, packages] = await Promise.all([
    purchasesDb().from("entitlements").select("key, name").eq("app", app).order("created_at"),
    purchasesDb().from("products").select("store, product_id, kind, name, entitlements").eq("app", app).order("created_at"),
    purchasesDb().from("offerings").select("key, name, is_current").eq("app", app).order("created_at"),
    purchasesDb().from("packages").select("offering, key, position, play_product, play_plan, apple_product, test_price").eq("app", app).order("position"),
  ]);
  for (const result of [entitlements, products, offerings, packages]) if (result.error) failed("read_catalog", result.error);
  const packageRows = packages.data as ({ offering: string } & Parameters<typeof toPackage>[0])[];
  return {
    entitlements: entitlements.data as CatalogEntitlement[],
    products: (products.data as { store: "apple" | "play"; product_id: string; kind: "one_time" | "subscription"; name: string | null; entitlements: string[] }[]).map(
      (row) => ({ store: row.store, productId: row.product_id, kind: row.kind, name: row.name, entitlements: row.entitlements }),
    ),
    offerings: (offerings.data as { key: string; name: string; is_current: boolean }[]).map((row) => ({
      key: row.key,
      name: row.name,
      current: row.is_current,
      packages: packageRows.filter((p) => p.offering === row.key).map(toPackage),
    })),
  };
}

export const adminCatalog = api(
  { expose: true, auth: false, method: "GET", path: "/admin/purchases/:app/catalog" },
  async ({ adminKey, app }: AppParams): Promise<Catalog> => {
    checkAdmin(adminKey);
    return readCatalog(purchaseApp(app).id);
  },
);

const cleanName = (name: string | null | undefined, required: boolean): string | null => {
  const clean = (name ?? "").trim().replace(/\s+/g, " ");
  if (!clean) {
    if (required) throw APIError.invalidArgument("invalid_name");
    return null;
  }
  if (clean.length > 80) throw APIError.invalidArgument("invalid_name");
  return clean;
};

export const adminSaveEntitlement = api(
  { expose: true, auth: false, method: "PUT", path: "/admin/purchases/:app/entitlements/:key" },
  async ({ adminKey, app, key, name }: SaveEntitlementParams): Promise<Catalog> => {
    checkAdmin(adminKey);
    const { id } = purchaseApp(app);
    if (!isKey(key)) throw APIError.invalidArgument("invalid_key");
    const { error } = await purchasesDb().from("entitlements").upsert({ app: id, key, name: cleanName(name, true) }, { onConflict: "app,key" });
    if (error) failed("save_entitlement", error);
    return readCatalog(id);
  },
);

/** Products stop granting it; grants of it stay in the history but open nothing. */
export const adminDeleteEntitlement = api(
  { expose: true, auth: false, method: "DELETE", path: "/admin/purchases/:app/entitlements/:key" },
  async ({ adminKey, app, key }: KeyParams): Promise<Catalog> => {
    checkAdmin(adminKey);
    const { id } = purchaseApp(app);
    const { data, error } = await purchasesDb().from("products").select("store, product_id, entitlements").eq("app", id).contains("entitlements", [key]);
    if (error) failed("delete_entitlement", error);
    for (const row of data as { store: string; product_id: string; entitlements: string[] }[]) {
      await purchasesDb()
        .from("products")
        .update({ entitlements: row.entitlements.filter((e) => e !== key) })
        .eq("app", id)
        .eq("store", row.store)
        .eq("product_id", row.product_id);
    }
    const removed = await purchasesDb().from("entitlements").delete().eq("app", id).eq("key", key);
    if (removed.error) failed("delete_entitlement", removed.error);
    return readCatalog(id);
  },
);

async function knownEntitlements(app: string, keys: string[]): Promise<string[]> {
  const unique = [...new Set(keys)];
  if (unique.length === 0) return [];
  const { data, error } = await purchasesDb().from("entitlements").select("key").eq("app", app).in("key", unique);
  if (error) failed("read_entitlements", error);
  if ((data as unknown[]).length !== unique.length) throw APIError.invalidArgument("unknown_entitlement");
  return unique;
}

const checkStore = (store: string): "apple" | "play" => {
  if (store !== "apple" && store !== "play") throw APIError.invalidArgument("invalid_store");
  return store;
};

const checkProductId = (productId: string) => {
  const clean = productId.trim();
  if (!clean || clean.length > 150 || /\s/.test(clean)) throw APIError.invalidArgument("invalid_product");
  return clean;
};

interface SaveProductParams extends AppParams {
  store: string;
  productId: string;
  kind: "one_time" | "subscription";
  name?: string | null;
  entitlements: string[];
}

export const adminSaveProduct = api(
  { expose: true, auth: false, method: "PUT", path: "/admin/purchases/:app/products/:store/:productId" },
  async ({ adminKey, app, store, productId, kind, name, entitlements }: SaveProductParams): Promise<Catalog> => {
    checkAdmin(adminKey);
    const { id } = purchaseApp(app);
    if (kind !== "one_time" && kind !== "subscription") throw APIError.invalidArgument("invalid_kind");
    const { error } = await purchasesDb()
      .from("products")
      .upsert(
        {
          app: id,
          store: checkStore(store),
          product_id: checkProductId(productId),
          kind,
          name: cleanName(name, false),
          entitlements: await knownEntitlements(id, entitlements),
        },
        { onConflict: "app,store,product_id" },
      );
    if (error) failed("save_product", error);
    return readCatalog(id);
  },
);

/** Its purchases stay, but open nothing any more. */
export const adminDeleteProduct = api(
  { expose: true, auth: false, method: "DELETE", path: "/admin/purchases/:app/products/:store/:productId" },
  async ({ adminKey, app, store, productId }: ProductParams): Promise<Catalog> => {
    checkAdmin(adminKey);
    const { id } = purchaseApp(app);
    const { error } = await purchasesDb().from("products").delete().eq("app", id).eq("store", checkStore(store)).eq("product_id", productId);
    if (error) failed("delete_product", error);
    return readCatalog(id);
  },
);

export interface PackageInput {
  key: string;
  playProduct?: string | null;
  playPlan?: string | null;
  appleProduct?: string | null;
  /** The test store's price, as written ("₺49,99"); empty for none. */
  testPrice?: string | null;
}

interface SaveOfferingParams extends AppParams {
  key: string;
  name: string;
  current?: boolean;
  /** In the order the paywall shows them; replaces the offering's packages. */
  packages: PackageInput[];
}

const optional = (value: string | null | undefined) => {
  const clean = (value ?? "").trim();
  return clean ? checkProductId(clean) : null;
};

const testPrice = (value: string | null | undefined) => {
  const clean = (value ?? "").trim();
  if (clean.length > 24) throw APIError.invalidArgument("invalid_test_price");
  return clean || null;
};

export const adminSaveOffering = api(
  { expose: true, auth: false, method: "PUT", path: "/admin/purchases/:app/offerings/:key" },
  async ({ adminKey, app, key, name, current, packages }: SaveOfferingParams): Promise<Catalog> => {
    checkAdmin(adminKey);
    const { id } = purchaseApp(app);
    if (!isKey(key)) throw APIError.invalidArgument("invalid_key");
    if (packages.length > 12) throw APIError.invalidArgument("too_many_packages");
    const rows = packages.map((p, position) => {
      if (!isKey(p.key)) throw APIError.invalidArgument("invalid_package_key");
      const playProduct = optional(p.playProduct);
      return {
        app: id,
        offering: key,
        key: p.key,
        position,
        play_product: playProduct,
        play_plan: playProduct ? optional(p.playPlan) : null,
        apple_product: optional(p.appleProduct),
        test_price: testPrice(p.testPrice),
      };
    });
    if (new Set(rows.map((r) => r.key)).size !== rows.length) throw APIError.invalidArgument("duplicate_package");

    if (current) {
      const cleared = await purchasesDb().from("offerings").update({ is_current: false }).eq("app", id).neq("key", key);
      if (cleared.error) failed("save_offering", cleared.error);
    }
    const saved = await purchasesDb()
      .from("offerings")
      .upsert({ app: id, key, name: cleanName(name, true), ...(current === undefined ? {} : { is_current: current }) }, { onConflict: "app,key" });
    if (saved.error) failed("save_offering", saved.error);
    const removed = await purchasesDb().from("packages").delete().eq("app", id).eq("offering", key);
    if (removed.error) failed("save_offering", removed.error);
    if (rows.length > 0) {
      const inserted = await purchasesDb().from("packages").insert(rows);
      if (inserted.error) failed("save_offering", inserted.error);
    }
    return readCatalog(id);
  },
);

export const adminDeleteOffering = api(
  { expose: true, auth: false, method: "DELETE", path: "/admin/purchases/:app/offerings/:key" },
  async ({ adminKey, app, key }: KeyParams): Promise<Catalog> => {
    checkAdmin(adminKey);
    const { id } = purchaseApp(app);
    const { error } = await purchasesDb().from("offerings").delete().eq("app", id).eq("key", key);
    if (error) failed("delete_offering", error);
    return readCatalog(id);
  },
);

// ---------- customers ----------

export interface CustomerSummary {
  id: string;
  userId: string | null;
  email: string | null;
  createdAt: string;
  lastSeenAt: string;
  entitlements: string[];
}

interface UserRow {
  id: string;
  email: string | null;
  display_name: string | null;
}

async function readUsers(ids: string[]): Promise<Map<string, UserRow>> {
  const users = new Map<string, UserRow>();
  const unique = [...new Set(ids)];
  if (unique.length === 0) return users;
  const { data, error } = await usersTable().select("id, email, display_name").in("id", unique);
  if (error) failed("read_users", error);
  for (const row of data as UserRow[]) users.set(row.id, row);
  return users;
}

/**
 * The latest installs, or those matching `q`: a customer id, a purchase's id (Apple transaction, Play token or order),
 * or an account's e-mail. `entitlement` keeps only those holding it now.
 */
export const adminCustomers = api(
  { expose: true, auth: false, method: "GET", path: "/admin/purchases/:app/customers" },
  async ({ adminKey, app, q, entitlement }: CustomersParams): Promise<{ customers: CustomerSummary[] }> => {
    checkAdmin(adminKey);
    const { id } = purchaseApp(app);
    const query = (q ?? "").trim();
    let select = purchasesDb().from("customers").select("*").eq("app", id).order("last_seen_at", { ascending: false }).limit(entitlement ? 500 : 50);

    if (query) {
      if (isCustomerId(query)) {
        select = select.eq("id", query.toLowerCase());
      } else if (query.includes("@")) {
        const { data, error } = await usersTable().select("id").ilike("email", query.replace(/[%_]/g, "\\$&")).limit(20);
        if (error) failed("search_users", error);
        select = select.in("user_id", (data as { id: string }[]).map((u) => u.id));
      } else {
        const { data, error } = await purchasesDb().from("purchases").select("customer_id").eq("app", id).or(`id.eq.${JSON.stringify(query)},raw->>orderId.eq.${JSON.stringify(query)},raw->>latestOrderId.eq.${JSON.stringify(query)},raw->>transactionId.eq.${JSON.stringify(query)}`).limit(20);
        if (error) failed("search_purchases", error);
        select = select.in("id", (data as { customer_id: string | null }[]).map((p) => p.customer_id).filter((c): c is string => !!c));
      }
    }
    const { data, error } = await select;
    if (error) failed("list_customers", error);
    const rows = data as CustomerRow[];
    const users = await readUsers(rows.map((r) => r.user_id).filter((u): u is string => !!u));

    const summaries: CustomerSummary[] = [];
    for (const row of rows) {
      const held = await holdings(id, await linkedCustomers(id, row));
      const keys = Object.keys(held.entitlements);
      if (entitlement && !keys.includes(entitlement)) continue;
      summaries.push({
        id: row.id,
        userId: row.user_id,
        email: row.user_id ? (users.get(row.user_id)?.email ?? null) : null,
        createdAt: row.created_at,
        lastSeenAt: row.last_seen_at,
        entitlements: keys,
      });
      if (summaries.length >= 50) break;
    }
    return { customers: summaries };
  },
);

export interface GrantView {
  id: string;
  customerId: string;
  entitlement: string;
  expiresAt: string | null;
  note: string | null;
  createdAt: string;
  revokedAt: string | null;
}

export interface CustomerProfile extends CustomerSummary {
  displayName: string | null;
}

export interface CustomerDetail {
  customer: CustomerProfile;
  /** The account's other installs. */
  linked: string[];
  entitlements: EntitlementView[];
  purchases: PurchaseView[];
  grants: GrantView[];
  events: { store: string; type: string; purchaseId: string | null; receivedAt: string }[];
}

const toGrantView = (row: GrantRow): GrantView => ({
  id: row.id,
  customerId: row.customer_id,
  entitlement: row.entitlement,
  expiresAt: row.expires_at,
  note: row.note,
  createdAt: row.created_at,
  revokedAt: row.revoked_at,
});

async function customerDetail(app: string, customerId: string): Promise<CustomerDetail> {
  if (!isCustomerId(customerId)) throw APIError.notFound("customer_not_found");
  const { data, error } = await purchasesDb().from("customers").select("*").eq("app", app).eq("id", customerId.toLowerCase()).maybeSingle();
  if (error) failed("read_customer", error);
  if (!data) throw APIError.notFound("customer_not_found");
  const row = data as CustomerRow;
  const linked = await linkedCustomers(app, row);
  const held = await holdings(app, linked);
  const user = row.user_id ? (await readUsers([row.user_id])).get(row.user_id) : undefined;
  const purchaseIds = held.purchases.map((p) => p.id);
  const events = purchaseIds.length
    ? await purchasesDb().from("events").select("store, type, purchase_id, received_at").eq("app", app).in("purchase_id", purchaseIds).order("received_at", { ascending: false }).limit(30)
    : { data: [], error: null };
  if (events.error) failed("read_events", events.error);
  return {
    customer: {
      id: row.id,
      userId: row.user_id,
      email: user?.email ?? null,
      displayName: user?.display_name ?? null,
      createdAt: row.created_at,
      lastSeenAt: row.last_seen_at,
      entitlements: Object.keys(held.entitlements),
    },
    linked: linked.filter((c) => c !== row.id),
    entitlements: entitlementViews(held.entitlements),
    purchases: held.purchases.map((p) => toPurchaseView(p)),
    grants: held.grants.map(toGrantView),
    events: (events.data as { store: string; type: string; purchase_id: string | null; received_at: string }[]).map((e) => ({
      store: e.store,
      type: e.type,
      purchaseId: e.purchase_id,
      receivedAt: e.received_at,
    })),
  };
}

export const adminCustomer = api(
  { expose: true, auth: false, method: "GET", path: "/admin/purchases/:app/customers/:customerId" },
  async ({ adminKey, app, customerId }: CustomerParams): Promise<CustomerDetail> => {
    checkAdmin(adminKey);
    return customerDetail(purchaseApp(app).id, customerId);
  },
);

interface GrantParams extends AppParams {
  customerId: string;
  entitlement: string;
  /** ISO date; null or missing: for good. */
  expiresAt?: string | null;
  note?: string | null;
}

/** Opens an entitlement by hand (a gift, a school, a fix after a store problem). */
export const adminGrant = api(
  { expose: true, auth: false, method: "POST", path: "/admin/purchases/:app/customers/:customerId/grants" },
  async ({ adminKey, app, customerId, entitlement, expiresAt, note }: GrantParams): Promise<CustomerDetail> => {
    checkAdmin(adminKey);
    const { id } = purchaseApp(app);
    const detail = await customerDetail(id, customerId);
    await knownEntitlements(id, [entitlement]);
    const until = expiresAt ? Date.parse(expiresAt) : null;
    if (until !== null && (!Number.isFinite(until) || until <= Date.now())) throw APIError.invalidArgument("invalid_expiry");
    const clean = (note ?? "").trim();
    if (clean.length > 200) throw APIError.invalidArgument("invalid_note");
    const { error } = await purchasesDb()
      .from("grants")
      .insert({ app: id, customer_id: detail.customer.id, entitlement, expires_at: until === null ? null : new Date(until).toISOString(), note: clean || null });
    if (error) failed("grant", error);
    return customerDetail(id, detail.customer.id);
  },
);

export const adminRevokeGrant = api(
  { expose: true, auth: false, method: "DELETE", path: "/admin/purchases/:app/grants/:grantId" },
  async ({ adminKey, app, grantId }: GrantIdParams): Promise<CustomerDetail> => {
    checkAdmin(adminKey);
    const { id } = purchaseApp(app);
    if (!isCustomerId(grantId)) throw APIError.notFound("grant_not_found");
    const { data, error } = await purchasesDb()
      .from("grants")
      .update({ revoked_at: new Date().toISOString() })
      .eq("app", id)
      .eq("id", grantId)
      .is("revoked_at", null)
      .select("customer_id")
      .maybeSingle();
    if (error) failed("revoke_grant", error);
    if (!data) throw APIError.notFound("grant_not_found");
    return customerDetail(id, data.customer_id);
  },
);
