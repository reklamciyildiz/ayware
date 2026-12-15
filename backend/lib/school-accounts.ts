import { randomBytes, randomInt, scrypt, timingSafeEqual } from "node:crypto";

/**
 * School accounts (the plan: `apps/matematik-macerasi/docs/selim/ayware-hesap-plani.md` → "Okul paneli"): a teacher
 * opens a pupil's account; the pupil signs in with the school's code, a username and a password the panel prints.
 * Kept free of Encore so it can be tested on its own.
 *
 * - Little personal data: the pupil is "Ali Y." (first name, the surname's initial), the username `ali.y`.
 * - No e-mail: "şifremi unuttum" doesn't exist, the teacher makes a new password in the panel.
 * - The password is shown once (on the printed card); only its scrypt hash is kept.
 */

/** Turkish letters folded to ASCII, for usernames. */
const FOLD: Record<string, string> = { ç: "c", ğ: "g", ı: "i", i: "i", ö: "o", ş: "s", ü: "u", â: "a", î: "i", û: "u" };

function fold(word: string): string {
  return word
    .toLocaleLowerCase("tr-TR")
    .split("")
    .map((c) => FOLD[c] ?? c)
    .join("")
    .replace(/[^a-z0-9]/g, "");
}

const capitalize = (word: string) => word.charAt(0).toLocaleUpperCase("tr-TR") + word.slice(1).toLocaleLowerCase("tr-TR");

export interface PupilName {
  /** What the panel and the app show: "Ali Y." */
  displayName: string;
  /** The username before it is made unique in the school: "ali.y". */
  username: string;
}

/**
 * A line the teacher pasted ("Ali Yılmaz", "ayşe nur demir") → "Ali Y." / "ali.y"; the last word is the surname.
 * One word stays as it is ("Ali" / "ali"). Null for a line with no letters.
 */
export function pupilName(line: string): PupilName | null {
  const words = line
    .trim()
    .split(/\s+/)
    .filter((w) => /\p{L}/u.test(w))
    .map((w) => w.replace(/[^\p{L}'-]/gu, ""))
    .filter(Boolean);
  if (words.length === 0) return null;
  const first = words.length > 1 ? words.slice(0, -1) : words;
  const surname = words.length > 1 ? words[words.length - 1] : null;
  const shown = first.map(capitalize).join(" ").slice(0, 30);
  const initial = surname ? surname.charAt(0).toLocaleUpperCase("tr-TR") : "";
  const base = fold(first.join("")).slice(0, 16) || "ogrenci";
  return {
    displayName: initial ? `${shown} ${initial}.` : shown,
    username: surname && fold(initial) ? `${base}.${fold(initial)}` : base,
  };
}

/** `ali.y`, `ali.y2`, `ali.y3`…: the first not in `taken`. Adds what it returns to `taken`. */
export function uniqueUsername(base: string, taken: Set<string>): string {
  let name = base;
  for (let n = 2; taken.has(name); n++) name = `${base}${n}`;
  taken.add(name);
  return name;
}

export const USERNAME_PATTERN = /^[a-z0-9]+(\.[a-z0-9]+)?$/;

/** A username as typed at sign-in: spaces and case don't matter. */
export const normalizeUsername = (value: string) => value.trim().toLocaleLowerCase("tr-TR");

/**
 * Words a child reads and types easily (no Turkish letters, 4-5 letters), then two digits: "kedi47". About 6,000
 * passwords; guessing is held back at sign-in (a few tries, then a pause), and the school's code is needed too.
 */
const WORDS = [
  "kedi", "kopek", "aslan", "kaplan", "zebra", "panda", "tavuk", "balik", "kartal", "ayi", "tilki", "kuzu",
  "elma", "armut", "erik", "kiraz", "limon", "muz", "nar", "incir", "uzum", "kavun", "ayva", "mango",
  "gemi", "ucak", "roket", "tren", "araba", "bisik", "balon", "kule", "kale", "kopru", "deniz", "orman",
  "gunes", "yildiz", "bulut", "yagmur", "kar", "ruzgar", "dag", "nehir", "ada", "gol", "tepe", "vadi",
  "kalem", "defter", "silgi", "cetvel", "kitap", "masa", "top", "zil", "saat", "harita", "pusula", "fener",
] as const;

export function newPassword(): string {
  return `${WORDS[randomInt(WORDS.length)]}${String(randomInt(10, 100))}`;
}

/** The school's code, typed by the pupil next to the username: six characters with no look-alikes (0/O, 1/I). */
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function newSchoolCode(): string {
  return Array.from({ length: 6 }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join("");
}

export const normalizeSchoolCode = (value: string) => value.trim().toUpperCase().replace(/[\s-]/g, "");

// ---------- password hashes ----------

const KEY_LENGTH = 32;

function derive(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) =>
    scrypt(password, salt, KEY_LENGTH, { N: 16384, r: 8, p: 1 }, (err, key) => (err ? reject(err) : resolve(key))),
  );
}

/** `scrypt$<salt>$<key>`, both base64url. */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await derive(password, salt);
  return `scrypt$${salt.toString("base64url")}$${key.toString("base64url")}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [scheme, salt, key] = stored.split("$");
  if (scheme !== "scrypt" || !salt || !key) return false;
  const expected = Buffer.from(key, "base64url");
  const actual = await derive(password, Buffer.from(salt, "base64url"));
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

/** The Firebase user of a pupil's account (`users.auth_id`). */
export const schoolAuthId = (userId: string) => `school:${userId}`;
