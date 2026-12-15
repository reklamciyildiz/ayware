import { secret } from "encore.dev/config";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createServiceClient } from "../lib/supabase";

const supabaseUrl = secret("SupabaseUrl");
const supabaseServiceKey = secret("SupabaseServiceKey");

let client: SupabaseClient | null = null;

/** The `matemo` schema; the client is created on first use. */
export function matemoDb() {
  return (client ??= createServiceClient(supabaseUrl(), supabaseServiceKey())).schema("matemo");
}

/** `public.users`: a school pupil's name is read from here. */
export function usersTable() {
  return (client ??= createServiceClient(supabaseUrl(), supabaseServiceKey())).from("users");
}

/** The `schools` schema: a pupil's school and class decide which assignments it sees (`assignments.ts`). */
export function schoolsDb() {
  return (client ??= createServiceClient(supabaseUrl(), supabaseServiceKey())).schema("schools");
}
