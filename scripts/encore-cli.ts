import { existsSync, readdirSync } from "node:fs";
import os from "node:os";
import path from "node:path";

/**
 * Encore's CLI the way Speys calls it (`speys/speys/docs/scripts/lib/encore-cli.ts`), so Speys' backend (8000) and
 * Ayware's (8010) run side by side (Selim, 14 December 2026: "aynı anda çalıştıramıyorum").
 *
 * Both apps share one Encore daemon. Encore v2's `encore` hands a v1 app to its v1 CLI with the dev dashboard on
 * 127.0.0.1:9401; Speys calls the v1 CLI directly with the dashboard on 9410. When the two disagree, each start
 * restarts the daemon with its own dashboard address and the other app's `encore run` dies with it. So every Encore
 * call here goes through the v1 CLI with Speys' address. Keep the address the same as Speys'.
 */
export const ENCORE_DEVDASH_ADDR = "127.0.0.1:9410";

function encoreV1Binary(): string | null {
  const base =
    process.platform === "darwin"
      ? path.join(os.homedir(), "Library", "Application Support", "encore", "components", "encore-v1")
      : process.platform === "win32"
        ? path.join(process.env.APPDATA ?? "", "encore", "components", "encore-v1")
        : path.join(process.env.XDG_DATA_HOME ?? path.join(os.homedir(), ".local", "share"), "encore", "components", "encore-v1");
  if (!existsSync(base)) return null;
  const versions = readdirSync(base)
    .filter((v) => /^\d+\.\d+\.\d+$/.test(v))
    .sort((a, b) => b.localeCompare(a, undefined, { numeric: true }));
  for (const v of versions) {
    for (const platform of readdirSync(path.join(base, v))) {
      const bin = path.join(base, v, platform, "bin", process.platform === "win32" ? "encore.exe" : "encore");
      if (existsSync(bin)) return bin;
    }
  }
  return null;
}

/** Command and environment for an Encore CLI call. */
export function encore(args: string[]): { cmd: string; args: string[]; env: NodeJS.ProcessEnv } {
  const v1 = encoreV1Binary();
  if (!v1) return { cmd: "encore", args, env: process.env };
  return {
    cmd: v1,
    args,
    env: { ...process.env, ENCORE_DEVDASH_LISTEN_ADDR: process.env.ENCORE_DEVDASH_LISTEN_ADDR ?? ENCORE_DEVDASH_ADDR },
  };
}
