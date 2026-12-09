import { IdTokenError, verifiedEmail, verifyIdToken } from "./id-token";

/**
 * Firebase Authentication: the app signs in with the Firebase SDK and sends its ID token; we check it against Google's
 * published keys and our project id. Kept free of Encore so it can be tested on its own.
 */

export const FIREBASE_JWKS_URL =
  "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com";

export interface AuthIdentity {
  /** The provider's user id (Firebase `uid`); stored as `users.auth_id`. */
  authId: string;
  email: string | null;
  name: string | null;
}

export async function verifyFirebaseToken(token: string, projectId: string, now?: number): Promise<AuthIdentity> {
  if (!projectId) throw new IdTokenError("No Firebase project configured");
  const claims = await verifyIdToken(token, {
    jwksUrl: FIREBASE_JWKS_URL,
    issuers: [`https://securetoken.google.com/${projectId}`],
    audiences: [projectId],
    now,
  });

  const at = now ?? Math.floor(Date.now() / 1000);
  if (typeof claims.auth_time !== "number" || claims.auth_time - 60 > at) throw new IdTokenError("Bad auth_time");
  if (claims.sub.length > 128) throw new IdTokenError("Subject too long");

  return {
    authId: claims.sub,
    email: verifiedEmail(claims),
    name: cleanName(typeof claims.name === "string" ? claims.name : null),
  };
}

export function cleanName(name: string | null | undefined): string | null {
  const trimmed = name?.trim().replace(/\s+/g, " ").slice(0, 80);
  return trimmed ? trimmed : null;
}
