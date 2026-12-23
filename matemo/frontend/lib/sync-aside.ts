import { isSynced } from "./sync-merge";

/**
 * A school pupil signing in on a device that already holds someone's progress (a sibling's, a parent's child's, the
 * previous pupil's on a school tablet). The pupil isn't asked whose it is, and nothing is mixed into the pupil's
 * account without a word: lib/sync-merge.ts would keep both sides' stars and records, so a sibling's stars would end up
 * in the school's account and in the teacher's view for good.
 *
 * So the device's progress is set aside, as it is, with its own sync times and its tie to a parent's account, and the
 * pupil starts from the account's progress alone. When the pupil signs out, the pupil's records leave the device (they
 * are in the account) and what was set aside comes back exactly: the sibling finds their game where they left it, a
 * parent's device goes on syncing with its own child. Nothing is lost, nothing is joined.
 *
 * Pure (sync-aside.test.ts); lib/sync.ts reads and writes the device.
 */

/** The device's tie to a child of the account (lib/sync.ts). */
export interface Link {
  uid: string;
  childId: string;
  childName: string;
  childGrade: number | null;
  version: number;
  syncedAt?: number;
}

/** The device's progress from before a pupil signed in. */
export interface Aside {
  /** The synced records as localStorage held them. */
  values: Record<string, string>;
  times: Record<string, number>;
  link?: Link;
}

/** `mm.sync`. */
export interface Stored {
  /** When each record was last written here. */
  times: Record<string, number>;
  link?: Link;
  /** The pupil holding the device (Firebase uid); its progress is only what the account gave and what it wrote since. */
  pupil?: string;
  aside?: Aside;
}

export const isPupilUid = (uid: string) => uid.startsWith("school:");

const syncedKeys = (local: Record<string, string>) => Object.keys(local).filter(isSynced);

/**
 * A round in progress (`.run`) and its result page (`.last`): they never travel, but they are the player's all the same.
 * Left on the device, the pupil would find a sibling's half round under "Devam et" and finishing it would put the
 * sibling's stars in the school's account (and the next one would find the pupil's).
 */
const isRound = (key: string) => key.startsWith("mm.") && (key.endsWith(".run") || key.endsWith(".last"));

/** Everything of the player's on the device: the synced records and the rounds. */
const playersKeys = (local: Record<string, string>) => Object.keys(local).filter((key) => isSynced(key) || isRound(key));

/**
 * A pupil arrives. `local` is everything localStorage holds. The device's synced records and rounds go aside and are
 * cleared (`clear`); the sync times start empty and there is no tie yet (lib/sync.ts ties the pupil's one child next).
 * A device already held by another pupil (whose leaving wasn't seen) keeps the aside it has: that pupil's records
 * are only cleared, never set aside for the next person to play on.
 */
export function arrive(local: Record<string, string>, stored: Stored, pupil: string): { stored: Stored; clear: string[] } {
  const clear = playersKeys(local);
  const aside: Aside = stored.pupil
    ? (stored.aside ?? { values: {}, times: {} })
    : {
        values: Object.fromEntries(clear.map((key) => [key, local[key]])),
        times: { ...stored.times },
        ...(stored.link ? { link: stored.link } : {}),
      };
  return { stored: { times: {}, pupil, aside }, clear };
}

/**
 * The pupil leaves. Its records are cleared (`clear`), the aside comes back (`restore`, then the stored value). Done in
 * that order, so a leaving cut short is simply done again: the stored value still names the pupil until the end.
 */
export function depart(
  local: Record<string, string>,
  stored: Stored,
): { stored: Stored; clear: string[]; restore: Record<string, string> } {
  const aside = stored.aside ?? { values: {}, times: {} };
  return {
    stored: { times: { ...aside.times }, ...(aside.link ? { link: aside.link } : {}) },
    clear: playersKeys(local).filter((key) => !(key in aside.values)),
    restore: { ...aside.values },
  };
}

/**
 * While a pupil holds the device every record of its own has a sync time (written here, or brought from the account).
 * A synced record without one is not the pupil's (an arrival cut short): it is cleared, never sent.
 */
export function notThePupils(local: Record<string, string>, stored: Stored): string[] {
  if (!stored.pupil) return [];
  return syncedKeys(local).filter((key) => !(key in stored.times));
}
