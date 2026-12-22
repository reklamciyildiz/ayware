#!/usr/bin/env bun
/**
 * Matematik Macerası's over-the-air update (Selim, 7 December 2026: "ota sistemini kuralım, Ajanda'da yaptığımız gibi"),
 * Ajanda's script (`apps/speys-agenda/scripts/ota.ts`) on Speys' OTA system (`speys/frontend/scripts/ota-build.ts`):
 *
 *   bun run ota                  raise the version (as Speys: asks, or --fix / --feature / -n), build, upload, publish
 *   bun run ota --publish-only   the last run built but did not finish uploading: publish `frontend/out` as it is
 *   bun run ota --critical       applied at once instead of on the next launch; only for a bug that makes the app unusable
 *
 * Storage: Speys' R2 bucket, under `matematik/` (`matematik/updates/*.zip`, `matematik/manifests/`, `matematik/files/`), apart from Speys' own
 * `updates/`, `manifests/` and `files/`, so neither app's clean-up touches the other's files. The bundle is registered on
 * Speys' backend with `app: "matematik"` (`/ota/bundle`, Speys' `OTA_APPS`): no other app's phones see it.
 *
 * Keys: `R2_*` and `OTA_ADMIN_KEY` from `.env.local` here, or else from Speys' `frontend/.env.local` (the same values).
 *
 * The phone only takes a bundle whose build number is higher than its own: a store build made after this carries the
 * raised number too (`android/app/build.gradle`, the iOS project).
 *
 * The app has no backend of its own: Speys' backend only keeps the bundle list, the phone asks it with `app=matematik`.
 */
import path from "node:path";
import crypto from "node:crypto";
import zlib from "node:zlib";
import { promisify } from "node:util";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { runIncrementVersion } from "./version";
import {
  S3Client,
  HeadObjectCommand,
  PutObjectCommand,
  ListObjectsV2Command,
  GetObjectCommand,
  DeleteObjectsCommand,
} from "@aws-sdk/client-s3";

const ROOT = path.resolve(import.meta.dir, "..");
const FRONTEND = path.join(ROOT, "frontend");
const OUT = path.join(FRONTEND, "out");
const GRADLE = path.join(ROOT, "android/app/build.gradle");
const PBXPROJ = path.join(ROOT, "ios/App/App.xcodeproj/project.pbxproj");
/** Local zips, out of git (`dist/` is ignored); the last two stay, to put a bad release back by hand. */
const VERSIONS = path.join(ROOT, "dist/ota");
const APP = "matematik";
const PREFIX = "matematik/";
/**
 * The backend the phone app talks to. Passed to `next build` itself, so the frontend's `.env.local` can't put a
 * computer's own backend in it (2 December 2026: `NEXT_PUBLIC_SPEYS_API=http://localhost:8000` there, for the dev server,
 * went out in an OTA and the Semt app showed no places: a phone has no backend on localhost).
 */
const PHONE_API = /\/\/(localhost|127\.0\.0\.1)\b/.test(process.env.NEXT_PUBLIC_SPEYS_API ?? "")
  ? "https://staging-mini-apps-center-8u7i.encr.app"
  : process.env.NEXT_PUBLIC_SPEYS_API || "https://staging-mini-apps-center-8u7i.encr.app";
const API = PHONE_API;

const args = process.argv.slice(2);
const publishOnly = args.includes("--publish-only");
const critical = args.includes("--critical");

// ---- keys ----

function loadSpeysEnv() {
  const file = process.env.SPEYS_ENV || path.resolve(ROOT, "../../speys/frontend/.env.local");
  if (!existsSync(file)) return;
  for (const line of readFileSync(file, "utf8").split("\n")) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!match || process.env[match[1]]) continue;
    process.env[match[1]] = match[2].replace(/^["']|["']$/g, "");
  }
}
const NEEDED = ["R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY", "R2_ENDPOINT", "R2_BUCKET_NAME", "R2_PUBLIC_URL", "OTA_ADMIN_KEY"];
if (NEEDED.some((k) => !process.env[k])) loadSpeysEnv();
const missing = NEEDED.filter((k) => !process.env[k]);
if (missing.length) {
  console.error(`✗ Eksik anahtar: ${missing.join(", ")}. .env.local'e yaz (Speys'in frontend/.env.local'indeki değerler).`);
  process.exit(1);
}
const env = (k: string) => process.env[k]!;
const PUBLIC = env("R2_PUBLIC_URL").replace(/\/$/, "");
const BUCKET = env("R2_BUCKET_NAME");

