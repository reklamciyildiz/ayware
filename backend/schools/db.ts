import { APIError } from "encore.dev/api";
import { secret } from "encore.dev/config";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createServiceClient } from "../lib/supabase";

const supabaseUrl = secret("SupabaseUrl");
const supabaseServiceKey = secret("SupabaseServiceKey");

let client: SupabaseClient | null = null;
const base = () => (client ??= createServiceClient(supabaseUrl(), supabaseServiceKey()));

/** The `schools` schema; the client is created on first use. */
export const schoolsDb = () => base().schema("schools");

/** The `matemo` schema: a pupil's progress, read for the school's panel (`progress.ts`). */
export const matemoDb = () => base().schema("matemo");

/** `public.users`: pupils' accounts are opened here, members are read from here. */
export const usersTable = () => base().from("users");

export function failed(what: string, error: unknown): never {
  console.error(`[schools] ${what} failed:`, error);
  throw APIError.internal(`${what}_failed`);
}
