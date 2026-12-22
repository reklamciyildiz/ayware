#!/usr/bin/env bun
/**
 * `bun run dev <app>`, as at Speys (Selim, 17 December 2026: "bun run dev admin, bun run dev matemo, bizdeki gibi"):
 *
 *   bun run dev admin      the backend (8010) and the panel (`frontend/`, 5250, scripts/panel.ts)
 *   bun run dev matemo     the backend and Matemo's app (`matemo/frontend`, 5150, matemo/scripts/dev.ts)
 *   bun run dev landing    Matemo's landing page (`matemo/landing`, speys.com.tr/matemo); no backend
 *   bun run dev backend    the backend alone
 *   bun run dev list       this list
 *   bun run dev            same as `admin`
 *
 * An app that needs the backend starts it only when nothing answers on 8010 yet: `bun run dev admin` and
 * `bun run dev matemo` in two terminals share the first one's backend (stopping that one stops the backend).
 * A port after the name goes to the app: `bun run dev matemo 5180`.
 *
 * Backend: makes sure the local Supabase is up and migrated, then runs Encore on BACKEND_PORT. When `backend/.env`
 * names a cloud Supabase (see `cloudDb()`), the backend uses that one; its pending migrations are only listed,
 * applying them stays a separate `bun run migrate`. The Encore app is not linked to Encore Cloud (`"id": ""` in
 * encore.app); secrets come from `.secrets.local.cue`.
 */
import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import net from "node:net";
import path from "node:path";
import { encore as encoreCli } from "./encore-cli";
import { BACKEND_DIR, cloudDb, ensureLocalDb, useCloudDb } from "./local-db";

/** Speys' backend is on 8000. */
export const BACKEND_PORT = 8010;

const ROOT = path.resolve(import.meta.dir, "..");

type App = { about: string; backend: boolean; script?: string[]; cwd?: string };
const APPS: Record<string, App> = {
  admin: { about: "Ayware panel, 5250 (+ backend)", backend: true, script: [path.join(import.meta.dir, "panel.ts")] },
  matemo: {
    about: "Matematik Macerası, 5150 (+ backend)",
    backend: true,
    script: [path.join(ROOT, "matemo/scripts/dev.ts")],
    cwd: path.join(ROOT, "matemo"),
  },
  landing: {
    about: "Matemo landing, 5150 → /matemo",
    backend: false,
    script: [path.join(ROOT, "matemo/scripts/dev.ts"), "--landing"],
    cwd: path.join(ROOT, "matemo"),
  },
  backend: { about: "Encore, 8010", backend: true },
};
/** Other names that mean the same app. */
const ALIASES: Record<string, string> = { panel: "admin", frontend: "admin", "matemo-landing": "landing" };

const [first, ...rest] = process.argv.slice(2);
const name = first ? (ALIASES[first] ?? first) : "admin";
if (name === "list" || !APPS[name]) {
  if (name !== "list") console.error(`No app named "${first}".\n`);
  for (const [key, app] of Object.entries(APPS)) console.log(`  bun run dev ${key.padEnd(9)} ${app.about}`);
  process.exit(name === "list" ? 0 : 1);
}
const app = APPS[name];

/** Something answers on the port (IPv4 or IPv6 loopback). */
function answers(port: number, host: string): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = net.connect({ port, host });
    const done = (busy: boolean) => {
      socket.destroy();
      resolve(busy);
    };
    socket.setTimeout(500, () => done(false));
    socket.once("connect", () => done(true));
    socket.once("error", () => done(false));
  });
}

function startBackend(): ChildProcess {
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
  return spawn(run.cmd, run.args, { env: run.env, cwd: BACKEND_DIR, stdio: "inherit" });
}

let encore: ChildProcess | undefined;
if (app.backend) {
  const up = (await answers(BACKEND_PORT, "127.0.0.1")) || (await answers(BACKEND_PORT, "::1"));
  if (up) console.log(`The backend is already running on ${BACKEND_PORT}; using that one.`);
  else encore = startBackend();
}

let child: ChildProcess | undefined;
if (app.script) {
  child = spawn("bun", [...app.script, ...rest], { cwd: app.cwd ?? ROOT, stdio: "inherit" });
  child.on("exit", (code) => {
    if (encore) {
      if (code) console.log(`${name} stopped; the backend keeps running.`);
    } else {
      process.exit(code ?? 0);
    }
  });
}

encore?.on("exit", (code) => {
  child?.kill("SIGTERM");
  process.exit(code ?? 0);
});
for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => {
    encore?.kill(signal);
    child?.kill(signal);
  });
}