// ---- version ----

function readVersion(): { name: string; build: number } {
  const gradle = readFileSync(GRADLE, "utf8");
  const name = gradle.match(/versionName\s+"([^"]+)"/)?.[1];
  const build = gradle.match(/versionCode\s+(\d+)/)?.[1];
  if (!name || !build) {
    console.error(`✗ ${GRADLE} içinde versionName / versionCode yok.`);
    process.exit(1);
  }
  return { name, build: Number(build) };
}

// ---- build ----

function checkOut() {
  // An empty `out/` once made an app that opened black (`phone.ts`): never publish that to every phone.
  const index = path.join(OUT, "index.html");
  if (!existsSync(index) || statSync(index).size < 2000) {
    console.error(`✗ ${index} yok ya da boş: yayınlanacak derleme yok.`);
    process.exit(1);
  }
}

// ---- upload ----

const s3 = new S3Client({
  region: "auto",
  endpoint: env("R2_ENDPOINT"),
  credentials: { accessKeyId: env("R2_ACCESS_KEY_ID"), secretAccessKey: env("R2_SECRET_ACCESS_KEY") },
});

/** A request that hangs is cut off and tried again (Speys' upload once stalled for hours on a dropped connection). */
async function withRetry<T>(label: string, ms: number, send: (signal: AbortSignal) => Promise<T>, tries = 4): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await send(AbortSignal.timeout(ms));
    } catch (err) {
      if (attempt >= tries || (err as { notFound?: boolean })?.notFound) throw err;
      process.stdout.write(`\n   ⏳ ${label}: yeniden deneniyor (${attempt + 1}/${tries})`);
      await new Promise((r) => setTimeout(r, 1000 * attempt));
    }
  }
}

async function exists(key: string): Promise<boolean> {
  try {
    await withRetry("kontrol", 15_000, async (abortSignal) => {
      try {
        await s3.send(new HeadObjectCommand({ Bucket: BUCKET, Key: key }), { abortSignal });
      } catch (err) {
        const e = err as { name?: string; $metadata?: { httpStatusCode?: number } };
        if (e?.name === "NotFound" || e?.$metadata?.httpStatusCode === 404) throw Object.assign(new Error("not_found"), { notFound: true });
        throw err;
      }
    });
    return true;
  } catch {
    return false;
  }
}

const put = (key: string, body: Buffer | string, contentType: string, cache?: string) =>
  withRetry(key, 60_000, (abortSignal) =>
    s3.send(new PutObjectCommand({ Bucket: BUCKET, Key: key, Body: body, ContentType: contentType, CacheControl: cache }), { abortSignal }),
  );

async function listAll(prefix: string) {
  const out: { key: string; size: number; at: number }[] = [];
  let token: string | undefined;
  do {
    const res = await withRetry("liste", 30_000, (abortSignal) =>
      s3.send(new ListObjectsV2Command({ Bucket: BUCKET, Prefix: prefix, ContinuationToken: token }), { abortSignal }),
    );
    for (const o of res.Contents ?? []) if (o.Key) out.push({ key: o.Key, size: o.Size ?? 0, at: o.LastModified?.getTime() ?? 0 });
    token = res.IsTruncated ? res.NextContinuationToken : undefined;
  } while (token);
  return out;
}

async function remove(keys: string[]) {
  for (let i = 0; i < keys.length; i += 1000) {
    const batch = keys.slice(i, i + 1000).map((Key) => ({ Key }));
    await withRetry("silme", 60_000, (abortSignal) => s3.send(new DeleteObjectsCommand({ Bucket: BUCKET, Delete: { Objects: batch } }), { abortSignal }));
  }
}

