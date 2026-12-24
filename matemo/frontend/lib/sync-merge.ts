/**
 * How a child's progress on this device and the one kept in the account come together (lib/sync.ts does the calls).
 * No browser here, so it is tested on its own (sync-merge.test.ts).
 *
 * The account keeps one document per child: every synced `mm.*` record as the raw string localStorage holds, and when
 * each was last written. A record written on two devices is settled by its time: the later write wins, a removed one
 * travels as `null`. Three kinds of records only ever grow, so both sides are kept instead: the star book (`mm.stars`,
 * best stars per level), the games' best results (`mm.<game>.records`) and the app's time (`mm.time`, per day); a
 * level's best and a day's time are the higher of the two.
 */

export interface SyncDoc {
  format: 1;
  /** The raw localStorage value; `null` once removed. */
  values: Record<string, string | null>;
  /** When each record was last written (ms). A record from before syncing has none and counts as 0. */
  times: Record<string, number>;
}

export const emptyDoc = (): SyncDoc => ({ format: 1, values: {}, times: {} });

/**
 * Records that stay on the device: the account, the store's and the code's Premium, this install's purchase customer
 * (lib/purchases.ts), settings of this device.
 */
const DEVICE_ONLY = new Set([
  "mm.account",
  "mm.account.pending",
  "mm.sync",
  "mm.back",
  "mm.ota.attempt",
  "mm.audio",
  "mm.reminders",
  "mm.launchShown",
  "mm.premium",
  "mm.premiumCode",
  "mm.purchases",
  "mm.legacy",
  // A pupil's assignments as last read (lib/assignments-store.ts): the school's, not the child's progress.
  "mm.assignments",
]);

/** Whether a record travels with the account. A round in progress (`.run`) and its result page (`.last`) don't. */
export function isSynced(key: string): boolean {
  if (!key.startsWith("mm.") || DEVICE_ONLY.has(key)) return false;
  return !key.endsWith(".run") && !key.endsWith(".last");
}

export function toDoc(value: unknown): SyncDoc {
  const doc = emptyDoc();
  if (!value || typeof value !== "object") return doc;
  const { values, times } = value as Partial<SyncDoc>;
  for (const [key, raw] of Object.entries(values ?? {})) {
    if (isSynced(key) && (typeof raw === "string" || raw === null)) doc.values[key] = raw;
  }
  for (const [key, time] of Object.entries(times ?? {})) {
    if (key in doc.values && typeof time === "number" && Number.isFinite(time)) doc.times[key] = time;
  }
  return doc;
}

/**
 * The app's time (`mm.time`, lib/app-time.ts: `{ "YYYY-MM-DD": seconds }`) grows too: two devices of one child each
 * counted their own time, so per day the larger stays (not the sum: the same device's day may arrive twice).
 */
const isGrowing = (key: string) => key === "mm.stars" || key === "mm.time" || key.endsWith(".records");

function parseObject(raw: string | null): Record<string, unknown> | null {
  if (raw === null) return null;
  try {
    const value = JSON.parse(raw) as unknown;
    return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/** Per level the higher one: numbers by value, a game's record field by field. */
function higher(a: unknown, b: unknown): unknown {
  if (typeof a === "number" && typeof b === "number") return Math.max(a, b);
  if (a && b && typeof a === "object" && typeof b === "object" && !Array.isArray(a) && !Array.isArray(b)) {
    const out: Record<string, unknown> = { ...(a as Record<string, unknown>) };
    for (const [field, value] of Object.entries(b as Record<string, unknown>)) {
      out[field] = field in out ? higher(out[field], value) : value;
    }
    return out;
  }
  return b ?? a;
}

/** Both sides of a growing record, or null when one of them isn't an object (then the later write wins). */
function keepBoth(local: string | null, remote: string | null): string | null {
  const a = parseObject(local);
  const b = parseObject(remote);
  if (!a || !b) return null;
  const out: Record<string, unknown> = { ...a };
  for (const [level, value] of Object.entries(b)) out[level] = level in out ? higher(out[level], value) : value;
  return JSON.stringify(out);
}

export interface Merged {
  doc: SyncDoc;
  /** Records whose value on this device must change. */
  toLocal: string[];
  /** Whether the account's document must be saved. */
  remoteChanged: boolean;
}

export function mergeDocs(local: SyncDoc, remote: SyncDoc): Merged {
  const doc = emptyDoc();
  const toLocal: string[] = [];
  let remoteChanged = false;

  const keys = new Set([...Object.keys(local.values), ...Object.keys(remote.values)]);
  for (const key of keys) {
    const inLocal = key in local.values;
    const inRemote = key in remote.values;
    const l = inLocal ? local.values[key] : null;
    const r = inRemote ? remote.values[key] : null;
    const lt = local.times[key] ?? 0;
    const rt = remote.times[key] ?? 0;

    let value: string | null;
    let time: number;
    const both = inLocal && inRemote && l !== r && isGrowing(key) ? keepBoth(l, r) : null;
    if (both !== null) {
      value = both;
      time = Math.max(lt, rt);
    } else if (!inRemote || (inLocal && lt > rt)) {
      value = l;
      time = lt;
    } else {
      value = r;
      time = rt;
    }

    doc.values[key] = value;
    if (time) doc.times[key] = time;
    if (value !== l) toLocal.push(key);
    if (!inRemote || value !== r || time !== rt) remoteChanged = true;
  }
  return { doc, toLocal, remoteChanged };
}
