/**
 * The local Supabase (Docker, `backend/supabase/config.toml`), tied to no account.
 *
 * `ensureLocalDb()` starts it when it isn't running, then writes what the backend needs to reach it:
 *   backend/.secrets.local.cue  Encore's local secrets: SupabaseUrl, SupabaseServiceKey, FirebaseProjectId,
 *                              FirebaseServiceAccount, and the purchases service's (PurchasesAdminKey,
 *                              PlayServiceAccount, PlayNotificationToken)
 *   backend/.env                DATABASE_URL, for `bun run migrate`
 * Values already set by hand in the secrets file (the Firebase project id and service account) are kept.
 * When `backend/.env` names a cloud Supabase (`cloudDb()`), `bun run dev` uses that one instead.
 */
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const BACKEND_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../backend");
const SECRETS_FILE = path.join(BACKEND_DIR, ".secrets.local.cue");
const ENV_FILE = path.join(BACKEND_DIR, ".env");

function supabase(args: string[], quiet = false) {
  return spawnSync("bunx", ["supabase", ...args], {
    cwd: BACKEND_DIR,
    encoding: "utf8",
    stdio: quiet ? ["ignore", "pipe", "pipe"] : "inherit",
  });
}

/** `supabase status -o env` as a map, or null when it isn't running. */
export function localDbStatus(): Record<string, string> | null {
  const result = supabase(["status", "-o", "env"], true);
  if (result.status !== 0) return null;
  const values: Record<string, string> = {};
  for (const line of result.stdout.split("\n")) {
    const match = /^([A-Z_]+)="?(.*?)"?$/.exec(line.trim());
    if (match) values[match[1]] = match[2];
  }
  return values.API_URL ? values : null;
}

function readCue(file: string): Record<string, string> {
  if (!existsSync(file)) return {};
  const values: Record<string, string> = {};
  for (const line of readFileSync(file, "utf8").split("\n")) {
    const match = /^\s*([A-Za-z0-9_]+)\s*:\s*"(.*)"\s*$/.exec(line);
    if (!match) continue;
    // Written with JSON.stringify: read back the same way, or a value with quotes (a service account) gets escaped twice.
    try {
      values[match[1]] = JSON.parse(`"${match[2]}"`) as string;
    } catch {
      values[match[1]] = match[2];
    }
  }
  return values;
}

function readEnv(file: string): Record<string, string> {
  if (!existsSync(file)) return {};
  const values: Record<string, string> = {};
  for (const line of readFileSync(file, "utf8").split("\n")) {
    const match = /^\s*([A-Za-z0-9_]+)\s*=\s*"?(.*?)"?\s*$/.exec(line);
    if (match) values[match[1]] = match[2];
  }
  return values;
}

export interface CloudDb {
  url: string;
  serviceKey: string;
}

/**
 * The cloud Supabase, when `backend/.env` names one (written by hand, never by these scripts):
 *   SupabaseUrl=https://<ref>.supabase.co
 *   SupabaseServiceKey=sb_secret_…
 *   DATABASE_URL=postgresql://…pooler.supabase.com:5432/postgres   (for `bun run migrate`)
 * The backend then runs against it and the local Docker database is left alone. Delete the three lines to go back.
 */
export function cloudDb(): CloudDb | null {
  const env = readEnv(ENV_FILE);
  if (!env.SupabaseUrl) return null;
  let url: URL;
  try {
    url = new URL(env.SupabaseUrl);
  } catch {
    console.error(`backend/.env: SupabaseUrl is not an address: ${env.SupabaseUrl}`);
    process.exit(1);
  }
  if (url.hostname === "localhost" || url.hostname === "127.0.0.1") return null;
  const missing = ["SupabaseServiceKey", "DATABASE_URL"].filter((key) => !env[key]);
  if (missing.length) {
    console.error(`backend/.env names a cloud Supabase but has no ${missing.join(", ")}.`);
    process.exit(1);
  }
  // supabase-js wants the project address; the dashboard also shows it with /rest/v1/ on the end.
  return { url: url.origin, serviceKey: env.SupabaseServiceKey };
}

