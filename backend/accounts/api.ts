import { api, APIError } from "encore.dev/api";
import { cleanName } from "../lib/firebase";
import { requireCaller } from "../lib/auth";
import { forgetCachedAccount } from "./auth";
import { usersTable } from "./db";

/**
 * The signed-in account. There is no sign-in endpoint: the app signs in with Firebase and sends its ID token as
 * `Authorization: Bearer <token>`; the first request opens the account (see `auth.ts`).
 */

const caller = requireCaller;

export interface Me {
  id: string;
  kind: "personal" | "school";
  displayName: string | null;
  email: string | null;
  createdAt: string;
  /** Runs Ayware (the panel). */
  admin: boolean;
}

async function loadMe(userID: string): Promise<Me> {
  const { data, error } = await usersTable()
    .select("id, kind, display_name, email, created_at, role")
    .eq("id", userID)
    .maybeSingle();
  if (error) {
    console.error("[accounts] loadMe failed:", error);
    throw APIError.internal("load_failed");
  }
  if (!data) throw APIError.notFound("account_not_found");
  return {
    id: data.id,
    kind: data.kind,
    displayName: data.display_name,
    email: data.email,
    createdAt: data.created_at,
    admin: data.role === "admin",
  };
}

export const getMe = api(
  { expose: true, auth: true, method: "GET", path: "/me" },
  async (): Promise<Me> => loadMe(caller().userID),
);

interface UpdateMeParams {
  displayName?: string;
}

export const updateMe = api(
  { expose: true, auth: true, method: "PATCH", path: "/me" },
  async ({ displayName }: UpdateMeParams): Promise<Me> => {
    const { userID } = caller();
    if (displayName !== undefined) {
      const { error } = await usersTable().update({ display_name: cleanName(displayName) }).eq("id", userID);
      if (error) {
        console.error("[accounts] updateMe failed:", error);
        throw APIError.internal("update_failed");
      }
    }
    return loadMe(userID);
  },
);

/**
 * Deletes the account and everything every app kept for it (their tables point here with `on delete cascade`).
 * The stores require this to be possible from inside the app. The Firebase user is deleted by the app itself
 * (`user.delete()`); a token still valid after this only opens a new, empty account.
 */
export const deleteMe = api(
  { expose: true, auth: true, method: "DELETE", path: "/me" },
  async (): Promise<void> => {
    const { userID } = caller();
    const { error } = await usersTable().delete().eq("id", userID);
    if (error) {
      console.error("[accounts] deleteMe failed:", error);
      throw APIError.internal("delete_failed");
    }
    forgetCachedAccount(userID);
  },
);