function walk(dir: string, base = dir): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full, base));
    else if (entry.isFile()) out.push(path.relative(base, full));
  }
  return out;
}

const brotli = promisify(zlib.brotliCompress);

/**
 * The file list for a delta update, as in Speys (`ota-manifest.ts`): each file under its hash, brotli-compressed; the
 * plugin downloads only the files the phone doesn't have yet.
 */
async function uploadManifest(name: string, build: number): Promise<string> {
  const files = walk(OUT);
  console.log(`\n🧩 Manifest: ${files.length} dosya`);
  const manifest: { file_name: string; file_hash: string; download_url: string }[] = [];
  let uploaded = 0;
  let bytes = 0;
  let cursor = 0;
  async function worker() {
    while (cursor < files.length) {
      const relative = files[cursor++];
      const raw = readFileSync(path.join(OUT, relative));
      const hash = crypto.createHash("sha256").update(raw).digest("hex");
      const key = `${PREFIX}files/${hash}.br`;
      manifest.push({ file_name: `${relative.split(path.sep).join("/")}.br`, file_hash: hash, download_url: `${PUBLIC}/${key}` });
      if (await exists(key)) continue;
      const compressed = await brotli(raw, {
        params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 11, [zlib.constants.BROTLI_PARAM_SIZE_HINT]: raw.length },
      });
      // `application/octet-stream`, not `content-encoding: br`: the plugin unpacks it itself.
      await put(key, compressed, "application/octet-stream", "public, max-age=31536000, immutable");
      uploaded++;
      bytes += compressed.length;
    }
  }
  await Promise.all(Array.from({ length: 12 }, worker));
  const manifestKey = `${PREFIX}manifests/v${name}_b${build}.json`;
  await put(manifestKey, JSON.stringify(manifest), "application/json", "public, max-age=31536000, immutable");
  console.log(`   📤 ${uploaded} yeni dosya, ${(bytes / 1048576).toFixed(1)} MB; kalanı zaten yüklüydü.`);
  return `${PUBLIC}/${manifestKey}`;
}

/** Only the newest zip, the newest three manifests and the files they use stay in `matematik/`. */
async function prune() {
  const zips = (await listAll(`${PREFIX}updates/`)).filter((o) => o.key.endsWith(".zip")).sort((a, b) => b.at - a.at);
  const manifests = (await listAll(`${PREFIX}manifests/`)).sort((a, b) => b.at - a.at);
  const kept = manifests.slice(0, 3);
  const used = new Set<string>();
  for (const m of kept) {
    const body = await withRetry("manifest okuma", 30_000, async (abortSignal) => {
      const res = await s3.send(new GetObjectCommand({ Bucket: BUCKET, Key: m.key }), { abortSignal });
      return JSON.parse(await res.Body!.transformToString()) as { file_hash: string }[];
    });
    for (const f of body) used.add(`${PREFIX}files/${f.file_hash}.br`);
  }
  const files = kept.length ? (await listAll(`${PREFIX}files/`)).filter((f) => !used.has(f.key)) : [];
  const stale = [...zips.slice(1), ...manifests.slice(3), ...files].map((o) => o.key);
  if (stale.length) await remove(stale);
  console.log(stale.length ? `   🗑️  ${stale.length} eski nesne silindi.` : "   ✨ Silinecek eski nesne yok.");
}

/**
 * The backend must know `app` before anything is published. An older one ignores the field and would register this
 * bundle as Speys', and every Speys phone would download Matematik Macerası. The new one refuses an unknown app; the old one answers.
 */
async function assertBackendKnowsApps() {
  const query = new URLSearchParams({ app: "__probe__", platform: "android", currentBuildNumber: "0" });
  const res = await fetch(`${API}/ota/check?${query}`).catch(() => null);
  if (res?.status === 400) return;
  console.error("✗ Speys backend'i OTA'da uygulama ayrımını henüz bilmiyor (ota/migrations/3_bundle_app + backend yayını).");
  console.error("  Bu hâlde yayınlanan Matematik Macerası paketi Speys telefonlarına iner; durduruldu.");
  process.exit(1);
}

