import type { NextConfig } from "next";
import { readFileSync } from "node:fs";
import path from "node:path";
import pkg from "../package.json";

/**
 * - Local (`bun run dev`): the first free port of `scripts/dev.ts`.
 * - Phone (`MM_MOBILE=1`): static export into `out/` (Capacitor's `webDir`), not `.next`, so a running dev server keeps
 *   its files.
 */
const MOBILE = process.env.MM_MOBILE === "1";

/**
 * The phone build's version, from `android/app/build.gradle` (`versionName`, `versionCode`): the OTA updater compares it
 * with the server's bundles (`components/OtaUpdater.tsx`). `bun run ota` raises `versionCode` before it builds.
 */
function phoneVersion(): { name: string; build: string } {
  try {
    const gradle = readFileSync(path.join(__dirname, "..", "android/app/build.gradle"), "utf8");
    return {
      name: gradle.match(/versionName\s+"([^"]+)"/)?.[1] ?? "0",
      build: gradle.match(/versionCode\s+(\d+)/)?.[1] ?? "0",
    };
  } catch {
    return { name: "0", build: "0" };
  }
}
const PHONE = MOBILE ? phoneVersion() : { name: "", build: "" };

const config: NextConfig = {
  ...(MOBILE ? { distDir: "out", output: "export" as const } : {}),
  devIndicators: false,
  // The app's version, written by scripts/version.ts with the Android one: Profile → Uygulama hakkında.
  env: { NEXT_PUBLIC_APP_VERSION: pkg.version, NEXT_PUBLIC_MM_VERSION: PHONE.name, NEXT_PUBLIC_MM_BUILD: PHONE.build },
  ...({ agentRules: false } as object),
  images: { unoptimized: true },
  poweredByHeader: false,
  // `next dev` tells coding agents (AGENTS.md) when the installed Next has a security advisory and how to upgrade.
  experimental: { agentUpgrade: "security" },
};

export default config;
