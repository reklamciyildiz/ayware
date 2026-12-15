import { generateKeyPairSync, verify } from "node:crypto";
import { describe, expect, it } from "vitest";
import { createCustomToken, parseServiceAccount } from "./firebase-custom-token";

const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const account = {
  client_email: "firebase-adminsdk@ayware.iam.gserviceaccount.com",
  private_key: privateKey.export({ format: "pem", type: "pkcs8" }).toString(),
  project_id: "ayware",
};

describe("createCustomToken", () => {
  it("signs what Firebase asks for", () => {
    const token = createCustomToken(account, "speys:abc", 1_800_000_000);
    const [head, body, signature] = token.split(".");
    expect(JSON.parse(Buffer.from(head, "base64url").toString())).toEqual({ alg: "RS256", typ: "JWT" });
    expect(JSON.parse(Buffer.from(body, "base64url").toString())).toEqual({
      iss: account.client_email,
      sub: account.client_email,
      aud: "https://identitytoolkit.googleapis.com/google.identity.identitytoolkit.v1.IdentityToolkit",
      iat: 1_800_000_000,
      exp: 1_800_003_600,
      uid: "speys:abc",
    });
    expect(verify("RSA-SHA256", Buffer.from(`${head}.${body}`), publicKey, Buffer.from(signature, "base64url"))).toBe(true);
  });

  it("refuses a uid Firebase would refuse", () => {
    expect(() => createCustomToken(account, "")).toThrow();
    expect(() => createCustomToken(account, "x".repeat(129))).toThrow();
  });
});

describe("parseServiceAccount", () => {
  it("reads the key file Firebase gives, and nothing else", () => {
    expect(parseServiceAccount(JSON.stringify(account))?.client_email).toBe(account.client_email);
    expect(parseServiceAccount("")).toBeNull();
    expect(parseServiceAccount('{"project_id":"ayware"}')).toBeNull();
  });
});
