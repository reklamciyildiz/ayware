#!/usr/bin/env bun
/**
 * The phone app in one command, as in Semt (`apps/speys-semt/scripts/phone.ts`):
 *
 *   bun run mobile   the Play Store AAB (signed with `android/keystore.properties`)
 *   bun run apk      the test APK, to install on a phone
 *   bun run ios      Xcode opens with the app (run on a phone, or Product → Archive → App Store Connect); macOS only
 *
 * Each one raises the version first (`scripts/version.ts`: it asks, or `--fix`, `--feature`, `-n`), then builds
 * everything from the start: the web part for the phone, `cap sync`, then Gradle (Android) or Xcode (iOS).
 *
 * The web build works in `frontend/out` (`next.config.ts`, `MM_MOBILE=1`), so a dev server running on `.next` keeps
 * running.
 */
import path from "node:path";
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { runIncrementVersion } from "./version";

const ROOT = path.resolve(import.meta.dir, "..");
const FRONTEND = path.join(ROOT, "frontend");
const ANDROID = path.join(ROOT, "android");
const APK = path.join(ANDROID, "app/build/outputs/apk/debug/app-debug.apk");
const AAB = path.join(ANDROID, "app/build/outputs/bundle/release/app-release.aab");
const BIN = path.join(ROOT, "node_modules/.bin");
/** Where the finished files land under their own names (`matematik-macerasi-2.0.0.apk`), out of git. */
const DIST = path.join(ROOT, "dist");
const NAME = "matematik-macerasi";
const ANDROID_STUDIO_JDK = "/Applications/Android Studio.app/Contents/jbr/Contents/Home";
const WINDOWS = process.platform === "win32";
/** A tool in `node_modules/.bin`: on Windows Bun installs them as `.exe` shims. */
const bin = (name: string) => path.join(BIN, WINDOWS ? `${name}.exe` : name);

async function run(cmd: string[], cwd: string, env: Record<string, string> = {}) {
  console.log(`\n$ ${cmd.join(" ")}`);
  const proc = Bun.spawn({ cmd, cwd, env: { ...process.env, ...env }, stdout: "inherit", stderr: "inherit", stdin: "inherit" });
  const code = await proc.exited;
  if (code !== 0) {
    console.error(`\n✗ ${cmd.join(" ")} (${code})`);
    process.exit(code);
  }
}

