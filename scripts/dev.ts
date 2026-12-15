#!/usr/bin/env bun
/**
 * `bun run dev`: makes sure the local Supabase is up and migrated, then runs Encore on BACKEND_PORT and, next to it,
 * the panel (`frontend/`, 5250, scripts/panel.ts; Selim, 10 December 2026: one command for both, no `bun run panel`).
 * The panel not starting (its ports taken) leaves the backend running; the backend stopping stops the panel.
 * When `backend/.env` names a cloud Supabase (see `cloudDb()`), the backend uses that one; its pending migrations are
 * only listed, applying them stays a separate `bun run migrate`.
 * The Encore app is not linked to Encore Cloud (`"id": ""` in encore.app); secrets come from `.secrets.local.cue`.
 */
import { spawn, spawnSync } from "node:child_process";
import path from "node:path";
import { encore as encoreCli } from "./encore-cli";
import { BACKEND_DIR, cloudDb, ensureLocalDb, useCloudDb } from "./local-db";

/** Speys' backend is on 8000. */
export const BACKEND_PORT = 8010;

const cloud = cloudDb();
if (cloud) {
  useCloudDb(cloud);
  console.log(`Cloud Supabase: ${cloud.url}`);
} else {
  ensureLocalDb();
}

const migrated = spawnSync("bun", [path.join(import.meta.dir, "migrate.ts"), ...(cloud ? ["--dry-run"] : [])], {
  cwd: BACKEND_DIR,
  stdio: "inherit",
});
if (migrated.status !== 0) process.exit(migrated.status ?? 1);

// Through the v1 CLI with Speys' dashboard address, so Speys' backend keeps running next to this one (encore-cli.ts).
const run = encoreCli(["run", "--browser=never", "--port", String(BACKEND_PORT)]);
const encore = spawn(run.cmd, run.args, {
  env: run.env,
  cwd: BACKEND_DIR,
  stdio: "inherit",
});
const panel = spawn("bun", [path.join(import.meta.dir, "panel.ts")], { stdio: "inherit" });
panel.on("exit", (code) => {
  if (code) console.log("The panel stopped; the backend keeps running.");
});

encore.on("exit", (code) => {
  panel.kill("SIGTERM");
  process.exit(code ?? 0);
});
for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => {
    encore.kill(signal);
    panel.kill(signal);
  });
}