/** Encore's local secrets; the values set by hand (Firebase, Play) are kept, the panel's key is made once. */
function writeSecrets(url: string, serviceKey: string, source: string): void {
  const kept = readCue(SECRETS_FILE);
  const secrets: Record<string, string> = {
    SupabaseUrl: url,
    SupabaseServiceKey: serviceKey,
    FirebaseProjectId: kept.FirebaseProjectId ?? "",
    FirebaseServiceAccount: kept.FirebaseServiceAccount ?? "",
    PurchasesAdminKey: kept.PurchasesAdminKey || randomBytes(24).toString("base64url"),
    PlayServiceAccount: kept.PlayServiceAccount ?? "",
    PlayNotificationToken: kept.PlayNotificationToken || randomBytes(18).toString("base64url"),
  };
  writeFileSync(
    SECRETS_FILE,
    `// Encore's local secrets, written by scripts/local-db.ts (${source}). Not in git.\n` +
      "// FirebaseProjectId: the Firebase project the apps sign in with; empty until it exists (sign-in then answers unavailable).\n" +
      "// FirebaseServiceAccount: that project's service account key (JSON, one line); \"Speys ile giriş\" signs Firebase custom tokens with it.\n" +
      "// PurchasesAdminKey: what Speys' panel sends to /admin/purchases (X-Admin-Key); made here once, copied into Speys' connection.\n" +
      "// PlayServiceAccount: the Google Play service account key (JSON, one line) that checks purchases; empty: Play purchases answer store_not_configured.\n" +
      "// PlayNotificationToken: the secret in Play's Pub/Sub push address (/purchases/<app>/play/<token>).\n" +
      Object.entries(secrets)
        .map(([key, value]) => `${key}: ${JSON.stringify(value)}`)
        .join("\n") +
      "\n",
  );
}

/** Points the backend at the cloud Supabase named in `backend/.env`. */
export function useCloudDb(cloud: CloudDb): void {
  writeSecrets(cloud.url, cloud.serviceKey, "cloud Supabase from backend/.env");
}

function writeConnection(status: Record<string, string>): void {
  const serviceKey = status.SECRET_KEY || status.SERVICE_ROLE_KEY;
  if (!serviceKey) throw new Error("supabase status gave no service key");
  writeSecrets(status.API_URL, serviceKey, "local Supabase");
  writeFileSync(ENV_FILE, `# Written by scripts/local-db.ts. Not in git.\nDATABASE_URL=${status.DB_URL}\n`);
}

export function ensureLocalDb(): Record<string, string> {
  if (cloudDb()) {
    // Writing the local addresses would overwrite the cloud ones in backend/.env, and the migration that follows
    // would go to the cloud database by mistake. Local commands wait until those lines are gone.
    console.error("backend/.env points at the cloud Supabase; the local database commands are off.");
    console.error("Delete SupabaseUrl, SupabaseServiceKey and DATABASE_URL there to use the local one again.");
    process.exit(1);
  }
  let status = localDbStatus();
  if (!status) {
    console.log("Starting the local Supabase (Docker)…");
    const started = supabase(["start"]);
    if (started.status !== 0) {
      console.error("Could not start Supabase. Is Docker running?");
      process.exit(1);
    }
    status = localDbStatus();
    if (!status) {
      console.error("Supabase started but gave no status.");
      process.exit(1);
    }
  }
  writeConnection(status);
  return status;
}

export function stopLocalDb(): void {
  supabase(["stop"]);
}

/** Drops every table and starts empty; migrations run again afterwards. */
export function resetLocalDb(): void {
  const result = supabase(["db", "reset", "--local", "--no-seed"]);
  if (result.status !== 0) process.exit(result.status ?? 1);
}
