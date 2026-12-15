import { cleanName } from "./firebase";
import { IdTokenError } from "./id-token";

/**
 * "Speys ile giriş" (Sign in with Speys): Speys only vouches for who the person is; the account is Ayware's
 * (plan: `apps/matematik-macerasi/docs/selim/ayware-hesap-plani.md`). The app sends the person to Speys' consent
 * screen with PKCE, Speys returns a code to the app's return page, the app hands code and verifier to us, and we
 * exchange them at Speys (`speys/backend/assistant/oauth.ts` → `SIGN_IN_CLIENTS`, `/oauth/userinfo`).
 *
 * The identity is trusted because we ask Speys ourselves, at a fixed address over TLS (never one the app names).
 * Kept free of Encore so it can be tested on its own.
 */

/**
 * Speys' backend: staging, also when Ayware runs locally (14 December 2026: sign-in opens staging, not Speys' dev server).
 * `SPEYS_API=local` in the environment asks Speys' own `bun run dev` (port 8000) instead; the apps' `NEXT_PUBLIC_SPEYS_API`
 * must then say the same.
 */
export const SPEYS_API_CLOUD = "https://staging-mini-apps-center-8u7i.encr.app";
export const SPEYS_API_LOCAL = "http://localhost:8000";

/** Our client at Speys, and where Speys may send the code back (the same list Speys keeps for it). */
export const SPEYS_CLIENTS = {
  matemo: [
    "https://matematik.speys.site/auth/speys",
    "http://localhost:5150/auth/speys",
    "http://localhost:5180/auth/speys",
    "http://localhost:5190/auth/speys",
  ],
  // Ayware's panel (`apps/ayware/frontend`). Speys gives it the same person id as Matemo (`subjectGroup` at Speys), so
  // an account opened through Speys in Matemo is the same one here.
  "ayware-panel": ["http://localhost:5250/auth/speys", "http://localhost:5180/auth/speys", "http://localhost:5190/auth/speys"],
} as const satisfies Record<string, readonly string[]>;

export type SpeysClient = keyof typeof SPEYS_CLIENTS;

export const isSpeysClient = (value: string): value is SpeysClient =>
  Object.prototype.hasOwnProperty.call(SPEYS_CLIENTS, value);

export interface SpeysIdentity {
  /** The person's id at Speys, for this app only (Speys gives each app its own). */
  subject: string;
  /** Only when Speys says it is verified. */
  email: string | null;
  name: string | null;
}

export interface SpeysExchange {
  apiBase: string;
  client: SpeysClient;
  code: string;
  verifier: string;
  redirectUri: string;
  fetchImpl?: typeof fetch;
}

export async function exchangeSpeysCode({
  apiBase,
  client,
  code,
  verifier,
  redirectUri,
  fetchImpl = fetch,
}: SpeysExchange): Promise<SpeysIdentity> {
  if (!(SPEYS_CLIENTS[client] as readonly string[]).includes(redirectUri)) {
    throw new IdTokenError("Unknown return address");
  }
  if (!code || !verifier) throw new IdTokenError("Missing code or verifier");

  const tokenRes = await fetchImpl(`${apiBase}/oauth/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code,
      code_verifier: verifier,
      client_id: client,
      redirect_uri: redirectUri,
    }).toString(),
  });
  if (!tokenRes.ok) throw new IdTokenError(`Speys refused the code (${tokenRes.status})`);
  const token = (await tokenRes.json()) as { access_token?: unknown; scope?: unknown };
  if (typeof token.access_token !== "string" || token.scope !== "identity") {
    throw new IdTokenError("Speys sent no identity token");
  }

  const infoRes = await fetchImpl(`${apiBase}/oauth/userinfo`, {
    headers: { Authorization: `Bearer ${token.access_token}` },
  });
  if (!infoRes.ok) throw new IdTokenError(`Speys did not say who it is (${infoRes.status})`);
  const info = (await infoRes.json()) as { sub?: unknown; email?: unknown; email_verified?: unknown; name?: unknown };
  if (typeof info.sub !== "string" || !info.sub || info.sub.length > 100) throw new IdTokenError("No subject");

  const email =
    info.email_verified === true && typeof info.email === "string" && info.email.includes("@")
      ? info.email.trim().toLowerCase()
      : null;
  return { subject: info.sub, email, name: cleanName(typeof info.name === "string" ? info.name : null) };
}

/** The Firebase user a Speys sign-in opens when no account is linked yet. */
export const speysAuthId = (subject: string) => `speys:${subject}`;
