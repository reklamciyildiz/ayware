#!/usr/bin/env bun
/**
 *   bun run db:start   start the local Supabase, write the backend's local secrets, apply migrations
 *   bun run db:stop    stop it (data stays in Docker's volume)
 *   bun run db:reset   empty it and apply every migration again
 */
import { spawnSync } from "node:child_process";
import path from "node:path";
import { BACKEND_DIR, ensureLocalDb, resetLocalDb, stopLocalDb } from "./local-db";

function migrate(): void {
  const result = spawnSync("bun", [path.join(import.meta.dir, "migrate.ts"), "--apply"], {
    cwd: BACKEND_DIR,
    stdio: "inherit",
  });
  if (result.status !== 0) process.exit(result.status ?? 1);
}

const command = process.argv[2];

if (command === "start") {
  const status = ensureLocalDb();
  migrate();
  console.log(`\nSupabase API ${status.API_URL}\nStudio       ${status.STUDIO_URL ?? "-"}\nPostgres     ${status.DB_URL}`);
} else if (command === "stop") {
  stopLocalDb();
} else if (command === "reset") {
  ensureLocalDb();
  resetLocalDb();
  migrate();
} else {
  console.error("Usage: bun run db:start | db:stop | db:reset");
  process.exit(1);
}
