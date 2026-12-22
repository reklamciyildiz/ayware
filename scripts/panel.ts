#!/usr/bin/env bun
/**
 * Ayware's panel (`frontend/`) on its own port, 5250, or a spare when that is taken. `bun run dev admin` starts it with the
 * backend (scripts/dev.ts); `bun scripts/panel.ts` alone starts only the panel. Only ports in the
 * backend's CORS list (`backend/encore.app`) and at Speys (`SIGN_IN_CLIENTS` → `ayware-panel`) work: anywhere else the
 * API and "Speys ile giriş" refuse it. Who has which port: speys-local/data/product/portlar/portlar.json.
 *
 *   bun scripts/panel.ts          5250, or the first free spare
 *   bun scripts/panel.ts 5180     that port only
 */
import { spawn } from "node:child_process";
import net from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HOME = 5250;
const SPARE = [5180, 5190];
/** Speys, Business, Speys' backend and Ayware's: never started on here, even when asked. */
const RESERVED = new Set([5000, 5010, 8000, 8010]);
const APP_DIR = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), "frontend");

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

/** Free when nobody answers on it; a test `listen` succeeds under Bun even on a taken port. */
async function isFree(port: number): Promise<boolean> {
  const [v4, v6] = await Promise.all([answers(port, "127.0.0.1"), answers(port, "::1")]);
  return !v4 && !v6;
}

const asked = Number(process.argv.slice(2).find((a) => !a.startsWith("--")));
if (RESERVED.has(asked)) {
  console.error(`Port ${asked} belongs to Speys, Business or a backend.`);
  process.exit(1);
}
const candidates = asked ? [asked] : [HOME, ...SPARE];
let port: number | undefined;
for (const p of candidates) {
  if (await isFree(p)) {
    port = p;
    break;
  }
  console.log(`Port ${p} is in use.`);
}
if (!port) {
  console.error(`No free port among ${candidates.join(", ")}. Stop one of the dev servers on them.`);
  process.exit(1);
}

console.log(`Ayware panel: http://localhost:${port}`);
if (port !== HOME && !asked) console.log(`Port ${HOME} (the panel's own) is taken: on ${port} the sign-in is not the one on ${HOME}, sign in again there.`);
// The package's own `next`, not `npx`: inside the Ayware workspace npx runs from the workspace root and Next then
// finds no `app/` (17 December 2026).
const child = spawn(path.join(APP_DIR, "node_modules/.bin/next"), ["dev", "-p", String(port)], { cwd: APP_DIR, stdio: "inherit" });
child.on("exit", (code) => process.exit(code ?? 0));
for (const signal of ["SIGINT", "SIGTERM"] as const) process.on(signal, () => child.kill(signal));
