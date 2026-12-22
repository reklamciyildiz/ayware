"use client";

import { Capacitor } from "@capacitor/core";
import { APPLE_PRODUCTS, LIFETIME_PRODUCT, PLANS, readPremiumState, savePremiumState, SUBSCRIPTION_PRODUCT, type Plan, type PremiumState } from "./premium";
import { customerId, loadOffering, syncPurchases, testStoreSaid, type OfferingPackage } from "./purchases";

/**
 * The stores' side of Premium (Kotlin's PurchaseManager), through @capgo/native-purchases: Google Play on Android, the
 * App Store on the iPhone (22 December 2026; the products in `APPLE_PRODUCTS`). Only in the phone app: on the web there
 * is nothing to buy, and Premium bought on the phone stays on the phone.
 *
 * What Play says is the truth: the purchases are read again when the app opens and comes back, a refunded lifetime
 * purchase goes, a subscription that is no longer active goes. When Play can't be reached the last answer stands
 * (a subscription for a week, `lib/premium.ts`).
 *
 * Where Ayware's backend is offered, the purchases also go there (lib/purchases.ts): it checks them with the store,
 * and its answer (with Premium given from Speys' panel) adds to what the device knows.
 *
 * On the dev server's web page, where Play isn't, the local backend's test store sells instead (no payment; `test`
 * offers, lib/purchases.ts): to try the paywall, Premium and the panel without a phone.
 */

export const canBuy = () => Capacitor.isNativePlatform() && (Capacitor.getPlatform() === "android" || Capacitor.getPlatform() === "ios");

/** The App Store's turn: Apple reports purchases its own way (no `purchaseState`; `isActive`, `revocationDate`). */
const isIOS = () => Capacitor.getPlatform() === "ios";

/** The store's name in the page's sentences. */
export const storeName = () => (isIOS() ? "App Store" : "Google Play");

const APPLE_SUBSCRIPTIONS: string[] = [APPLE_PRODUCTS.yearly, APPLE_PRODUCTS.monthly];

const plugin = () => import("@capgo/native-purchases");

/** Reads the device's purchases from the store and keeps what they say. */
export async function refreshPremium(now = Date.now()): Promise<void> {
  if (!canBuy()) return;
  const { NativePurchases, PURCHASE_TYPE } = await plugin();
  const next: PremiumState = { ...readPremiumState() };
  try {
    const { purchases } = await NativePurchases.getPurchases({ productType: PURCHASE_TYPE.INAPP });
    const bought = isIOS()
      ? purchases.find((p) => p.productIdentifier === APPLE_PRODUCTS.lifetime && !p.revocationDate)
      : purchases.find((p) => p.productIdentifier === LIFETIME_PRODUCT && p.purchaseState === "1");
    if (bought) next.lifetime = next.lifetime ?? (Date.parse(bought.purchaseDate) || now);
    else delete next.lifetime;
  } catch {
    // Play not reachable: keep the last answer.
  }
  try {
    const { purchases } = await NativePurchases.getPurchases({ productType: PURCHASE_TYPE.SUBS });
    const active = isIOS()
      ? purchases.find((p) => APPLE_SUBSCRIPTIONS.includes(p.productIdentifier) && p.isActive === true && !p.revocationDate)
      : purchases.find((p) => p.productIdentifier === SUBSCRIPTION_PRODUCT && p.purchaseState === "1");
    if (active) next.subscription = { checked: now };
    else delete next.subscription;
  } catch {
    // Same.
  }
  // The backend's answer (lib/purchases.ts) may have come while Play was asked: keep it, it isn't Play's to change.
  savePremiumState({ ...next, server: readPremiumState().server });
}

export interface Offer {
  plan: Plan;
  /** The store's price, as it writes it ("₺149,99"); a test offer's is the panel's test price, empty when none is set. */
  price: string;
  productId: string;
  /** A subscription's base plan on Play (`yearly`, `monthly`); none for the lifetime product and on the App Store. */
  basePlan?: string;
  /** A subscription, not the lifetime product (on the App Store `basePlan` can't tell). */
  subscription?: boolean;
  offerToken?: string;
  /** Sold by the local backend's test store, not Play: no price, no payment. */
  test?: boolean;
}

/** What is on sale when Ayware's backend has never been reached: Kotlin's products, as its offering starts out. */
const DEFAULT_PACKAGES: OfferingPackage[] = [
  { key: "yearly", play: { productId: SUBSCRIPTION_PRODUCT, plan: "yearly" }, apple: { productId: APPLE_PRODUCTS.yearly } },
  { key: "monthly", play: { productId: SUBSCRIPTION_PRODUCT, plan: "monthly" }, apple: { productId: APPLE_PRODUCTS.monthly } },
  { key: "lifetime", play: { productId: LIFETIME_PRODUCT, plan: null }, apple: { productId: APPLE_PRODUCTS.lifetime } },
];

const isPlan = (key: string): key is Plan => (PLANS as readonly string[]).includes(key);

/**
 * The plans Play sells this device, with their prices, in the order of the backend's current offering (Speys' panel
 * sets it; lib/purchases.ts). A package the page doesn't know, or Play doesn't offer, is left out. Without Play, the
 * test store's plans when it is open.
 */
