#!/usr/bin/env bun
/**
 * Matemo's landing page (`landing/`), shown at speys.com.tr/matemo: the static export, laid out under `/matemo`, then
 * Cloudflare (`landing/wrangler.jsonc`, matemo.speys.site). Speys' `next.config.ts` rewrites speys.com.tr/matemo there.
 *
 *   bun run landing:deploy
 *
 * The export goes to `landing/out` (`MATEMO_EXPORT=1`), not `.next`, so a running `bun run landing` keeps running.
 * Every address the export writes starts with `/matemo` (`basePath`), its files don't: they are copied into
 * `landing/dist/matemo/`, and the home page also to `dist/matemo.html` so `/matemo` opens without a trailing slash.
 */
import path from "node:path";
import { cpSync, existsSync, mkdirSync, rmSync, statSync } from "node:fs";

const ROOT = path.resolve(import.meta.dir, "..");
const LANDING = path.join(ROOT, "landing");
const OUT = path.join(LANDING, "out");
const DIST = path.join(LANDING, "dist");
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

await run([path.join(BIN, "next"), "build"], LANDING, { MATEMO_EXPORT: "1" });
for (const page of ["index.html", "privacy.html"]) {
  const file = path.join(OUT, page);
  if (!existsSync(file) || statSync(file).size < 2000) {
    console.error(`✗ ${file} yok ya da boş: sayfalar out/'a yazılmadı, yayın durdu.`);
    process.exit(1);
  }
}

rmSync(DIST, { recursive: true, force: true });
mkdirSync(DIST, { recursive: true });
cpSync(OUT, path.join(DIST, "matemo"), { recursive: true });
cpSync(path.join(OUT, "index.html"), path.join(DIST, "matemo.html"));
// The site's own address has nothing at its root: send it to the public one.
await Bun.write(path.join(DIST, "_redirects"), "/ https://speys.com.tr/matemo 301\n");

await run(["bunx", "wrangler@4", "deploy", "-c", "landing/wrangler.jsonc"], ROOT);
console.log("\n✓ https://matemo.speys.site/matemo → https://speys.com.tr/matemo");
