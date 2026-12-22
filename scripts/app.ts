#!/usr/bin/env bun
/**
 * `bun run <command> <app>`, like `bun run dev <app>` (Selim, 22 December 2026: `bun run ios matemo` should work here):
 *
 *   bun run ios matemo        Matemo on an iPhone / the simulator (matemo: `bun run ios`)
 *   bun run apk matemo        Android APK (matemo: `bun run apk`)
 *   bun run mobile matemo     development on a phone (matemo: `bun run mobile`)
 *   bun run ota matemo        OTA update (matemo: `bun run ota`)
 *   bun run deploy matemo     Matemo's web app (matemo: `bun run deploy`)
 *   bun run deploy landing    Matemo's landing page (matemo: `bun run landing:deploy`)
 *
 * Without a name the command runs for the only app that has it (for now all of them are Matemo's). Everything after the
 * name goes to the app's script unchanged.
 */
import { spawnSync } from "node:child_process";
import path from "node:path";

const ROOT = path.resolve(import.meta.dir, "..");

/** command → app → [folder, script in that folder]. */
const COMMANDS: Record<string, Record<string, [string, string]>> = {
  ios: { matemo: ["matemo", "ios"] },
  apk: { matemo: ["matemo", "apk"] },
  mobile: { matemo: ["matemo", "mobile"] },
  ota: { matemo: ["matemo", "ota"] },
  deploy: { matemo: ["matemo", "deploy"], landing: ["matemo", "landing:deploy"] },
};

const [command, ...rest] = process.argv.slice(2);
const apps = COMMANDS[command ?? ""];
if (!apps) {
  console.error(`Unknown command: ${command ?? "(none)"}. Commands: ${Object.keys(COMMANDS).join(", ")}`);
  process.exit(1);
}

const names = Object.keys(apps);
const named = rest[0] && apps[rest[0]] ? rest[0] : null;
if (rest[0] && !named && !rest[0].startsWith("-")) {
  console.error(`No "${command}" for ${rest[0]}. Apps: ${names.join(", ")}`);
  process.exit(1);
}
const app = named ?? (names.length === 1 ? names[0] : null);
if (!app) {
  console.error(`Which app? bun run ${command} <${names.join(" | ")}>`);
  process.exit(1);
}

const [dir, script] = apps[app];
const args = named ? rest.slice(1) : rest;
console.log(`→ ${dir}: bun run ${script}${args.length ? ` ${args.join(" ")}` : ""}`);
const res = spawnSync("bun", ["run", script, ...args], { cwd: path.join(ROOT, dir), stdio: "inherit" });
process.exit(res.status ?? 1);
