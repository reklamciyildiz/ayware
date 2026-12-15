#!/usr/bin/env bun
/**
 * Ayware's admins: who opens the panel (`apps/ayware/frontend`) and its endpoints (`public.users.role = 'admin'`).
 * By e-mail, whatever the account signs in with (Speys, Google, Apple); the account must exist, so sign in to the panel
 * once first. Kept out of the repo and out of any app: only someone with the database's address can run it.
 *
 *   bun run admin                       list the admins
 *   bun run admin <e-mail>              make that account an admin
 *   bun run admin <e-mail> --remove     take it back
 *
 * Database: `DATABASE_URL`, as `bun run migrate` finds it. A change reaches a signed-in session within a minute (the
 * backend keeps an account for that long, `accounts/auth.ts`).
 */
import { SQL } from "bun";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { BACKEND_DIR } from "./local-db";

function databaseUrl(): string {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
  const envFile = path.join(BACKEND_DIR, ".env");
  if (existsSync(envFile)) {
    const match = /^DATABASE_URL=(.+)$/m.exec(readFileSync(envFile, "utf8"));
    if (match) return match[1].trim();
  }
  console.error("No DATABASE_URL in backend/.env.");
  process.exit(1);
}

const args = process.argv.slice(2);
const remove = args.includes("--remove");
const email = args.find((a) => !a.startsWith("--"))?.trim().toLowerCase();
const sql = new SQL(databaseUrl());

try {
  if (!email) {
    const admins = await sql`select email, display_name, created_at from public.users where role = 'admin' order by created_at`;
    if (!admins.length) console.log("No admins yet. Sign in to the panel once, then: bun run admin <e-mail>");
    for (const a of admins) console.log(`${a.email ?? "(no e-mail)"}${a.display_name ? `  ${a.display_name}` : ""}`);
  } else {
    const found = await sql`select id, email, kind, role from public.users where lower(email) = ${email} order by created_at`;
    if (!found.length) {
      console.error(`No account with ${email}. Sign in to the panel with it once, then run this again.`);
      process.exitCode = 1;
    } else if (found.length > 1) {
      console.error(`${found.length} accounts have ${email} (signed in different ways); all of them are changed.`);
    }
    if (found.length) {
      const role = remove ? null : "admin";
      await sql`update public.users set role = ${role} where lower(email) = ${email}`;
      console.log(remove ? `${email} is no longer an admin.` : `${email} is an admin now.`);
    }
  }
} finally {
  await sql.end();
}
