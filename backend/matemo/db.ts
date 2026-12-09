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
