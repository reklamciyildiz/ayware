import { secret } from "encore.dev/config";
import { createPlayClient, type PlayClient, type VerifyReceiptOptions } from "@speys/store-purchases";
import type { PurchaseApp } from "./apps";

/** The Google Play service account (JSON, one line) that checks purchases; empty until it exists. */
const playServiceAccount = secret("PlayServiceAccount");

/** A secret that isn't set reads as empty: the store is then "not configured", not an error at startup. */
function read(value: () => string): string {
  try {
    return value() ?? "";
  } catch {
    return "";
  }
}

const playClients = new Map<string, PlayClient>();

/** Play's client for an app, or null while the service account isn't set. */
export function playFor(app: PurchaseApp): PlayClient | null {
  const account = read(playServiceAccount).trim();
  if (!account) return null;
  let client = playClients.get(app.id);
  if (!client) {
    client = createPlayClient({ packageName: app.packageName, serviceAccount: account });
    playClients.set(app.id, client);
  }
  return client;
}

/** What `verifyReceipt` needs. Apple is checked locally against Apple's root: nothing to set up. */
export function storesFor(app: PurchaseApp): VerifyReceiptOptions {
  return { apple: { bundleId: app.bundleId }, play: playFor(app) ?? undefined };
}

export const playConfigured = () => read(playServiceAccount).trim() !== "";

export { read as readSecret };
