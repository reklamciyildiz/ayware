import { appMeta } from "encore.dev";
import { api, APIError } from "encore.dev/api";
import { secret } from "encore.dev/config";
import { createCustomToken, parseServiceAccount } from "../lib/firebase-custom-token";
import { IdTokenError } from "../lib/id-token";
import {
  exchangeSpeysCode,
  isSpeysClient,
  SPEYS_API_CLOUD,
  SPEYS_API_LOCAL,
  speysAuthId,
  type SpeysIdentity,
} from "../lib/speys";
import { PG_UNIQUE_VIOLATION } from "../lib/supabase";
import { usersTable } from "./db";

/**
 * "Speys ile giriş" (Sign in with Speys, 10 December 2026). The only sign-in endpoint: Google and Apple go through the
 * Firebase SDK in the app, but Firebase doesn't know Speys. So the app brings us Speys' code, we ask Speys who it is
 * (`lib/speys.ts`), find or open the account, and hand back a Firebase custom token for the account's Firebase user.
 * From then on the app is signed in to Firebase like after Google, and every call works as before (`auth.ts`).
 *
 * Which account:
 * 1. the one already signed into with Speys (`speys_sub`);
 * 2. else a personal account with the same e-mail, when Speys says it is verified: the same person who came with Google
 *    gets their own account, now also reachable through Speys (the plan's "giriş yöntemleri");
 * 3. else a new one, its Firebase user `speys:<id>`.
 */

/** The service account of Ayware's Firebase project (JSON); empty until set, and the endpoint then answers unavailable. */
const firebaseServiceAccount = secret("FirebaseServiceAccount");

const SPEYS_API =
  appMeta().environment.cloud === "local" && process.env.SPEYS_API === "local" ? SPEYS_API_LOCAL : SPEYS_API_CLOUD;

interface SpeysSignInParams {
  /** Our app at Speys: `matemo`. */
  client: string;
  code: string;
  /** The PKCE verifier the app kept while the person was at Speys. */
  verifier: string;
  /** The return address the code was sent to; must be one of the client's. */
  redirectUri: string;
}

interface SpeysSignInResponse {
  /** Firebase custom token: `signInWithCustomToken`. */
  firebaseToken: string;
}

export const signInWithSpeys = api(
  { expose: true, auth: false, method: "POST", path: "/auth/speys" },
  async ({ client, code, verifier, redirectUri }: SpeysSignInParams): Promise<SpeysSignInResponse> => {
    const account = parseServiceAccount(firebaseServiceAccount());
    if (!account) throw APIError.unavailable("speys_sign_in_not_configured");
    if (!isSpeysClient(client)) throw APIError.invalidArgument("unknown_client");

    let identity: SpeysIdentity;
    try {
      identity = await exchangeSpeysCode({ apiBase: SPEYS_API, client, code, verifier, redirectUri });
    } catch (err) {
      if (err instanceof IdTokenError) {
        throw APIError.unauthenticated("speys_refused").withDetails({ reason: err.message });
      }
      console.error("[speys] exchange failed:", err);
      throw APIError.unavailable("speys_unreachable");
    }

    const authId = await accountFor(identity);
    return { firebaseToken: createCustomToken(account, authId) };
  },
);

/** The Firebase user (`auth_id`) of the account this Speys identity signs into. */
async function accountFor(identity: SpeysIdentity): Promise<string> {
  const bySubject = () => usersTable().select("auth_id").eq("speys_sub", identity.subject).maybeSingle();

  const found = await bySubject();
  if (found.error) return failed("lookup", found.error);
  if (found.data) return found.data.auth_id as string;

  if (identity.email) {
    const sameEmail = await usersTable()
      .select("id, auth_id")
      .eq("email", identity.email)
      .eq("kind", "personal")
      .is("speys_sub", null)
      .order("created_at", { ascending: true })
      .limit(1)
      .maybeSingle();
    if (sameEmail.error) return failed("email lookup", sameEmail.error);
    if (sameEmail.data) {
      const linked = await usersTable().update({ speys_sub: identity.subject }).eq("id", sameEmail.data.id);
      if (linked.error && linked.error.code !== PG_UNIQUE_VIOLATION) return failed("link", linked.error);
      if (!linked.error) return sameEmail.data.auth_id as string;
    }
  }

  const opened = await usersTable()
    .insert({
      auth_id: speysAuthId(identity.subject),
      speys_sub: identity.subject,
      email: identity.email,
      display_name: identity.name,
    })
    .select("auth_id")
    .single();
  if (!opened.error) return opened.data.auth_id as string;
  // Another request opened it a moment ago (two taps): use that one.
  if (opened.error.code === PG_UNIQUE_VIOLATION) {
    const again = await bySubject();
    if (again.data) return again.data.auth_id as string;
  }
  return failed("open", opened.error);
}

function failed(step: string, error: unknown): never {
  console.error(`[speys] account ${step} failed:`, error);
  throw APIError.unavailable("account_unavailable");
}
