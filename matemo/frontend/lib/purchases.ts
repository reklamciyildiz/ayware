"use client";

import { Capacitor } from "@capacitor/core";
import { toReceipt, type Receipt } from "@speys/store-purchases/client";
import { currentAccount, accountToken } from "./account";
import { accountOffered, aywareFetch } from "./ayware";
import { readPremiumState, savePremiumState } from "./premium";
import { readStored, writeStored } from "./storage";

/**
 * Premium through Ayware's backend (`apps/ayware/backend/purchases`, RevenueCat's layers; managed from Speys' panel).
 * The store's purchases are sent there, checked with the store (@speys/store-purchases) and kept; the backend answers
 * what is open (`premium`), which also covers Premium given by hand from the panel and, once someone signs in, what
 * the account bought on another install.
 *
 * This install is a customer of its own: a random id made once, kept on the device (`mm.purchases`, never synced:
 * lib/sync-merge.ts), sent with every purchase as Apple's `appAccountToken` / Play's account id so the stores tie the
 * purchase to it. Signed in, the backend links it to the account.
 *
 * Only where the backend is offered (`accountOffered`: the dev server today, and the cloud address once Ayware has
 * one). Elsewhere, and when the backend can't be reached, Premium is what the store says on the device (lib/billing.ts):
 * the backend adds to it, never takes the device's own purchase away.
 */

const APP = "matemo";
const KEY = "mm.purchases";

/** What the paywall sells: the backend's current offering (`yearly`, `monthly`, `lifetime`…), in order. */
export interface OfferingPackage {
  key: string;
  play: { productId: string; plan: string | null } | null;
  apple: { productId: string } | null;
  /** The test store's price, set in Speys' panel; only a local backend sends it. */
  testPrice?: string | null;
}

interface PurchasesState {
  customer?: string;
  /** The last offering the backend gave; used when it can't be reached. */
  offering?: OfferingPackage[] | null;
}

/**
 * A purchase in the backend's test store (RevenueCat's "Test Store"): only a local backend opens it, no store and no
 * payment; it sells the Play products. Lets the dev server's web page buy Premium (`apps/ayware/backend/purchases/test-store.ts`).
 */
export interface TestReceipt {
  store: "test";
  productId: string;
  plan: string | null;
}

const read = () => readStored<PurchasesState>(KEY, {});

/** This install's customer id, made on first use. */
export function customerId(): string {
  const state = read();
  if (state.customer) return state.customer;
  const customer = crypto.randomUUID();
  writeStored(KEY, { ...state, customer });
  return customer;
}

/** Whether purchases go through the backend here. */
export const backendPurchases = () => accountOffered();

/** The account's token, only when someone signed in here: a child without an account never loads Firebase. */
async function tokenIfSignedIn(): Promise<string | null> {
  return currentAccount().user ? accountToken() : null;
}

export interface SyncResponse {
  customer: string;
  entitlements: { key: string; expiresAt: string | null; source: "purchase" | "grant" | "school" }[];
  receipts: { store: string; productId: string | null; ok: boolean; error: string | null }[];
}

/** The receipts of everything the store says this device holds. */
async function deviceReceipts(): Promise<Receipt[]> {
  if (!Capacitor.isNativePlatform()) return [];
  const { NativePurchases, PURCHASE_TYPE } = await import("@capgo/native-purchases");
  const platform = Capacitor.getPlatform();
  const receipts: Receipt[] = [];
  for (const productType of [PURCHASE_TYPE.INAPP, PURCHASE_TYPE.SUBS]) {
    try {
      const { purchases } = await NativePurchases.getPurchases({ productType });
      for (const purchase of purchases) {
        // Play leaves the product type out of what it lists; the query says which it is.
        const receipt = toReceipt({ productType, ...purchase }, platform);
        if (receipt) receipts.push(receipt);
      }
    } catch {
      // The store not reachable: what it holds goes next time.
    }
  }
  return receipts;
}

/**
 * Sends the device's purchases (and `extra`, a purchase that just finished; `test`, a test-store purchase) to the
 * backend and keeps its answer in `mm.premium` (`server`). Quiet when the backend is not offered or not reachable: the
 * last answer stands, and null comes back.
 */
export async function syncPurchases(extra: object[] = [], test: TestReceipt[] = []): Promise<SyncResponse | null> {
  if (!backendPurchases()) return null;
  const platform = Capacitor.getPlatform();
  const receipts = [...extra.map((t) => toReceipt(t, platform)).filter((r): r is Receipt => !!r), ...(await deviceReceipts())];
  const unique = [...new Map(receipts.map((r) => [JSON.stringify(r), r])).values(), ...test];
  try {
    const answer = await aywareFetch<SyncResponse>(`/purchases/${APP}/sync`, await tokenIfSignedIn(), {
      method: "POST",
      body: JSON.stringify({ customer: customerId(), receipts: unique }),
    });
    const premium = answer.entitlements.find((e) => e.key === "premium");
    savePremiumState({
      ...readPremiumState(),
      server: premium
        ? { active: true, until: premium.expiresAt ? Date.parse(premium.expiresAt) : null, checked: Date.now() }
        : { active: false, until: null, checked: Date.now() },
    });
    return answer;
  } catch (error) {
    console.warn("[purchases] sync failed", error);
    return null;
  }
}

interface OfferingResponse {
  offering: { key: string; packages: OfferingPackage[] } | null;
  /** A local backend: its test store sells without a store (`TestReceipt`). */
  testStore: boolean;
}

let testStore = false;

/** The packages on sale, from the backend (kept for when it can't be reached); null when it was never reached. */
export async function loadOffering(): Promise<OfferingPackage[] | null> {
  if (!backendPurchases()) return null;
  try {
    const answer = await aywareFetch<OfferingResponse>(`/purchases/${APP}/offering`, null);
    testStore = answer.testStore;
    const packages = answer.offering?.packages ?? [];
    writeStored(KEY, { ...read(), offering: packages });
    return packages;
  } catch {
    return read().offering ?? null;
  }
}

/** Whether the backend's test store is open (a local backend), as the last offering said. */
export const testStoreSaid = () => testStore;

/** Whether the backend's test store is open (a local backend); asks the backend for the offering. */
export async function testStoreOpen(): Promise<boolean> {
  await loadOffering();
  return testStore;
}

/** Takes back this install's (and its account's) test purchases, then asks again what is open. */
export async function resetTestPurchases(): Promise<void> {
  if (!backendPurchases()) return;
  try {
    await aywareFetch(`/purchases/${APP}/test/reset`, await tokenIfSignedIn(), {
      method: "POST",
      body: JSON.stringify({ customer: customerId() }),
    });
  } catch (error) {
    console.warn("[purchases] test reset failed", error);
  }
  await syncPurchases();
}