/** The major Java version of a JDK folder, from its `release` file (0 when it isn't a usable JDK). */
function jdkMajor(home: string): number {
  try {
    const release = readFileSync(path.join(home, "release"), "utf8");
    const major = Number(release.match(/JAVA_VERSION="(\d+)/)?.[1] ?? 0);
    const java = path.join(home, "bin", WINDOWS ? "java.exe" : "java");
    return existsSync(java) ? major : 0;
  } catch {
    return 0;
  }
}

/** Windows: JAVA_HOME if it is 21+, else the newest 21+ JDK among Android Studio's, IntelliJ's (`~/.jdks`) and the usual installs. */
function windowsJavaHome(): string {
  const env = process.env.JAVA_HOME;
  if (env && jdkMajor(env) >= 21) return env;
  const home = process.env.USERPROFILE ?? "";
  const candidates = ["C:/Program Files/Android/Android Studio/jbr"];
  for (const dir of [
    path.join(home, ".jdks"),
    "C:/Program Files/Java",
    "C:/Program Files/Eclipse Adoptium",
    "C:/Program Files/Microsoft",
    "C:/Program Files/Zulu",
  ]) {
    try {
      for (const name of readdirSync(dir)) candidates.push(path.join(dir, name));
    } catch {}
  }
  const best = candidates
    .map((dir) => ({ dir, major: jdkMajor(dir) }))
    .filter((c) => c.major >= 21)
    .sort((a, b) => b.major - a.major)[0];
  if (best) return best.dir;
  console.error("Java 21+ bulunamadı. Android derlemesi için Temurin 21 (winget install EclipseAdoptium.Temurin.21.JDK) ya da Android Studio kurun.");
  process.exit(1);
}

function javaHome(): string {
  if (WINDOWS) return windowsJavaHome();
  if (existsSync(ANDROID_STUDIO_JDK)) return ANDROID_STUDIO_JDK;
  try {
    return execFileSync("/usr/libexec/java_home", ["-v", "21+"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    console.error("Java 21+ bulunamadı. Android derlemesi için: brew install --cask temurin@21 (ya da Android Studio).");
    process.exit(1);
  }
}

function report(label: string, file: string) {
  if (!existsSync(file)) {
    console.error(`✗ ${label} üretilemedi: ${file}`);
    process.exitCode = 1;
    return;
  }
  console.log(`✓ ${label}: ${file} (${(statSync(file).size / 1024 / 1024).toFixed(1)} MB)`);
}

async function webBuild() {
  await run([bin("next"), "build"], FRONTEND, { MM_MOBILE: "1" });
  // The pages must be in `frontend/out`, Capacitor's `webDir`; the placeholder `cap add` needed is under 2 KB. Stop here
  // rather than make an app that opens on nothing (Semt, 28 November 2026).
  const index = path.join(FRONTEND, "out/index.html");
  if (!existsSync(index) || statSync(index).size < 2000) {
    console.error(`✗ ${index} yok ya da boş: telefon derlemesi sayfaları out/'a yazmadı.`);
    process.exit(1);
  }
}
const capSync = (platform: "android" | "ios" = "android") => run([bin("cap"), "sync", platform], ROOT);

async function gradle(task: "assembleDebug" | "bundleRelease") {
  const java = javaHome();
  const javaBin = path.join(java, "bin");
  const cmd = WINDOWS ? ["cmd", "/c", path.join(ANDROID, "gradlew.bat"), task] : ["./gradlew", task];
  await run(cmd, ANDROID, { JAVA_HOME: java, PATH: `${javaBin}${path.delimiter}${process.env.PATH ?? ""}` });
}

function versionName(): string {
  const gradleFile = readFileSync(path.join(ANDROID, "app/build.gradle"), "utf8");
  return gradleFile.match(/versionName\s+"([^"]+)"/)?.[1] ?? "0";
}

/** Gradle's output copied to `dist/` under the app's name and version; only the latest APK and AAB are kept. */
async function done(label: string, file: string) {
  console.log("");
  if (!existsSync(file)) {
    report(label, file);
    return;
  }
  const ext = path.extname(file);
  mkdirSync(DIST, { recursive: true });
  for (const old of readdirSync(DIST)) {
    if (old.startsWith(`${NAME}-`) && old.endsWith(ext)) rmSync(path.join(DIST, old));
  }
  const named = path.join(DIST, `${NAME}-${versionName()}${ext}`);
  copyFileSync(file, named);
  report(label, named);
  if (process.platform === "darwin") await run(["open", DIST], ROOT);
}

const task = process.argv[2];
const versionArgs = process.argv.slice(3);
if (task === "mobile") {
  // Without the upload key Gradle makes an unsigned AAB that Play Console refuses: stop before the long build instead.
  if (!existsSync(path.join(ANDROID, "keystore.properties"))) {
    console.error("android/keystore.properties yok: AAB imzasız çıkar, Play Console reddeder (anahtar Kotlin uygulamasınınki).");
    process.exit(1);
  }
  await runIncrementVersion(versionArgs);
  await webBuild();
  await capSync();
  await gradle("bundleRelease");
  await done("AAB (Play Store)", AAB);
} else if (task === "apk") {
  await runIncrementVersion(versionArgs);
  await webBuild();
  await capSync();
  await gradle("assembleDebug");
  await done("APK (test)", APK);
} else if (task === "ios") {
  if (process.platform !== "darwin") {
    console.error("ios yalnızca macOS'ta çalışır (Xcode).");
    process.exit(1);
  }
  await runIncrementVersion(versionArgs);
  await webBuild();
  await capSync("ios");
  await run([bin("cap"), "open", "ios"], ROOT);
} else {
  console.error("Kullanım: bun scripts/phone.ts mobile | apk | ios");
  process.exit(1);
}
