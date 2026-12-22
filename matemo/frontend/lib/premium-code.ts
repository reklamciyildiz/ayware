"use client";

import { Capacitor, CapacitorHttp, registerPlugin } from "@capacitor/core";
import type { LegacyNote } from "./legacy";
import { readCodeState, saveCodeState, type CodeState } from "./premium";
import { readStored } from "./storage";

/**
 * Premium codes (the Kotlin app's CloudflarePremiumClient + PremiumCodeValidator, the same Worker and the same licence):
 * a code a school or a friend was given opens Premium on one phone. Play purchases are separate (lib/billing.ts).
 *
 * The Worker (`commercial/cloudflare-premium` in the Kotlin repository: Cloudflare Workers + D1) takes the code and the
 * device id once (`/v1/activate`) and gives back a licence signed with its RSA key, bound to this device. The app keeps
 * the licence (`mm.premiumCode`), checks its signature here with the public key, and renews it online from day 60
 * (`/v1/renew`, the code isn't asked again); offline it is good seven days more. A licence the Worker refuses (code
 * revoked) goes at once; a Worker that can't be reached never lengthens the seven days.
 *
 * A child who had a code in the Kotlin app keeps Premium without doing anything: its licence (or, from before the
 * Worker, its code) came over in `mm.legacy` (lib/legacy.ts), and the device id is the Kotlin app's own
 * (DeviceIdPlugin.java), so the Worker knows this phone.
 *
 * Only in the phone app: the Worker sends no CORS headers, so it is called through Capacitor's native HTTP, not fetch.
 */

/** The Worker (Kotlin's `MM_CLOUDFLARE_URL`). */
export const PREMIUM_API = "https://matematik-macerasi-premium.matematik-macerasi-yigit033.workers.dev";

/** The Worker's public RSA key, SPKI, Base64 (Kotlin's `MM_CLOUDFLARE_PUBLIC_KEY_B64`): not a secret. */
export const LICENSE_PUBLIC_KEY_B64 = "MIIBojANBgkqhkiG9w0BAQEFAAOCAY8AMIIBigKCAYEA0MUbpGsobeaR7F3ACPrN2mrMp3LlGrbTtuqUyI0vR3P42UsZpYRM3WvEmyMTT4+d1BlPO7lMnpIoYugzAEZU7xbQt3ymisGej0OzjiG32Ucw1Ua+Zh/F6sxGHx0LWBxT9PSmc2ZaDrQ50oiH39a3GnLuSwGByYxJSN8DEAxzpOXG57+gIxBp8/p8yBbsuUsgCJ6o9ssYBSP0byL9zVg4ncTae9xHiGEBgmf7itwIN/dSQvUXLEP0uc99Vk5qjp1IpNaS3WhntdS0mcMC0vTi+2Saqu82COfWNlqv9Sh/4+4DFwccT+krLSH55vtj8JKKi/5mdemaQ57/ge6sH9H3fuPig2Qar9w8l54eF+Pen1B0PgZXpPW8B9U6c9Gb4wZlOyVw089BuyDulHTds0A8Oamxmhd8IzSrQYv/ukDzKcQ0tQzfY/pP0/bR4YHa4qvfIFcFyYE2cvot15IGwaJ+pRNJZdXp9Fhm/+PUPn+2R11f5gMNPzqnd7I3SxOvQpJ7AgMBAAE=";

const DAY = 86_400;
const RECHECK = 60 * DAY;
const GRACE = 7 * DAY;

/** The Worker's code check (code-format.mjs): 6-128 printable characters, no space at either end. */
export const validCode = (code: string) =>
  code.length >= 6 && code.length <= 128 && code.trim() === code && /^[\p{L}\p{N}\p{M}\p{P}\p{S} ]+$/u.test(code);

// The licence.

export interface Claims {
  /** `recheck_at`, ms. */
  recheck: number;
  /** `exp`, ms. */
  until: number;
}

const encoder = new TextEncoder();

