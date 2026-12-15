import { timingSafeEqual } from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";
import { api } from "encore.dev/api";
import { secret } from "encore.dev/config";
import { decodeAppleNotification, decodePlayNotification, StorePurchaseError, type Purchase } from "@speys/store-purchases";
import { PURCHASE_APPS, type PurchaseApp } from "./apps";
import { purchasesDb } from "./db";
import { savePurchase } from "./ledger";
import { playFor, readSecret } from "./stores";

/**
 * The stores tell us when something changes while the app is closed: a renewal, a cancellation, a refund.
 *
 * - App Store Server Notifications V2: `POST /purchases/<app>/apple` (production and sandbox URLs the same). Signed by
 *   Apple, checked locally.
 * - Google Play real-time developer notifications: a Pub/Sub push to `POST /purchases/<app>/play/<token>`. Not signed:
 *   the secret in the address keeps strangers out, and only "which purchase changed" is read; its state comes from Play.
 *
 * Both stores send the same notification again: each is kept once in `purchases.events`. A store error answers 500
 * so the store tries again later.
 */

const playNotificationToken = secret("PlayNotificationToken");

const MAX_BODY = 256 * 1024;

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks: Buffer[] = [];
    req.on("data", (chunk: Buffer) => {
      size += chunk.length;
      if (size > MAX_BODY) {
        reject(new Error("too_large"));
        req.destroy();
      } else chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

function answer(res: ServerResponse, status: number, body: Record<string, unknown> = {}): void {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(body));
}

/** `/purchases/<app>/<store>[/<token>]` from the request's path. */
function route(req: IncomingMessage): { app: PurchaseApp | null; token: string } {
  const parts = new URL(req.url ?? "/", "http://x").pathname.split("/").filter(Boolean);
  const id = parts[1] ?? "";
  return { app: Object.hasOwn(PURCHASE_APPS, id) ? PURCHASE_APPS[id] : null, token: parts[3] ?? "" };
}

/** Whether this notification was already handled; records it otherwise. */
async function seen(store: "apple" | "play", id: string | null, app: string, type: string, purchaseId: string | null): Promise<boolean> {
  if (!id) return false;
  const { error } = await purchasesDb().from("events").insert({ store, id, app, type, purchase_id: purchaseId });
  return error?.code === "23505";
}

async function forget(store: "apple" | "play", id: string | null): Promise<void> {
  if (id) await purchasesDb().from("events").delete().eq("store", store).eq("id", id);
}

const sameSecret = (a: string, b: string) => {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

export const appleNotification = api.raw(
  { expose: true, auth: false, method: "POST", path: "/purchases/:app/apple" },
  async (req, res) => {
    const { app } = route(req);
    if (!app) return answer(res, 404, { error: "unknown_app" });
    let note;
    try {
      note = decodeAppleNotification(JSON.parse(await readBody(req)), { bundleId: app.bundleId });
    } catch (err) {
      const code = err instanceof StorePurchaseError ? err.code : "malformed";
      console.warn(`[purchases] apple notification refused: ${code}`);
      return answer(res, 400, { error: code });
    }
    if (await seen("apple", note.id, app.id, note.subtype ? `${note.type}/${note.subtype}` : note.type, note.purchase?.id ?? null)) {
      return answer(res, 200, { duplicate: true });
    }
    try {
      if (note.purchase) await savePurchase(app, note.purchase, null);
    } catch (err) {
      await forget("apple", note.id);
      console.error("[purchases] apple notification failed:", err);
      return answer(res, 500, { error: "failed" });
    }
    answer(res, 200, { ok: true });
  },
);

export const playNotification = api.raw(
  { expose: true, auth: false, method: "POST", path: "/purchases/:app/play/:token" },
  async (req, res) => {
    const { app, token } = route(req);
    const expected = readSecret(playNotificationToken);
    if (!app || !expected || !sameSecret(token, expected)) return answer(res, 404, { error: "not_found" });
    const play = playFor(app);
    if (!play) return answer(res, 503, { error: "store_not_configured" });

    let note;
    try {
      note = decodePlayNotification(JSON.parse(await readBody(req)), { packageName: app.packageName });
    } catch (err) {
      const code = err instanceof StorePurchaseError ? err.code : "malformed";
      console.warn(`[purchases] play notification refused: ${code}`);
      // Pub/Sub retries anything but 2xx for days: a message we can never read is dropped.
      return answer(res, 200, { ignored: code });
    }
    if (note.kind === "test" || !note.purchaseToken) return answer(res, 200, { ok: true });
    if (await seen("play", note.id, app.id, note.type, note.purchaseToken)) return answer(res, 200, { duplicate: true });

    try {
      // A refund (VOIDED) names the token; what kind it was, the stored row knows.
      const { data: stored } = await purchasesDb().from("purchases").select("kind, product_id").eq("store", "play").eq("id", note.purchaseToken).maybeSingle();
      const kind = note.kind === "unknown" ? stored?.kind : note.kind;
      const productId = note.productId ?? stored?.product_id ?? null;
      let purchase: Purchase | null = null;
      if (kind === "subscription") purchase = await play.verifySubscription({ purchaseToken: note.purchaseToken });
      else if (kind === "one_time" && productId) purchase = await play.verifyProduct({ productId, purchaseToken: note.purchaseToken });
      if (purchase) await savePurchase(app, purchase, null);
    } catch (err) {
      if (err instanceof StorePurchaseError && err.code === "not_found") return answer(res, 200, { ignored: "not_found" });
      await forget("play", note.id);
      console.error("[purchases] play notification failed:", err);
      return answer(res, 500, { error: "failed" });
    }
    answer(res, 200, { ok: true });
  },
);
