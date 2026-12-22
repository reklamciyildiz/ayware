#!/usr/bin/env bun
/**
 * The web version at matematik.speys.site (`wrangler.jsonc`): the static export, then Cloudflare.
 *
 *   bun run deploy
 *
 * The export goes to `frontend/out` (`next.config.ts`, `MM_MOBILE=1`), not `.next`, so a running dev server keeps
 * running. These are the same pages the phone app carries.
 */
import path from "node:path";
import { existsSync, statSync } from "node:fs";

const ROOT = path.resolve(import.meta.dir, "..");
const FRONTEND = path.join(ROOT, "frontend");
const BIN = path.join(ROOT, "node_modules/.bin");

async function run(cmd: string[], cwd: string, env: Record<string, string> = {}) {
  console.log(`\n$ ${cmd.join(" ")}`);
  const proc = Bun.spawn({ cmd, cwd, env: { ...process.env, ...env }, stdout: "inherit", stderr: "inherit", stdin: "inherit" });
  const code = await proc.exited;
  if (code !== 0) {
    console.error(`\n✗ ${cmd.join(" ")} (${code})`);
    process.exit(code);
  }
}

await run([path.join(BIN, "next"), "build"], FRONTEND, { MM_MOBILE: "1" });
const index = path.join(FRONTEND, "out/index.html");
if (!existsSync(index) || statSync(index).size < 2000) {
  console.error(`✗ ${index} yok ya da boş: sayfalar out/'a yazılmadı, yayın durdu.`);
  process.exit(1);
}
await run(["bunx", "wrangler@4", "deploy"], ROOT);
console.log("\n✓ https://matematik.speys.site");
