import { secret } from "encore.dev/config";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createServiceClient } from "../lib/supabase";

const supabaseUrl = secret("SupabaseUrl");
const supabaseServiceKey = secret("SupabaseServiceKey");

let client: SupabaseClient | null = null;

/** Created on first use, so starting the service stays light. */
function db(): SupabaseClient {
  return (client ??= createServiceClient(supabaseUrl(), supabaseServiceKey()));
}

/** The account list, `public.users` (in `public` so it shows first in the Supabase dashboard). */
export function usersTable() {
  return db().schema("public").from("users");
}
