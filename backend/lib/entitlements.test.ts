import { describe, expect, it } from "vitest";
import { activeEntitlements, isCustomerId, isKey, type CatalogProduct, type OwnedPurchase } from "./entitlements";

const NOW = Date.UTC(2026, 11, 10);
const DAY = 24 * 60 * 60 * 1000;

const products: CatalogProduct[] = [
  { store: "play", productId: "lifetime", entitlements: ["premium"] },
  { store: "play", productId: "sub", entitlements: ["premium", "extra"] },
  { store: "apple", productId: "com.app.sub", entitlements: ["premium"] },
];

const purchase = (over: Partial<OwnedPurchase>): OwnedPurchase => ({
  store: "play",
  id: "token",
  productId: "sub",
  state: "active",
  expiresAt: NOW + DAY,
  willRenew: true,
  ...over,
});

describe("activeEntitlements", () => {
  it("opens what an active purchase's product grants", () => {
    const open = activeEntitlements([purchase({})], products, [], NOW);
    expect(Object.keys(open).sort()).toEqual(["extra", "premium"]);
    expect(open.premium).toMatchObject({ source: "purchase", sourceId: "token", store: "play", productId: "sub", willRenew: true });
  });

  it("opens nothing for an expired, revoked, pending or past-due purchase", () => {
    const closed = [
      purchase({ state: "expired" }),
      purchase({ state: "revoked" }),
      purchase({ state: "pending" }),
      purchase({ state: "on_hold" }),
      purchase({ state: "active", expiresAt: NOW - 1 }),
    ];
    expect(activeEntitlements(closed, products, [], NOW)).toEqual({});
  });

  it("keeps grace open", () => {
    expect(activeEntitlements([purchase({ state: "grace" })], products, [], NOW).premium).toBeTruthy();
  });

  it("opens nothing for a product the catalog doesn't know", () => {
    expect(activeEntitlements([purchase({ productId: "unknown" })], products, [], NOW)).toEqual({});
  });

  it("does not mix stores: a Play product id is not an App Store one", () => {
    expect(activeEntitlements([purchase({ store: "apple", productId: "sub" })], products, [], NOW)).toEqual({});
  });

  it("opens what the Play product opens for a test-store purchase, and nothing for an App Store id", () => {
    const open = activeEntitlements([purchase({ store: "test", id: "test_1" })], products, [], NOW);
    expect(Object.keys(open).sort()).toEqual(["extra", "premium"]);
    expect(open.premium).toMatchObject({ store: "test", sourceId: "test_1" });
    expect(activeEntitlements([purchase({ store: "test", productId: "com.app.sub" })], products, [], NOW)).toEqual({});
  });

  it("keeps what lasts longest: lifetime beats a subscription, a later end beats an earlier one", () => {
    const open = activeEntitlements(
      [
        purchase({ id: "a", expiresAt: NOW + DAY }),
        purchase({ id: "b", productId: "lifetime", expiresAt: null, willRenew: null }),
        purchase({ id: "c", expiresAt: NOW + 5 * DAY }),
      ],
      products,
      [],
      NOW,
    );
    expect(open.premium.sourceId).toBe("b");
    expect(open.premium.expiresAt).toBeNull();
    expect(open.extra.sourceId).toBe("c");
  });

  it("opens a grant until it ends or is revoked", () => {
    const grants = [
      { id: "g1", entitlement: "premium", expiresAt: NOW + 3 * DAY, revokedAt: null },
      { id: "g2", entitlement: "extra", expiresAt: NOW - 1, revokedAt: null },
      { id: "g3", entitlement: "school", expiresAt: null, revokedAt: NOW - DAY },
    ];
    const open = activeEntitlements([], products, grants, NOW);
    expect(Object.keys(open)).toEqual(["premium"]);
    expect(open.premium).toMatchObject({ source: "grant", sourceId: "g1", store: null, willRenew: null });
  });

  it("prefers a purchase to a grant that ends sooner, and a grant for good to a subscription", () => {
    const short = [{ id: "g", entitlement: "premium", expiresAt: NOW + 1000, revokedAt: null }];
    expect(activeEntitlements([purchase({})], products, short, NOW).premium.source).toBe("purchase");
    const forever = [{ id: "g", entitlement: "premium", expiresAt: null, revokedAt: null }];
    expect(activeEntitlements([purchase({})], products, forever, NOW).premium.source).toBe("grant");
  });
});

describe("ids", () => {
  it("takes a random UUID as a customer id and nothing else", () => {
    expect(isCustomerId("3f2c1a8e-9b7d-4c6e-a1f0-2b3c4d5e6f70")).toBe(true);
    expect(isCustomerId("device-123")).toBe(false);
    expect(isCustomerId("3f2c1a8e9b7d4c6ea1f02b3c4d5e6f70")).toBe(false);
    expect(isCustomerId(42)).toBe(false);
  });

  it("takes lowercase keys", () => {
    expect(isKey("premium")).toBe(true);
    expect(isKey("no_ads_2")).toBe(true);
    expect(isKey("Premium")).toBe(false);
    expect(isKey("")).toBe(false);
  });
});