// ---- main ----

await assertBackendKnowsApps();

if (!publishOnly) {
  // A failed build puts the version back: otherwise each failed try skipped a build number.
  const PACKAGE = path.join(ROOT, "package.json");
  const before = { gradle: readFileSync(GRADLE, "utf8"), pbx: existsSync(PBXPROJ) ? readFileSync(PBXPROJ, "utf8") : null, pkg: readFileSync(PACKAGE, "utf8") };
  // As in Speys: asks fix / feature / manual / no change, or `--fix`, `--feature`, `-n`.
  await runIncrementVersion(args);
  const proc = Bun.spawn({
    cmd: [path.join(ROOT, "node_modules/.bin/next"), "build"],
    cwd: FRONTEND,
    env: { ...process.env, MM_MOBILE: "1", NEXT_PUBLIC_SPEYS_API: PHONE_API },
    stdout: "inherit",
    stderr: "inherit",
  });
  const code = await proc.exited;
  if (code !== 0) {
    writeFileSync(GRADLE, before.gradle);
    if (before.pbx !== null) writeFileSync(PBXPROJ, before.pbx);
    writeFileSync(PACKAGE, before.pkg);
    console.error(`\n✗ Derleme başarısız (${code}); sürüm geri alındı, hiçbir şey yüklenmedi.`);
    process.exit(code);
  }
}
checkOut();

const { name, build } = readVersion();
console.log(`\n🚀 Matematik Macerası v${name} (build ${build})${critical ? " [kritik]" : ""}`);

mkdirSync(VERSIONS, { recursive: true });
const zipName = `matematik_v${name}_b${build}.zip`;
const zipPath = path.join(VERSIONS, zipName);
rmSync(zipPath, { force: true });
execFileSync("zip", ["-rq", zipPath, "."], { cwd: OUT, stdio: "inherit" });
console.log(`📦 ${zipName} (${(statSync(zipPath).size / 1048576).toFixed(1)} MB)`);
for (const old of readdirSync(VERSIONS).filter((f) => f.endsWith(".zip")).map((f) => ({ f, at: statSync(path.join(VERSIONS, f)).mtimeMs })).sort((a, b) => b.at - a.at).slice(2)) {
  rmSync(path.join(VERSIONS, old.f));
}

const zipKey = `${PREFIX}updates/${zipName}`;
await put(zipKey, readFileSync(zipPath), "application/zip");
const bundleUrl = `${PUBLIC}/${zipKey}`;
console.log(`✅ Zip yüklendi: ${bundleUrl}`);

let manifestUrl = "";
try {
  manifestUrl = await uploadManifest(name, build);
} catch (err) {
  // Still published, as a full zip only.
  console.error("⚠️ Manifest üretilemedi, yalnızca zip ile devam:", (err as Error).message);
}

const res = await fetch(`${API}/ota/bundle`, {
  method: "POST",
  headers: { "Content-Type": "application/json", "x-admin-key": env("OTA_ADMIN_KEY") },
  body: JSON.stringify({
    app: APP,
    version: name,
    buildNumber: build,
    bundleUrl,
    platform: "all",
    isCritical: critical,
    notes: `Matematik Macerası v${name} (build ${build})`,
    manifestUrl: manifestUrl || undefined,
  }),
});
const data = (await res.json().catch(() => ({}))) as { success?: boolean; error?: string; message?: string };
if (!res.ok || !data.success) {
  console.error(`✗ Kayıt başarısız (${res.status}): ${data.error || data.message || "bilinmeyen hata"}`);
  console.error("  Zip ve dosyalar yüklü: sorun giderilince `bun run ota --publish-only`.");
  process.exit(1);
}
console.log(`✨ Yayında: Matematik Macerası v${name} (build ${build})`);

try {
  console.log("\n🧹 Eski paketler temizleniyor...");
  await prune();
} catch (err) {
  console.error("⚠️ Temizlik yarım kaldı (yayın etkilenmedi):", (err as Error).message);
}
