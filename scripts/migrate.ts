#!/usr/bin/env bun
/**
 * Applies the services' SQL migrations (`backend/<service>/migrations/*.up.sql`), as Speys does.
 *
 *   bun run migrate              apply the pending ones, as Speys' `bun run migrate` does (Selim, 10 December 2026)
 *   bun run migrate --dry-run    only list them
 *
 * Database: `DATABASE_URL` in `backend/.env` (the local Supabase writes it there; for the cloud one it is written by
 * hand, see `cloudDb()` in scripts/local-db.ts).
 * Each file runs once, in its own transaction, tracked in `public.schema_migrations` with a checksum. A file is never
 * edited after it ran: a change is a new numbered file. An edited file is reported and stops the run.
 *
 * Order: `accounts` first (every app points at its users), then the other services alphabetically, each by number.
 */
import { SQL } from "bun";
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { BACKEND_DIR } from "./local-db";

const FIRST = ["accounts"];

// `public` is open to anon and authenticated by default on Supabase: the tracking table is closed every run.
const TRACKING_TABLE = [
  `create table if not exists public.schema_migrations (
  service text not null,
  filename text not null,
  checksum text not null,
  applied_at timestamptz not null default now(),
  primary key (service, filename)
)`,
  "alter table public.schema_migrations enable row level security",
  "revoke all on table public.schema_migrations from public, anon, authenticated",
];

interface Migration {
  service: string;
  filename: string;
  sql: string;
  checksum: string;
}

function databaseUrl(): string {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
  const envFile = path.join(BACKEND_DIR, ".env");
  if (existsSync(envFile)) {
    const match = /^DATABASE_URL=(.+)$/m.exec(readFileSync(envFile, "utf8"));
    if (match) return match[1].trim();
  }
  console.error("No DATABASE_URL. Start the local database first: bun run db:start");
  process.exit(1);
}

function number(filename: string): number {
  const match = /^(\d+)/.exec(filename);
  return match ? Number(match[1]) : Number.POSITIVE_INFINITY;
}

function collect(): Migration[] {
  const services = readdirSync(BACKEND_DIR, { withFileTypes: true })
    .filter((e) => e.isDirectory() && existsSync(path.join(BACKEND_DIR, e.name, "migrations")))
    .map((e) => e.name)
    .sort((a, b) => {
      const rank = (s: string) => (FIRST.includes(s) ? FIRST.indexOf(s) : FIRST.length);
      return rank(a) - rank(b) || a.localeCompare(b);
    });

  return services.flatMap((service) => {
    const dir = path.join(BACKEND_DIR, service, "migrations");
    return readdirSync(dir)
      .filter((f) => f.endsWith(".up.sql"))
      .sort((a, b) => number(a) - number(b) || a.localeCompare(b))
      .map((filename) => {
        const sql = readFileSync(path.join(dir, filename), "utf8");
        return { service, filename, sql, checksum: createHash("sha256").update(sql).digest("hex").slice(0, 16) };
      });
  });
}

// `--apply` is still accepted (the old way to say it); only `--dry-run` holds back.
const apply = !process.argv.includes("--dry-run");
const sql = new SQL(databaseUrl());

try {
  for (const statement of TRACKING_TABLE) await sql.unsafe(statement);
  const applied = new Map<string, string>();
  for (const row of await sql`select service, filename, checksum from public.schema_migrations`) {
    applied.set(`${row.service}/${row.filename}`, row.checksum);
  }

  const all = collect();
  const edited = all.filter((m) => {
    const sum = applied.get(`${m.service}/${m.filename}`);
    return sum !== undefined && sum !== m.checksum;
  });
  if (edited.length) {
    console.error("Edited after they ran (write a new numbered file instead):");
    for (const m of edited) console.error(`  ${m.service}/${m.filename}`);
    process.exit(1);
  }

  const pending = all.filter((m) => !applied.has(`${m.service}/${m.filename}`));
  if (!pending.length) {
    console.log("Database is up to date.");
  } else if (!apply) {
    console.log("Pending (run without --dry-run to apply):");
    for (const m of pending) console.log(`  ${m.service}/${m.filename}`);
  } else {
    for (const m of pending) {
      await sql.begin(async (tx) => {
        await tx.unsafe(m.sql);
        await tx`insert into public.schema_migrations (service, filename, checksum) values (${m.service}, ${m.filename}, ${m.checksum})`;
      });
      console.log(`  applied ${m.service}/${m.filename}`);
    }
    // PostgREST caches the schema; tell it about the new tables and functions.
    await sql.unsafe("notify pgrst, 'reload schema'");
  }
} finally {
  await sql.close();
}
