import { createPublicKey, verify, type JsonWebKey, type KeyObject } from "node:crypto";

/**
 * Verifies an OpenID Connect ID token (Google, Apple, later Speys) signed with RS256 against the issuer's published
 * keys. No dependency: Node reads JWKs directly.
 *
 * Kept free of Encore so it can be tested on its own.
 */

export interface IdTokenCheck {
  /** Where the issuer publishes its signing keys. */
  jwksUrl: string;
  /** Accepted `iss` values. */
  issuers: string[];
  /** Accepted `aud` values: our client ids at that issuer. */
  audiences: string[];
  /** Seconds since epoch; defaults to now. */
  now?: number;
}

export interface IdTokenClaims {
  iss: string;
  sub: string;
  aud: string | string[];
  exp: number;
  iat?: number;
  email?: string;
  /** Google sends a boolean, Apple sends "true" / "false". */
  email_verified?: boolean | string;
  name?: string;
  [claim: string]: unknown;
}

export class IdTokenError extends Error {}

/** Clock difference tolerated between us and the issuer. */
const SKEW_SECONDS = 60;
/** How long keys are kept when the issuer sends no max-age. */
const DEFAULT_KEY_TTL_MS = 60 * 60 * 1000;

type KeyLoader = (url: string) => Promise<{ keys: JsonWebKey[]; maxAgeMs: number }>;

async function fetchKeys(url: string): Promise<{ keys: JsonWebKey[]; maxAgeMs: number }> {
  const res = await fetch(url);
  if (!res.ok) throw new IdTokenError(`Could not load signing keys (${res.status})`);
  const body = (await res.json()) as { keys?: JsonWebKey[] };
  const maxAge = /max-age=(\d+)/.exec(res.headers.get("cache-control") ?? "")?.[1];
  return { keys: body.keys ?? [], maxAgeMs: maxAge ? Number(maxAge) * 1000 : DEFAULT_KEY_TTL_MS };
}

let loadKeys: KeyLoader = fetchKeys;
const keyCache = new Map<string, { keys: Map<string, KeyObject>; until: number }>();

/** Tests swap the network for fixed keys. */
export function setKeyLoaderForTests(loader: KeyLoader | null): void {
  loadKeys = loader ?? fetchKeys;
  keyCache.clear();
}

async function keysFor(url: string, forceRefresh: boolean): Promise<Map<string, KeyObject>> {
  const cached = keyCache.get(url);
  if (cached && !forceRefresh && Date.now() < cached.until) return cached.keys;

  const { keys, maxAgeMs } = await loadKeys(url);
  const byId = new Map<string, KeyObject>();
  for (const jwk of keys) {
    const kid = (jwk as { kid?: string }).kid;
    if (!kid || jwk.kty !== "RSA") continue;
    byId.set(kid, createPublicKey({ key: jwk, format: "jwk" }));
  }
  keyCache.set(url, { keys: byId, until: Date.now() + maxAgeMs });
  return byId;
}

function decodePart<T>(part: string, what: string): T {
  try {
    return JSON.parse(Buffer.from(part, "base64url").toString("utf8")) as T;
  } catch {
    throw new IdTokenError(`Malformed token ${what}`);
  }
}

export async function verifyIdToken(token: string, check: IdTokenCheck): Promise<IdTokenClaims> {
  if (check.audiences.length === 0) throw new IdTokenError("No client id configured");

  const parts = token.split(".");
  if (parts.length !== 3) throw new IdTokenError("Malformed token");
  const [headerPart, payloadPart, signaturePart] = parts;

  const header = decodePart<{ alg?: string; kid?: string }>(headerPart, "header");
  if (header.alg !== "RS256" || !header.kid) throw new IdTokenError("Unsupported token algorithm");

  // An unknown key id usually means the issuer rotated its keys: refetch once.
  let key = (await keysFor(check.jwksUrl, false)).get(header.kid);
  if (!key) key = (await keysFor(check.jwksUrl, true)).get(header.kid);
  if (!key) throw new IdTokenError("Unknown signing key");

  const signed = Buffer.from(`${headerPart}.${payloadPart}`);
  if (!verify("RSA-SHA256", signed, key, Buffer.from(signaturePart, "base64url"))) {
    throw new IdTokenError("Bad signature");
  }

  const claims = decodePart<IdTokenClaims>(payloadPart, "payload");
  const now = check.now ?? Math.floor(Date.now() / 1000);

  if (!check.issuers.includes(claims.iss)) throw new IdTokenError("Wrong issuer");
  const audiences = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
  if (!audiences.some((aud) => check.audiences.includes(aud))) throw new IdTokenError("Wrong audience");
  if (typeof claims.exp !== "number" || claims.exp + SKEW_SECONDS < now) throw new IdTokenError("Token expired");
  if (typeof claims.iat === "number" && claims.iat - SKEW_SECONDS > now) throw new IdTokenError("Token issued in the future");
  if (typeof claims.sub !== "string" || !claims.sub) throw new IdTokenError("Token has no subject");

  return claims;
}

/** The token's e-mail, only when the issuer says it is verified. */
export function verifiedEmail(claims: IdTokenClaims): string | null {
  const verified = claims.email_verified === true || claims.email_verified === "true";
  if (!verified || typeof claims.email !== "string" || !claims.email.includes("@")) return null;
  return claims.email.trim().toLowerCase();
}
