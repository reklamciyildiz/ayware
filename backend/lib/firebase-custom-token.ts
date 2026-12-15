import { createPrivateKey, sign } from "node:crypto";

/**
 * A Firebase custom token: how a sign-in Firebase doesn't know (Speys) becomes a Firebase session. The app passes it to
 * `signInWithCustomToken`; from then on it sends Firebase ID tokens like after Google or Apple. Signed with the
 * project's service account key (RS256), no dependency.
 * https://firebase.google.com/docs/auth/admin/create-custom-tokens#create_custom_tokens_using_a_third-party_jwt_library
 */

const AUDIENCE = "https://identitytoolkit.googleapis.com/google.identity.identitytoolkit.v1.IdentityToolkit";
/** Firebase accepts at most an hour; the app uses it at once. */
const TTL_SECONDS = 60 * 60;

export interface ServiceAccount {
  client_email: string;
  private_key: string;
  project_id?: string;
}

export function parseServiceAccount(json: string): ServiceAccount | null {
  try {
    const parsed = JSON.parse(json) as Partial<ServiceAccount>;
    if (typeof parsed.client_email !== "string" || typeof parsed.private_key !== "string") return null;
    return { client_email: parsed.client_email, private_key: parsed.private_key, project_id: parsed.project_id };
  } catch {
    return null;
  }
}

export function createCustomToken(account: ServiceAccount, uid: string, now = Math.floor(Date.now() / 1000)): string {
  if (!uid || uid.length > 128) throw new Error("Firebase uid must be 1-128 characters");
  const part = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const head = part({ alg: "RS256", typ: "JWT" });
  const body = part({
    iss: account.client_email,
    sub: account.client_email,
    aud: AUDIENCE,
    iat: now,
    exp: now + TTL_SECONDS,
    uid,
  });
  const signature = sign("RSA-SHA256", Buffer.from(`${head}.${body}`), createPrivateKey(account.private_key));
  return `${head}.${body}.${signature.toString("base64url")}`;
}
