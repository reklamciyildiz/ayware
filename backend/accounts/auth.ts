import { APIError, Gateway, type Header } from "encore.dev/api";
import { authHandler } from "encore.dev/auth";
import { secret } from "encore.dev/config";
import { verifyFirebaseToken, type AuthIdentity } from "../lib/firebase";
import { IdTokenError } from "../lib/id-token";
import { PG_UNIQUE_VIOLATION } from "../lib/supabase";
import { usersTable } from "./db";

/** Empty until the Firebase project exists; every signed-in request then answers `unavailable`. */
const firebaseProjectId = secret("FirebaseProjectId");

interface AuthParams {
  authorization?: Header<"Authorization">;
}

/** What every authenticated endpoint gets from `getAuthData()`. */
export interface AccountAuthData {
  /** `public.users.id`. */
  userID: string;
  kind: "personal" | "school";
  /** Runs Ayware: the panel and `/admin/...` (`public.users.role`). Up to `CACHE_MS` late after a change. */
  admin: boolean;
}

/**
 * The token is checked on every request (local crypto, the keys are cached); the account it maps to is kept this long
 * in memory, so a burst of requests (a game saving, the home screen loading) costs one database round trip.
 */
const CACHE_MS = 60_000;
const cache = new Map<string, { data: AccountAuthData; until: number }>();

/** Drops an account from the cache, e.g. when it is deleted. */
export function forgetCachedAccount(userID: string): void {
  for (const [authId, entry] of cache) {
    if (entry.data.userID === userID) cache.delete(authId);
  }
}

async function verify(token: string): Promise<AuthIdentity> {
  const projectId = firebaseProjectId();
  if (!projectId) throw APIError.unavailable("sign_in_not_configured");
  try {
    return await verifyFirebaseToken(token, projectId);
  } catch (err) {
    if (err instanceof IdTokenError) throw APIError.unauthenticated("invalid_token").withDetails({ reason: err.message });
    throw err;
  }
}

/** Finds the account of a verified identity, opening it on first use. */
async function findOrOpen(identity: AuthIdentity): Promise<AccountAuthData> {
  const find = () => usersTable().select("id, kind, role").eq("auth_id", identity.authId).maybeSingle();

  let { data, error } = await find();
  if (!data && !error) {
    const opened = await usersTable()
      .insert({ auth_id: identity.authId, email: identity.email, display_name: identity.name })
      .select("id, kind, role")
      .single();
    // Another request opened the same account a moment ago: use that one.
    ({ data, error } = opened.error?.code === PG_UNIQUE_VIOLATION ? await find() : opened);
  }
  if (error || !data) {
    console.error("[auth] account lookup failed:", error);
    throw APIError.unavailable("auth_unavailable");
  }
  return { userID: data.id, kind: data.kind, admin: data.role === "admin" };
}

export const auth = authHandler<AuthParams, AccountAuthData>(async ({ authorization }) => {
  const token = authorization?.startsWith("Bearer ") ? authorization.slice(7).trim() : "";
  if (!token) throw APIError.unauthenticated("not_signed_in");

  const identity = await verify(token);
  const cached = cache.get(identity.authId);
  if (cached && Date.now() < cached.until) return cached.data;

  const result = await findOrOpen(identity);
  if (cache.size > 10_000) cache.clear();
  cache.set(identity.authId, { data: result, until: Date.now() + CACHE_MS });
  return result;
});

export const gateway = new Gateway({ authHandler: auth });
