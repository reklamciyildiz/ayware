import { APIError } from "encore.dev/api";
import { secret } from "encore.dev/config";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createServiceClient } from "../lib/supabase";

const supabaseUrl = secret("SupabaseUrl");
const supabaseServiceKey = secret("SupabaseServiceKey");

let client: SupabaseClient | null = null;
const base = () => (client ??= createServiceClient(supabaseUrl(), supabaseServiceKey()));

/** The `purchases` schema; the client is created on first use. */
export const purchasesDb = () => base().schema("purchases");

/** The `schools` schema, read for what a school's licence opens for its pupils (`schools.ts`). */
export const schoolsDb = () => base().schema("schools");

/** `public.users`, read for the panel (who a customer is). */
export const usersTable = () => base().from("users");

export function failed(what: string, error: unknown): never {
  console.error(`[purchases] ${what} failed:`, error);
  throw APIError.internal(`${what}_failed`);
}

export const iso = (ms: number | null | undefined) => (ms === null || ms === undefined ? null : new Date(ms).toISOString());
export const ms = (value: string | null | undefined) => (value ? Date.parse(value) : null);
