import { beforeAll, beforeEach, describe, expect, test } from "bun:test";

// A device's localStorage, before the modules that read it are loaded.
const store = new Map<string, string>();
const fakeStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, String(v)),
  removeItem: (k: string) => void store.delete(k),
};
Object.assign(globalThis, { window: globalThis, localStorage: fakeStorage });
globalThis.addEventListener ??= () => {};
globalThis.removeEventListener ??= () => {};

const { activateCode, deviceTag, refreshCode, validCode, verifyLicense } = await import("./premium-code");
type Reply = import("./premium-code").Reply;
const { codeActive, premiumNow, readCodeState } = await import("./premium");

const DAY = 86_400;
const NOW = Date.UTC(2026, 11, 8, 12) as number;
const DEVICE = "a1b2c3d4e5f60718";

const enc = new TextEncoder();
const b64u = (bytes: ArrayBuffer | Uint8Array) =>
  Buffer.from(bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes)).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

let keys: CryptoKeyPair;
let otherKeys: CryptoKeyPair;
let publicKey: string;

const rsa = () =>
  crypto.subtle.generateKey(
    { name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" },
    true,
    ["sign", "verify"],
  ) as Promise<CryptoKeyPair>;

beforeAll(async () => {
  keys = await rsa();
  otherKeys = await rsa();
  publicKey = Buffer.from(await crypto.subtle.exportKey("spki", keys.publicKey)).toString("base64");
});

/** A licence as the Worker's issueLicense makes it. */
async function license(opts: { device?: string; iat?: number; recheck?: number; grace?: number; key?: CryptoKey; aud?: string } = {}) {
  const iat = opts.iat ?? Math.floor(NOW / 1000);
  const recheck = iat + (opts.recheck ?? 60 * DAY);
  const header = b64u(enc.encode(JSON.stringify({ alg: "RS256", typ: "JWT", kid: "mm1" })));
  const payload = b64u(
    enc.encode(
      JSON.stringify({
        v: 1,
        aud: opts.aud ?? "matematik-macerasi-premium",
        code: "c".repeat(64),
        activation: "act-1",
        device_tag: await deviceTag(opts.device ?? DEVICE),
        iat,
        recheck_at: recheck,
        exp: recheck + (opts.grace ?? 7 * DAY),
      }),
    ),
  );
  const sig = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", opts.key ?? keys.privateKey, enc.encode(`${header}.${payload}`));
  return `${header}.${payload}.${b64u(sig)}`;
}

/** The phone, with a Worker that answers from a list. */
function phone(replies: Reply[] = [], at = NOW) {
  const calls: { route: string; body: Record<string, string> }[] = [];
  return {
    calls,
    deps: {
      publicKey,
      now: () => at,
      deviceId: async () => DEVICE,
      post: async (route: "activate" | "renew", body: Record<string, string>) => {
        calls.push({ route, body });
        return replies.shift() ?? { status: -1, data: {} };
      },
    },
  };
}

beforeEach(() => store.clear());

describe("licence check", () => {
  test("the Worker's licence for this device gives its times", async () => {
    const claims = await verifyLicense(await license(), DEVICE, NOW, publicKey);
    expect(claims).toEqual({ recheck: NOW + 60 * DAY * 1000, until: NOW + 67 * DAY * 1000 });
  });

  test("another device, another key, another audience, other periods, a later issue: refused", async () => {
    expect(await verifyLicense(await license({ device: "someoneelse99" }), DEVICE, NOW, publicKey)).toBeNull();
    expect(await verifyLicense(await license({ key: otherKeys.privateKey }), DEVICE, NOW, publicKey)).toBeNull();
    expect(await verifyLicense(await license({ aud: "other" }), DEVICE, NOW, publicKey)).toBeNull();
    expect(await verifyLicense(await license({ recheck: 365 * DAY }), DEVICE, NOW, publicKey)).toBeNull();
    expect(await verifyLicense(await license({ grace: 30 * DAY }), DEVICE, NOW, publicKey)).toBeNull();
    expect(await verifyLicense(await license({ iat: Math.floor(NOW / 1000) + 3600 }), DEVICE, NOW, publicKey)).toBeNull();
    expect(await verifyLicense("not.a.licence", DEVICE, NOW, publicKey)).toBeNull();
  });

  test("a payload changed after signing is refused", async () => {
    const [h, , s] = (await license()).split(".");
    const forged = b64u(enc.encode(JSON.stringify({ v: 1, aud: "matematik-macerasi-premium", exp: 9e9 })));
    expect(await verifyLicense(`${h}.${forged}.${s}`, DEVICE, NOW, publicKey)).toBeNull();
  });

  test("an expired licence still verifies (it renews online) but gives no Premium", async () => {
    const old = Math.floor(NOW / 1000) - 100 * DAY;
    expect(await verifyLicense(await license({ iat: old }), DEVICE, NOW, publicKey)).not.toBeNull();
    expect(codeActive({ license: "x", until: NOW - 1 }, NOW)).toBe(false);
  });

  test("the code format is the Worker's", () => {
    expect(validCode("MM-1A2B-3C4D")).toBe(true);
    expect(validCode("OKUL 2026")).toBe(true);
    expect(validCode("abc")).toBe(false);
    expect(validCode(" MM-1A2B-3C4D")).toBe(false);
    expect(validCode("MM\u0000ABCDEF")).toBe(false);
  });
});

describe("entering a code", () => {
  test("a good code keeps the licence and opens Premium", async () => {
    const { deps, calls } = phone([{ status: 200, data: { status: "ACTIVE", license: await license() } }]);
    expect(await activateCode("  MM-1A2B-3C4D  ", deps)).toBe("done");
    expect(calls).toEqual([{ route: "activate", body: { code: "MM-1A2B-3C4D", deviceId: DEVICE } }]);
    expect(codeActive(readCodeState(), NOW)).toBe(true);
    expect(premiumNow(NOW)).toBe(true);
  });

  test("the Worker's answers", async () => {
    for (const [status, result] of [
      [400, "invalid"],
      [409, "otherCode"],
      [429, "rateLimited"],
      [503, "unavailable"],
      [-1, "network"],
    ] as const) {
      const { deps } = phone([{ status, data: {} }]);
      expect(await activateCode("MM-1A2B-3C4D", deps)).toBe(result);
    }
    expect(readCodeState()).toEqual({});
  });

  test("a licence the Worker sent that doesn't check out is not kept", async () => {
    const { deps } = phone([{ status: 200, data: { license: await license({ key: otherKeys.privateKey }) } }]);
    expect(await activateCode("MM-1A2B-3C4D", deps)).toBe("unavailable");
    expect(premiumNow(NOW)).toBe(false);
  });

  test("a short code is refused without asking the Worker", async () => {
    const { deps, calls } = phone();
    expect(await activateCode("abc", deps)).toBe("invalid");
    expect(calls).toHaveLength(0);
  });

  test("one code a device", async () => {
    store.set("mm.premiumCode", JSON.stringify({ license: await license() }));
    const { deps, calls } = phone();
    expect(await activateCode("MM-OTHER-CODE", deps)).toBe("otherCode");
    expect(calls).toHaveLength(0);
  });
});

describe("the check on launch", () => {
  test("before day 60 the licence is only checked here", async () => {
    store.set("mm.premiumCode", JSON.stringify({ license: await license() }));
    const { deps, calls } = phone([], NOW + 10 * DAY * 1000);
    await refreshCode(deps);
    expect(calls).toHaveLength(0);
    expect(premiumNow(NOW + 10 * DAY * 1000)).toBe(true);
  });

  test("from day 60 it renews online", async () => {
    const later = NOW + 61 * DAY * 1000;
    store.set("mm.premiumCode", JSON.stringify({ license: await license() }));
    const fresh = await license({ iat: Math.floor(later / 1000) });
    const { deps, calls } = phone([{ status: 200, data: { license: fresh } }], later);
    await refreshCode(deps);
    expect(calls[0].route).toBe("renew");
    expect(readCodeState().license).toBe(fresh);
    expect(readCodeState().until).toBe(later + 67 * DAY * 1000);
  });

  test("a revoked code ends Premium at once", async () => {
    const later = NOW + 61 * DAY * 1000;
    store.set("mm.premiumCode", JSON.stringify({ license: await license() }));
    const { deps } = phone([{ status: 403, data: { error: "LICENSE_REVOKED" } }], later);
    await refreshCode(deps);
    expect(readCodeState().license).toBeUndefined();
    expect(premiumNow(later)).toBe(false);
  });

  test("offline the seven days stand and are never lengthened", async () => {
    store.set("mm.premiumCode", JSON.stringify({ license: await license() }));
    const day62 = NOW + 62 * DAY * 1000;
    await refreshCode(phone([], day62).deps);
    expect(premiumNow(day62)).toBe(true);
    expect(readCodeState().until).toBe(NOW + 67 * DAY * 1000);
    const day68 = NOW + 68 * DAY * 1000;
    await refreshCode(phone([], day68).deps);
    expect(premiumNow(day68)).toBe(false);
    // The licence stays, to renew late once the Worker answers.
    expect(readCodeState().license).toBeDefined();
  });

  test("a stored 'until' without a licence that checks out gives nothing", async () => {
    store.set("mm.premiumCode", JSON.stringify({ license: await license({ key: otherKeys.privateKey }), until: NOW + 999 * DAY * 1000 }));
    await refreshCode(phone().deps);
    expect(premiumNow(NOW)).toBe(false);
  });
});

describe("the Kotlin app's code", () => {
  test("its signed licence is taken over without asking anything", async () => {
    store.set("mm.legacy", JSON.stringify({ at: NOW, found: true, code: { license: await license(), device: DEVICE } }));
    const { deps, calls } = phone();
    await refreshCode(deps);
    expect(calls).toHaveLength(0);
    expect(premiumNow(NOW)).toBe(true);
  });

  test("a code from before the Worker is activated again once, for the same device", async () => {
    store.set("mm.legacy", JSON.stringify({ at: NOW, found: true, code: { activated: "OKUL-2025", codePremium: true, device: DEVICE } }));
    const { deps, calls } = phone([{ status: 200, data: { license: await license() } }]);
    await refreshCode(deps);
    expect(calls).toEqual([{ route: "activate", body: { code: "OKUL-2025", deviceId: DEVICE } }]);
    expect(premiumNow(NOW)).toBe(true);
  });

  test("a refused Kotlin code is not tried on every launch; a network failure is", async () => {
    store.set("mm.legacy", JSON.stringify({ at: NOW, found: true, code: { activated: "OKUL-2025", codePremium: true } }));
    const offline = phone();
    await refreshCode(offline.deps);
    expect(offline.calls).toHaveLength(1);
    const refused = phone([{ status: 400, data: {} }]);
    await refreshCode(refused.deps);
    expect(refused.calls).toHaveLength(1);
    const after = phone();
    await refreshCode(after.deps);
    expect(after.calls).toHaveLength(0);
    expect(premiumNow(NOW)).toBe(false);
  });

  test("a Kotlin licence for another device is dropped once", async () => {
    store.set("mm.legacy", JSON.stringify({ at: NOW, found: true, code: { license: await license({ device: "anotherphone1" }) } }));
    await refreshCode(phone().deps);
    expect(premiumNow(NOW)).toBe(false);
    expect(readCodeState()).toEqual({ legacyTried: true });
  });
});
