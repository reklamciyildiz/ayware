import type { NextConfig } from "next";
import path from "node:path";
import { BASE } from "./lib/site";

/**
 * Matemo's landing page and privacy policy, shown at speys.com.tr/matemo (8 December 2026). Khipu's kind: its own site,
 * every address under `/matemo` (`basePath`), and Speys' `next.config.ts` rewrites `/matemo` to it. It does not go into
 * the phone app.
 *
 * - Local: `bun run landing` (the first free port of `scripts/dev.ts`).
 * - Publish: `bun run landing:deploy` (`MATEMO_EXPORT=1`: static export into `out/`, not `.next`, so a running dev server
 *   keeps its files; then Cloudflare, `landing/wrangler.jsonc`).
 */
const EXPORT = process.env.MATEMO_EXPORT === "1";

const config: NextConfig = {
  basePath: BASE,
  ...(EXPORT ? { distDir: "out", output: "export" as const } : {}),
  devIndicators: false,
  ...({ agentRules: false } as object),
  images: { unoptimized: true },
  poweredByHeader: false,
  // The privacy policy's text is the app's own (`frontend/locales/privacy.ts`), imported from one folder up. The root is
  // Ayware's workspace (17 December 2026): `matemo/node_modules/next` is a link into its store, outside `matemo/`.
  turbopack: { root: path.resolve(__dirname, "../..") },
  // `next dev` tells coding agents (AGENTS.md) when the installed Next has a security advisory and how to upgrade.
  experimental: { agentUpgrade: "security" },
};

export default config;
