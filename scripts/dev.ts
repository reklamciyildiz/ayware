#!/usr/bin/env bun
/**
 * `bun run dev`: makes sure the local Supabase is up and migrated, then runs Encore on BACKEND_PORT.
 * The Encore app is not linked to Encore Cloud (`"id": ""` in encore.app); secrets come from `.secrets.local.cue`.
 */
import { spawnSync } from "node:child_process";
import path from "node:path";
import { BACKEND_DIR, ensureLocalDb } from "./local-db";

/** Speys' backend is on 8000. */
export const BACKEND_PORT = 8010;

ensureLocalDb();

const migrated = spawnSync("bun", [path.join(import.meta.dir, "migrate.ts"), "--apply"], {
  cwd: BACKEND_DIR,
  stdio: "inherit",
});
if (migrated.status !== 0) process.exit(migrated.status ?? 1);

const encore = spawnSync("encore", ["run", "--browser=never", "--port", String(BACKEND_PORT)], {
  cwd: BACKEND_DIR,
  stdio: "inherit",
});
process.exit(encore.status ?? 0);