export async function loadOffers(): Promise<Offer[]> {
  if (!canBuy()) return testOffers();
  if (isIOS()) return appleOffers();
  const { NativePurchases, PURCHASE_TYPE } = await plugin();
  const packages = ((await loadOffering()) ?? DEFAULT_PACKAGES).filter((p) => isPlan(p.key) && p.play);
  const offers: Offer[] = [];
  for (const pkg of packages) {
    const play = pkg.play!;
    const plan = pkg.key as Plan;
    try {
      if (play.plan) {
        const { products } = await NativePurchases.getProducts({ productIdentifiers: [play.productId], productType: PURCHASE_TYPE.SUBS });
        // For a subscription Play reports the base plan as `identifier`: "monthly", "yearly".
        const product = products.find((p) => p.identifier === play.plan);
        if (product) offers.push({ plan, price: product.priceString, productId: play.productId, basePlan: play.plan, subscription: true, offerToken: product.offerToken });
      } else {
        const { products } = await NativePurchases.getProducts({ productIdentifiers: [play.productId], productType: PURCHASE_TYPE.INAPP });
        const product = products.find((p) => p.identifier === play.productId) ?? products[0];
        if (product) offers.push({ plan, price: product.priceString, productId: play.productId });
      }
    } catch {
      // Not on sale.
    }
  }
  return offers;
}

/**
 * The plans the App Store sells, in the offering's order. A package without an Apple product (the backend's offering
 * before its Apple products were added) falls back to the default one of the same plan.
 */
async function appleOffers(): Promise<Offer[]> {
  const { NativePurchases, PURCHASE_TYPE } = await plugin();
  const packages = ((await loadOffering()) ?? DEFAULT_PACKAGES).filter((p) => isPlan(p.key));
  const offers: Offer[] = [];
  for (const pkg of packages) {
    const plan = pkg.key as Plan;
    const productId = pkg.apple?.productId ?? DEFAULT_PACKAGES.find((d) => d.key === plan)?.apple?.productId;
    if (!productId) continue;
    const subscription = plan !== "lifetime";
    try {
      const { products } = await NativePurchases.getProducts({
        productIdentifiers: [productId],
        productType: subscription ? PURCHASE_TYPE.SUBS : PURCHASE_TYPE.INAPP,
      });
      const product = products.find((p) => p.identifier === productId);
      if (product) offers.push({ plan, price: product.priceString, productId, subscription });
    } catch {
      // Not on sale.
    }
  }
  return offers;
}

/** The test store's offers: the offering's Play products, without Play. Empty when the test store is closed. */
async function testOffers(): Promise<Offer[]> {
  const packages = await loadOffering();
  if (!packages || !testStoreSaid()) return [];
  return packages
    .filter((p) => isPlan(p.key) && p.play)
    .map((p) => ({ plan: p.key as Plan, price: p.testPrice ?? "", productId: p.play!.productId, basePlan: p.play!.plan ?? undefined, subscription: !!p.play!.plan, test: true }));
}

export type BuyResult = "done" | "pending" | "canceled" | "failed" | "testFailed";

/**
 * Opens the store's checkout for a plan. The purchase carries this install's customer id (lib/purchases.ts), and goes to
 * Ayware's backend as soon as it is done. A test-store offer goes straight to the backend.
 */
export async function buy(offer: Offer): Promise<BuyResult> {
  if (offer.test) {
    const answer = await syncPurchases([], [{ store: "test", productId: offer.productId, plan: offer.basePlan ?? null }]);
    return answer?.receipts.some((r) => r.ok) ? "done" : "testFailed";
  }
  if (!canBuy()) return "failed";
  const { NativePurchases, PURCHASE_TYPE } = await plugin();
  try {
    const transaction = isIOS()
      ? await NativePurchases.purchaseProduct({
          productIdentifier: offer.productId,
          productType: offer.subscription ? PURCHASE_TYPE.SUBS : PURCHASE_TYPE.INAPP,
          appAccountToken: customerId(),
        })
      : offer.basePlan
      ? await NativePurchases.purchaseProduct({
          productIdentifier: offer.productId,
          productType: PURCHASE_TYPE.SUBS,
          planIdentifier: offer.basePlan,
          offerToken: offer.offerToken,
          appAccountToken: customerId(),
        })
      : await NativePurchases.purchaseProduct({ productIdentifier: offer.productId, productType: PURCHASE_TYPE.INAPP, appAccountToken: customerId() });
    if (transaction.purchaseState === "0") return "pending";
    await Promise.allSettled([
      syncPurchases([{ productType: offer.subscription ? PURCHASE_TYPE.SUBS : PURCHASE_TYPE.INAPP, ...transaction }]),
      refreshPremium(),
    ]);
    return "done";
  } catch (error) {
    return /cancel/i.test(String(error)) ? "canceled" : "failed";
  }
}

/** Asks the store again for what this account bought (a new phone, the app installed again). */
export async function restore(): Promise<void> {
  if (!canBuy()) return;
  const { NativePurchases } = await plugin();
  try {
    await NativePurchases.restorePurchases();
  } catch {
    // Reading the purchases below is what counts.
  }
  await Promise.allSettled([refreshPremium(), syncPurchases()]);
}

/** The store's page for the subscription: change plan, cancel. */
export async function manageSubscription(): Promise<void> {
  if (!canBuy()) return;
  const { NativePurchases } = await plugin();
  await NativePurchases.manageSubscriptions();
}
