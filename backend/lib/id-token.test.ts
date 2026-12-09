import { generateKeyPairSync, sign, type JsonWebKey } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { IdTokenError, setKeyLoaderForTests, verifiedEmail, verifyIdToken } from "./id-token";

const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const jwk = { ...(publicKey.export({ format: "jwk" }) as JsonWebKey), kid: "k1", alg: "RS256", use: "sig" };

const NOW = 1_800_000_000;
const CHECK = {
  jwksUrl: "https://issuer.test/keys",
  issuers: ["https://issuer.test"],
  audiences: ["client-1"],
  now: NOW,
};

function token(claims: Record<string, unknown>, header: Record<string, unknown> = { alg: "RS256", kid: "k1" }): string {
  const part = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const body = `${part(header)}.${part({ iss: "https://issuer.test", aud: "client-1", sub: "u1", exp: NOW + 600, iat: NOW, ...claims })}`;
  return `${body}.${sign("RSA-SHA256", Buffer.from(body), privateKey).toString("base64url")}`;
}

let loads = 0;
beforeEach(() => {
  loads = 0;
  setKeyLoaderForTests(async () => {
    loads++;
    return { keys: [jwk], maxAgeMs: 60_000 };
  });
});
afterEach(() => setKeyLoaderForTests(null));

describe("verifyIdToken", () => {
  it("accepts a good token", async () => {
    const claims = await verifyIdToken(token({ email: "A@x.com", email_verified: "true" }), CHECK);
    expect(claims.sub).toBe("u1");
    expect(verifiedEmail(claims)).toBe("a@x.com");
  });

  it("caches the keys", async () => {
    await verifyIdToken(token({}), CHECK);
    await verifyIdToken(token({}), CHECK);
    expect(loads).toBe(1);
  });

  it("refetches once for an unknown key id", async () => {
    await expect(verifyIdToken(token({}, { alg: "RS256", kid: "other" }), CHECK)).rejects.toThrow(IdTokenError);
    expect(loads).toBe(2);
  });

  it("rejects a tampered payload", async () => {
    const [h, , s] = token({}).split(".");
    const forged = Buffer.from(JSON.stringify({ iss: "https://issuer.test", aud: "client-1", sub: "admin", exp: NOW + 600 })).toString("base64url");
    await expect(verifyIdToken(`${h}.${forged}.${s}`, CHECK)).rejects.toThrow("Bad signature");
  });

  it("checks issuer, audience and expiry", async () => {
    await expect(verifyIdToken(token({ iss: "https://evil.test" }), CHECK)).rejects.toThrow("Wrong issuer");
    await expect(verifyIdToken(token({ aud: "client-2" }), CHECK)).rejects.toThrow("Wrong audience");
    await expect(verifyIdToken(token({ exp: NOW - 120 }), CHECK)).rejects.toThrow("Token expired");
  });

  it("refuses when no client id is configured", async () => {
    await expect(verifyIdToken(token({}), { ...CHECK, audiences: [] })).rejects.toThrow("No client id configured");
  });

  it("keeps unverified e-mail out", async () => {
    const claims = await verifyIdToken(token({ email: "a@x.com", email_verified: false }), CHECK);
    expect(verifiedEmail(claims)).toBeNull();
  });
});
