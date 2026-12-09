/**
 * The local Supabase (Docker, `backend/supabase/config.toml`), tied to no account.
 *
 * `ensureLocalDb()` starts it when it isn't running, then writes what the backend needs to reach it:
 *   backend/.secrets.local.cue  Encore's local secrets: SupabaseUrl, SupabaseServiceKey, FirebaseProjectId
 *   backend/.env                DATABASE_URL, for `bun run migrate`
 * Values already set by hand in the secrets file (the Firebase project id) are kept.
 */
import { spawnSync } from "node:child_process";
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
    if (match) values[match[1]] = match[2];
  }
  return values;
}

function writeConnection(status: Record<string, string>): void {
  const kept = readCue(SECRETS_FILE);
  const serviceKey = status.SECRET_KEY || status.SERVICE_ROLE_KEY;
  if (!serviceKey) throw new Error("supabase status gave no service key");

  const secrets: Record<string, string> = {
    SupabaseUrl: status.API_URL,
    SupabaseServiceKey: serviceKey,
    FirebaseProjectId: kept.FirebaseProjectId ?? "",
  };
  const cue =
    "// Encore's local secrets, written by scripts/local-db.ts. Not in git.\n" +
    "// FirebaseProjectId: the Firebase project the apps sign in with; empty until it exists (sign-in then answers unavailable).\n" +
    Object.entries(secrets)
      .map(([key, value]) => `${key}: ${JSON.stringify(value)}`)
      .join("\n") +
    "\n";
  writeFileSync(SECRETS_FILE, cue);
  writeFileSync(ENV_FILE, `# Written by scripts/local-db.ts. Not in git.\nDATABASE_URL=${status.DB_URL}\n`);
}

export function ensureLocalDb(): Record<string, string> {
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
