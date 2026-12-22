#!/usr/bin/env bun
/**
 * `bun run dev`: Next's dev server on its own port, 5150 (10 December 2026), or a spare when that is taken (user, 4 December 2026: "5030 is
 * taken, it shouldn't fail; take a free port"). Only ports in the backend's CORS list (`speys/backend/encore.app`) work: anywhere
 * else every API call is refused. 5000 (Speys), 5010 (Business) and 8000 (the backend) are never taken here.
 *
 *   bun run dev            HOME, or the first free spare
 *   bun run dev -- 5020    that port only
 *   bun run landing        the same for Matemo's landing page (`landing/`, speys.com.tr/matemo)
 */
import { spawn } from "node:child_process";
import net from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";

/**
 * This app's own port (user, 10 December 2026: every app on a port of its own, so two can run side by side and each keeps
 * its address; the sign-in is kept per address, so an app that lands on another port opens signed out). Who has which:
 * speys-local/data/product/portlar/portlar.json. Taken, one of the shared spares, with a warning.
 */
const HOME = 5150;
const SPARE = [5180, 5190];
const PORTS = [HOME, ...SPARE];
/** Speys, Business and the backend: never started on here, even when asked. */
const RESERVED = new Set([5000, 5010, 8000]);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
/** `--landing`: the landing page instead of the app. */
const LANDING = process.argv.includes("--landing");
const APP_DIR = path.join(ROOT, LANDING ? "landing" : "frontend");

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

/**
 * Free when nobody answers on it. Not by trying to listen: under Bun a test `listen` succeeded on a port Speys' dev
 * server was using (4 December 2026) and a second Next server started on 5000.
 */
async function isFree(port: number): Promise<boolean> {
  const [v4, v6] = await Promise.all([answers(port, "127.0.0.1"), answers(port, "::1")]);
  return !v4 && !v6;
}

const asked = Number(process.argv.slice(2).find((a) => !a.startsWith("--")));
if (RESERVED.has(asked)) {
  console.error(`Port ${asked} belongs to Speys, Business or the backend.`);
  process.exit(1);
}
const candidates = asked ? [asked] : PORTS;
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

console.log(LANDING ? `Matemo landing: http://localhost:${port}/matemo` : `Matematik Macerası: http://localhost:${port}`);
if (port !== HOME && !asked) {
  console.log(`Port ${HOME} (this app's own) is taken: on ${port} the sign-in is not the one on ${HOME}, sign in again there.`);
}
// The package's own `next`, not `npx`: inside the Ayware workspace npx runs from the workspace root and Next then
// finds no `app/` (17 December 2026).
const child = spawn(path.join(ROOT, "node_modules/.bin/next"), ["dev", "-p", String(port)], { cwd: APP_DIR, stdio: "inherit" });
child.on("exit", (code) => process.exit(code ?? 0));
for (const signal of ["SIGINT", "SIGTERM"] as const) process.on(signal, () => child.kill(signal));
