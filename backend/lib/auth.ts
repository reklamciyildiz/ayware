import { APIError } from "encore.dev/api";
import { getAuthData } from "~encore/auth";

/** The signed-in caller of an `auth: true` endpoint. */
export function requireCaller() {
  const auth = getAuthData();
  if (!auth) throw APIError.unauthenticated("not_signed_in");
  return auth;
}
