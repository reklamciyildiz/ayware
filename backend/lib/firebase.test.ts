import { generateKeyPairSync, sign, type JsonWebKey } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cleanName, FIREBASE_JWKS_URL, verifyFirebaseToken } from "./firebase";
import { setKeyLoaderForTests } from "./id-token";

const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const jwk = { ...(publicKey.export({ format: "jwk" }) as JsonWebKey), kid: "f1", alg: "RS256", use: "sig" };

const NOW = 1_800_000_000;
const PROJECT = "demo-project";

function token(claims: Record<string, unknown>): string {
  const part = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const body = `${part({ alg: "RS256", kid: "f1" })}.${part({
    iss: `https://securetoken.google.com/${PROJECT}`,
    aud: PROJECT,
    sub: "uid-1",
    auth_time: NOW - 30,
    iat: NOW,
    exp: NOW + 3600,
    ...claims,
  })}`;
  return `${body}.${sign("RSA-SHA256", Buffer.from(body), privateKey).toString("base64url")}`;
}

let urls: string[] = [];
beforeEach(() => {
  urls = [];
  setKeyLoaderForTests(async (url) => {
    urls.push(url);
    return { keys: [jwk], maxAgeMs: 60_000 };
  });
});
afterEach(() => setKeyLoaderForTests(null));

describe("verifyFirebaseToken", () => {
  it("gives the uid as the auth id", async () => {
    const identity = await verifyFirebaseToken(
      token({ email: "Veli@x.com", email_verified: true, name: "  Ayşe   Yılmaz " }),
      PROJECT,
      NOW,
    );
    expect(identity).toEqual({ authId: "uid-1", email: "veli@x.com", name: "Ayşe Yılmaz" });
    expect(urls).toEqual([FIREBASE_JWKS_URL]);
  });

  it("rejects another project's token", async () => {
    await expect(verifyFirebaseToken(token({ aud: "other" }), PROJECT, NOW)).rejects.toThrow("Wrong audience");
    await expect(verifyFirebaseToken(token({ iss: "https://securetoken.google.com/other" }), PROJECT, NOW)).rejects.toThrow(
      "Wrong issuer",
    );
  });

  it("needs a project id and a past auth_time", async () => {
    await expect(verifyFirebaseToken(token({}), "", NOW)).rejects.toThrow("No Firebase project configured");
    await expect(verifyFirebaseToken(token({ auth_time: NOW + 600 }), PROJECT, NOW)).rejects.toThrow("Bad auth_time");
    await expect(verifyFirebaseToken(token({ auth_time: undefined }), PROJECT, NOW)).rejects.toThrow("Bad auth_time");
  });
});

describe("cleanName", () => {
  it("trims and empties", () => {
    expect(cleanName("   ")).toBeNull();
    expect(cleanName(null)).toBeNull();
  });
});
