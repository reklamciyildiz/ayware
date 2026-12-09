import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * The backend talks to Supabase with the service key; tables have row level security on and no policies, so nothing
 * but the backend can read them. Services pass their own secrets in, keeping this module free of infra.
 */
export function createServiceClient(url: string, serviceKey: string): SupabaseClient {
  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/** Postgres error codes the services react to. */
export const PG_UNIQUE_VIOLATION = "23505";