function fromB64(text: string): Uint8Array<ArrayBuffer> {
  const raw = atob(text);
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

function fromB64Url(text: string): Uint8Array<ArrayBuffer> {
  if (!/^[A-Za-z0-9_-]+$/.test(text)) throw new Error("bad base64url");
  const b64 = text.replace(/-/g, "+").replace(/_/g, "/");
  return fromB64(b64 + "=".repeat((4 - (b64.length % 4)) % 4));
}

/** What the licence's `device_tag` must be for this device: SHA-256 of "license-device:v1:" + id, in hex. */
export async function deviceTag(deviceId: string): Promise<string> {
  const hash = await crypto.subtle.digest("SHA-256", encoder.encode(`license-device:v1:${deviceId}`));
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * The licence's times when it is the Worker's, for this device, and well formed (Kotlin's `verify`); null otherwise. An
 * expired licence still verifies: it can be renewed online, it just doesn't give Premium.
 */
export async function verifyLicense(token: string, deviceId: string, now: number, publicKey = LICENSE_PUBLIC_KEY_B64): Promise<Claims | null> {
  try {
    if (typeof token !== "string" || token.length < 64 || token.length > 4000) return null;
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const header = JSON.parse(new TextDecoder().decode(fromB64Url(parts[0])));
    if (header.alg !== "RS256" || header.kid !== "mm1" || header.typ !== "JWT") return null;
    const key = await crypto.subtle.importKey("spki", fromB64(publicKey), { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
    const signed = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, fromB64Url(parts[2]), encoder.encode(`${parts[0]}.${parts[1]}`));
    if (!signed) return null;
    const claims = JSON.parse(new TextDecoder().decode(fromB64Url(parts[1])));
    if (claims.v !== 1 || claims.aud !== "matematik-macerasi-premium") return null;
    if (claims.device_tag !== (await deviceTag(deviceId))) return null;
    const { iat, recheck_at: recheck, exp } = claims;
    if (![iat, recheck, exp].every(Number.isInteger)) return null;
    if (iat > now / 1000 + 120 || recheck - iat !== RECHECK || exp - recheck !== GRACE) return null;
    return { recheck: recheck * 1000, until: exp * 1000 };
  } catch {
    return null;
  }
}

// The Worker.

export interface Reply {
  /** HTTP status; -1 when the Worker couldn't be reached. */
  status: number;
  data: Record<string, unknown>;
}

/** What the code check needs from the phone; the tests give their own. */
export interface CodeDeps {
  post(route: "activate" | "renew", body: Record<string, string>): Promise<Reply>;
  deviceId(): Promise<string>;
  now(): number;
  publicKey?: string;
}

const DeviceId = registerPlugin<{ get(): Promise<{ id: string }> }>("DeviceId");

export const canUseCodes = () => Capacitor.isNativePlatform() && Capacitor.getPlatform() === "android";

async function post(route: "activate" | "renew", body: Record<string, string>): Promise<Reply> {
  try {
    const reply = await CapacitorHttp.post({
      url: `${PREMIUM_API}/v1/${route}`,
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      data: body,
      connectTimeout: 8000,
      readTimeout: 8000,
    });
    let data: unknown = reply.data;
    if (typeof data === "string") {
      try {
        data = JSON.parse(data);
      } catch {
        data = {};
      }
    }
    return { status: reply.status, data: data && typeof data === "object" ? (data as Record<string, unknown>) : {} };
  } catch {
    return { status: -1, data: {} };
  }
}

const phone: CodeDeps = {
  post,
  deviceId: async () => (await DeviceId.get()).id,
  now: () => Date.now(),
};

/** Keeps a licence the Worker just gave, once it checks out here and isn't already over. */
async function keep(state: CodeState, token: unknown, deviceId: string, deps: CodeDeps): Promise<boolean> {
  if (typeof token !== "string") return false;
  const claims = await verifyLicense(token, deviceId, deps.now(), deps.publicKey);
  if (!claims || claims.until <= deps.now()) return false;
  saveCodeState({ ...state, license: token, until: claims.until, recheck: claims.recheck });
  return true;
}

// Entering a code.

export type CodeResult = "done" | "invalid" | "otherCode" | "rateLimited" | "network" | "unavailable";

/** Activates a code on this device (Kotlin's `activate`). */
export async function activateCode(input: string, deps: CodeDeps = phone): Promise<CodeResult> {
  if (deps === phone && !canUseCodes()) return "unavailable";
  const code = input.trim();
  if (!validCode(code)) return "invalid";
  const state = readCodeState();
  const deviceId = await deps.deviceId();
  // One code a device: a licence of this device's (even one to renew) stands.
  if (state.license && (await verifyLicense(state.license, deviceId, deps.now(), deps.publicKey))) return "otherCode";
  const reply = await deps.post("activate", { code, deviceId });
  if (reply.status === 200 && (await keep(state, reply.data.license, deviceId, deps))) return "done";
  if (reply.status === 409) return "otherCode";
  if (reply.status === 429) return "rateLimited";
  if (reply.status === 400) return "invalid";
  if (reply.status < 0) return "network";
  return "unavailable";
}

// The check on every launch.

let running: Promise<void> | null = null;

/** Checks the licence, renews it when due, and brings over the Kotlin app's code once (Kotlin's `checkAndSync`). */
export function refreshCode(deps: CodeDeps = phone): Promise<void> {
  if (deps === phone && !canUseCodes()) return Promise.resolve();
  running ??= check(deps).finally(() => {
    running = null;
  });
  return running;
}

async function check(deps: CodeDeps): Promise<void> {
  let state = readCodeState();
  const legacy = readStored<LegacyNote | null>("mm.legacy", null)?.code;
  // The Kotlin app's signed licence, taken over the first time.
  if (!state.license && legacy?.license && !state.legacyTried) state = { ...state, license: legacy.license };

  if (state.license) {
    const deviceId = await deps.deviceId();
    const claims = await verifyLicense(state.license, deviceId, deps.now(), deps.publicKey);
    if (claims) {
      if (deps.now() < claims.recheck) {
        saveCodeState({ ...state, until: claims.until, recheck: claims.recheck });
        return;
      }
      const reply = await deps.post("renew", { license: state.license, deviceId });
      if (reply.status === 200 && (await keep(state, reply.data.license, deviceId, deps))) return;
      if (reply.status === 401 || reply.status === 403) {
        // The Worker said no (code revoked): Premium from the code ends now.
        saveCodeState({ legacyTried: true });
        return;
      }
      // Not reachable: what's left of the seven days stands, never more.
      saveCodeState({ ...state, until: claims.until, recheck: claims.recheck });
      return;
    }
    // Not this device's, or not the Worker's: dropped.
    state = { legacyTried: state.legacyTried };
    saveCodeState(state);
  }

  // A Kotlin code from before the Worker (no licence): activated again once, quietly, for the same device.
  if (!state.legacyTried && legacy?.codePremium && legacy.activated) {
    const result = await activateCode(legacy.activated, deps);
    if (result === "done") return;
    if (result === "invalid" || result === "otherCode") saveCodeState({ ...readCodeState(), legacyTried: true });
    // Network, too many tries, Worker down: tried again on the next launch.
    return;
  }
  if (legacy?.license && !state.legacyTried) saveCodeState({ ...readCodeState(), legacyTried: true });
}
