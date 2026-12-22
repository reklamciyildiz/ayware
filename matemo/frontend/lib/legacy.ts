/**
 * The Kotlin app's saved data, moved into this one (`mm.*`) on the first launch after the update (Selim, 7 December
 * 2026: the rewrite ships to the same Play listing, and without this every child who updates starts from nothing).
 *
 * `LegacyDataPlugin` (android/) reads the Kotlin app's SharedPreferences as `{ file: { key: value } }`;
 * `components/LegacyImport.tsx` runs this once and writes what it returns. Pure: what is there now comes in as
 * `current`, so a value already in the new app is never lowered (best of both).
 *
 * What moves (the key list: the Kotlin source, `K/services/StarManager.kt` and every `*Store.kt`):
 * - name and grade (`user_prefs`), the avatar, the owned avatars and each one's look (`avatar_prefs`,
 *   `avatar3_customization_v1`);
 * - the star balance exactly as the child saw it (`display_stars`): the wallet is set so the new balance is the same;
 * - every game's best stars, as the first difficulty's records of the star boards (Kotlin kept no difficulty in them);
 *   games whose Kotlin round was the whole game write the old whole-round key (`level-0`, `beach-0`, `temple-0`) and
 *   the store's own `upgrade` spreads it over the places, as for the new app's own old records;
 * - lessons: done, best, runs, the review day (`p2_learning_pilot_v1`, `p3_learning_analytics_v1`), and the lessons
 *   that stay free because they were done before the paywall (`o6_learning_access_v1`);
 * - Premium bought on Play (asked again from Play on every launch anyway), the day's Premium bonus, sound and reminder
 *   settings.
 * Left behind: runs in progress, the daily tasks (a new daily path), play counts and times. A premium code's licence is
 * kept aside in `mm.legacy`, where lib/premium-code.ts takes it over.
 */

export type LegacyFiles = Record<string, Record<string, unknown>>;

export interface LegacyNote {
  at: number;
  /** Anything of the Kotlin app was found. */
  found: boolean;
  /** A premium code activated in the Kotlin app, taken over by lib/premium-code.ts. */
  code?: { activated?: string; license?: string; codePremium?: boolean; device?: string };
}

interface Rec {
  runs: number;
  bestStars: number;
  bestScore: number;
  lastSeed: number;
  seconds?: number;
}

// The places in Kotlin's order (its enums' ordinals); legacy.test.ts checks them against the boards.
export const SPACE_PLANETS = ["terra", "aqua", "pyra", "luna", "nova"] as const;
export const BALLOON_REALMS = ["sun", "cloud", "wind", "star", "rainbow"] as const;
export const MAZE_REGIONS = ["meadow", "stream", "garden", "bridge", "cave", "market", "castle", "summit"] as const;
export const OPS_KOTLIN = { add: "addition_game", subtract: "subtraction_game", multiply: "multiplication_game", divide: "division_game" } as const;

const DAY = 86_400_000;
const NAME_MAX = 24;
const REMINDER_HOURS = [16, 17, 18, 19, 20];

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);
const stars3 = (v: number) => Math.max(0, Math.min(3, Math.round(v)));

export function fromKotlin(files: LegacyFiles, current: Record<string, unknown>, now: number): Record<string, unknown> {
  const f = (name: string) => files[name] ?? {};
  /** The larger of a key in a game's file and its free-checkpoint copy. */
  const max2 = (a: string, b: string, key: string) => Math.max(num(f(a)[key]), num(f(b)[key]));
  const out: Record<string, unknown> = {};
  const found = Object.keys(files).length > 0;

  // ----- Kotlin's star book: every `game_stars_<id>`, best of both files -----
  const kotlinStars: Record<string, number> = {};
  for (const name of ["star_manager_prefs", "game_progress"]) {
    for (const [key, value] of Object.entries(f(name))) {
      if (key.startsWith("game_stars_")) {
        const id = key.slice("game_stars_".length);
        kotlinStars[id] = Math.max(kotlinStars[id] ?? 0, num(value));
      }
    }
  }
  const ks = (id: string) => kotlinStars[id] ?? 0;

  const book: Record<string, number> = { ...((current["mm.stars"] as Record<string, number>) ?? {}) };
  const give = (key: string, stars: number) => {
    if (stars > 0) book[key] = Math.max(book[key] ?? 0, stars3(stars));
  };

  // ----- Game records -----
  const records: Record<string, Record<string, Rec>> = {};
  const put = (game: string, level: string, stars: number, runs: number, score = 0) => {
    if (stars <= 0 && runs <= 0) return;
    const list = (records[game] ??= { ...((current[`mm.${game}.records`] as Record<string, Rec>) ?? {}) });
    const before = list[level];
    const next: Rec = { runs: Math.max(1, runs), bestStars: stars3(stars), bestScore: Math.max(0, score), lastSeed: 0, seconds: 0 };
    if (!before) list[level] = next;
    else list[level] = { ...before, bestStars: Math.max(before.bestStars, next.bestStars), bestScore: Math.max(before.bestScore, next.bestScore), runs: Math.max(before.runs, next.runs) };
  };

  // Uzay Macerası: a planet's best stars and runs.
  SPACE_PLANETS.forEach((planet, n) => {
    const kotlinKey = `SpaceMathAdventureActivity_Level_${n + 1}`;
    const stars = Math.max(max2("space_expedition_v2", "space_expedition_free_checkpoint_v1", `planet_${n}_stars`), ks(kotlinKey));
    put("space", `${planet}.0`, stars, max2("space_expedition_v2", "space_expedition_free_checkpoint_v1", `planet_${n}_runs`), max2("space_expedition_v2", "space_expedition_free_checkpoint_v1", `planet_${n}_score`));
    give(kotlinKey, stars);
  });

  // Balon Patlatma: a realm's.
  BALLOON_REALMS.forEach((realm, n) => {
    const kotlinKey = `BalloonPopGameActivity_level_${n + 1}`;
    const stars = Math.max(max2("balloon_adventure_v2", "balloon_adventure_free_checkpoint_v1", `realm_${n}_stars`), ks(kotlinKey));
    put("balloon", `${realm}.0`, stars, max2("balloon_adventure_v2", "balloon_adventure_free_checkpoint_v1", `realm_${n}_completed`));
    give(kotlinKey, stars);
  });

  // Matematik Labirenti: a region's (Kotlin's star key counts from 0, the new one from 1).
  MAZE_REGIONS.forEach((region, n) => {
    const stars = Math.max(num(f("math_maze_adventure_v2")[`region_${n}_best_stars`]), ks(`MathMazeGameActivity_${n}`));
    put("maze", `${region}.0`, stars, num(f("math_maze_adventure_v2")[`region_${n}_completed`]));
    give(`math_maze_region_${n + 1}`, stars);
  });

  // Pazar: Kotlin's journey is the tour.
  {
    const stars = Math.max(num(f("market_adventure_premium_v1").best_stars), ks("market_adventure_first_completion_v1"));
    put("market", "tour.0", stars, num(f("market_adventure_premium_v1").runs));
    give("market_adventure_first_completion_v1", stars);
  }

  // Dört İşlem: Kotlin's levels 1-5 (two key spellings) are the new levels 0-4.
  for (const [mode, prefix] of Object.entries(OPS_KOTLIN)) {
    for (let n = 1; n <= 5; n++) {
      const stars = Math.max(ks(`${prefix}_${n}`), ks(`${prefix}_level_${n}`));
      put("operations", `${mode}-${n - 1}`, stars, 0);
      give(`${prefix}_${n}`, stars);
    }
  }

  // Kesir Kristalleri: one round; stars from its best clean count of 12, as the new rule.
  {
    const runs = max2("fraction_crystals_v1", "fraction_crystals_free_checkpoint_v1", "completed");
    if (runs > 0 || ks("fraction_crystals_first_complete_2026") > 0) {
      const clean = max2("fraction_crystals_v1", "fraction_crystals_free_checkpoint_v1", "best_clean");
      const stars = clean >= 11 ? 3 : clean >= 8 ? 2 : 1;
      put("fractions", "level-0", stars, runs);
      give("fraction_crystals_level_0", stars);
    }
  }

  // Zaman Kulesi: the whole tower (25 tasks) was one round; the store spreads `level-0` over its worlds.
  {
    const runs = max2("time_tower_v1", "time_tower_free_checkpoint_v1", "completed");
    if (runs > 0 || ks("time_tower_first_complete_v1") > 0) {
      const clean = max2("time_tower_v1", "time_tower_free_checkpoint_v1", "best_clean") / 25;
      const stars = clean >= 0.8 ? 3 : clean >= 0.6 ? 2 : 1;
      put("time", "level-0", stars, runs);
      give("time_tower_level_0", stars);
    }
  }

  // Örüntü Ormanı: the whole forest (30 tasks) was one round.
  {
    const runs = max2("pattern_forest_v1", "pattern_forest_free_checkpoint_v1", "runs");
    if (runs > 0 || ks("pattern_forest_first_complete_v1") > 0) {
      const clean = max2("pattern_forest_v1", "pattern_forest_free_checkpoint_v1", "best_clean") / 30;
      const stars = clean >= 5 / 6 ? 3 : clean >= 4 / 6 ? 2 : 1;
      put("pattern", "level-0", stars, runs);
      give("pattern_forest_level_0", stars);
    }
  }

  // Geometri Kalesi: the whole castle was one round; Kotlin kept no score, only its one star.
  {
    const runs = max2("geometry_castle_v1", "geometry_castle_free_checkpoint_v1", "runs");
    if (runs > 0 || ks("geometry_castle_first_completion") > 0) {
      put("geometry", "level-0", 1, runs);
      give("geometry_castle_level_0", 1);
    }
  }

  // Orman Keşfi: the whole forest was one round; stars from its best accuracy.
  {
    const forest = f("forest_adventure_v1");
    const runs = num(forest.completed_runs);
    if (runs > 0 || forest.completed_ever === true || ks("sayi_avi_forest_stage1") > 0) {
      const accuracy = num(forest.best_accuracy);
      const stars = accuracy >= 90 ? 3 : accuracy >= 70 ? 2 : 1;
      put("forest", "level-0", stars, runs);
      give("sayi_avi_forest_stage1_0", stars);
    }
  }

  // Sayı Avı: a grade's world was one round (its four chapters); one star, as Kotlin gave.
  {
    let runs = 0;
    let done = false;
    for (let g = 1; g <= 8; g++) {
      runs += max2("number_hunt_worlds_v3", "number_hunt_worlds_free_v3", `grade_${g}_completed_runs`);
      done ||= f("number_hunt_worlds_v3")[`grade_${g}_ever_completed`] === true || f("number_hunt_worlds_free_v3")[`grade_${g}_ever_completed`] === true || ks(`sayi_avi_3_grade_${g}`) > 0;
    }
    if (runs > 0 || done) {
      put("hunt", "level-0", 1, runs);
      give("number_hunt_level_0", 1);
    }
  }

  // Kumsal Koyu (Sayı Avı 2.0's first mission) and Antik Tapınak: one star each when finished.
  {
    const beach = f("sayi_avi_2_preferences");
    const runs = num(beach.mission_1_total_completions);
    if (runs > 0 || beach.mission_1_completed === true || ks("sayi_avi_2_stage1") > 0) {
      put("hunt.beach", "beach-0", 1, runs);
      give("sayi_avi_2_stage1_0", 1);
    }
    const templeRuns = num(f("temple_adventure_v1").runs);
    if (templeRuns > 0) {
      put("hunt.temple", "temple-0", 1, templeRuns);
      give("temple_adventure_0", 1);
    }
  }

  for (const [game, list] of Object.entries(records)) out[`mm.${game}.records`] = list;
  const bookChanged = Object.keys(book).length > 0;
  if (bookChanged) out["mm.stars"] = book;

  // ----- The balance: what the child saw in Kotlin, not less than what the new app shows -----
  const earned = Object.values(book).reduce((n, v) => n + num(v), 0);
  const wallet = (current["mm.wallet"] as { owned?: number[]; spent?: number; bonus?: number; bonusDay?: string } | undefined) ?? {};
  const shownBefore = Math.max(0, earned - num(wallet.spent) + num(wallet.bonus));
  const sm = f("star_manager_prefs");
  const gp = f("game_progress");
  const kotlinBalance = "display_stars" in sm ? num(sm.display_stars) : "display_stars" in gp ? num(gp.display_stars) : Math.max(num(sm.total_stars), num(gp.total_stars));
  const avatars = f("avatar_prefs");
  const unlocked = Array.isArray(avatars.unlocked_avatar_ids) ? avatars.unlocked_avatar_ids.map(Number).filter((id) => Number.isInteger(id) && id >= 1 && id <= 15) : [];
  const owned = [...new Set([1, ...(wallet.owned ?? []), ...unlocked])].sort((a, b) => a - b);
  const kotlinBonusDay = String(f("daily_premium_bonus").last_bonus_date ?? "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (found) {
    const target = Math.max(kotlinBalance, shownBefore);
    const next: Record<string, unknown> = { owned, spent: Math.max(0, earned - target) };
    if (target > earned) next.bonus = target - earned;
    // The day's Premium bonus given in Kotlin today is not given again (the new app writes the day unpadded).
    const day = wallet.bonusDay ?? (kotlinBonusDay ? `${Number(kotlinBonusDay[1])}-${Number(kotlinBonusDay[2])}-${Number(kotlinBonusDay[3])}` : undefined);
    if (day) next.bonusDay = day;
    out["mm.wallet"] = next;
  }

  // ----- Profile -----
  const user = f("user_prefs");
  const name = typeof user.user_name === "string" ? user.user_name.trim().slice(0, NAME_MAX) : "";
  if (name && !current["mm.name"]) out["mm.name"] = name;
  if (current["mm.grade"] == null && typeof user.user_class === "string") {
    // "Ana Sınıfı" (pre-school) has no games of its own here: the first grade's.
    const grade = user.user_class.includes("Ana") ? 1 : Number(user.user_class.match(/^\s*([1-8])/)?.[1] ?? 0);
    if (grade >= 1) out["mm.grade"] = grade;
  }
  const avatar = num(avatars.current_avatar_id);
  if (avatar >= 1 && owned.includes(avatar) && current["mm.avatar"] == null) out["mm.avatar"] = avatar;

  const custom = f("avatar3_customization_v1");
  const styles: Record<string, unknown> = { ...((current["mm.avatarStyle"] as Record<string, unknown>) ?? {}) };
  let styled = false;
  for (let id = 1; id <= 15; id++) {
    if (styles[id] || !["look_selected_", "accessory_", "effect_", "look_previewed_"].some((p) => `${p}${id}` in custom)) continue;
    const pick = (v: unknown) => (v === 1 || v === 2 ? v : 0);
    const previews = Array.isArray(custom[`look_previewed_${id}`]) ? (custom[`look_previewed_${id}`] as unknown[]).map(Number).filter((v) => v === 0 || v === 1 || v === 2) : [];
    styles[id] = { look: pick(custom[`look_selected_${id}`]), accessory: pick(custom[`accessory_${id}`]), effect: pick(custom[`effect_${id}`]), previews };
    styled = true;
  }
  if (styled) out["mm.avatarStyle"] = styles;

  // ----- Premium -----
  const premium = { ...((current["mm.premium"] as Record<string, unknown>) ?? {}) };
  if (f("premium_prefs").is_premium === true && !premium.lifetime) {
    premium.lifetime = now;
    out["mm.premium"] = premium;
  }

  // ----- Lessons -----
  const learn = current["mm.learn"] as { last?: string; lessons?: Record<string, Record<string, unknown>> } | undefined;
  const lessons: Record<string, Record<string, unknown>> = { ...(learn?.lessons ?? {}) };
  const kotlin: Record<string, { done: boolean; best: number; runs: number; reviewAt: number; cleanStreak: number; started: boolean; last?: Record<string, number> }> = {};
  const lesson = (id: string) => (kotlin[id] ??= { done: false, best: 0, runs: 0, reviewAt: 0, cleanStreak: 0, started: false });
  const p2 = f("p2_learning_pilot_v1");
  for (const [key, value] of Object.entries(p2)) {
    const m = key.match(/^(done|best|runs|review_due|clean_streak|phase)_(.+)$/);
    if (!m) continue;
    const l = lesson(m[2]);
    if (m[1] === "done") l.done ||= value === true;
    else if (m[1] === "best") l.best = Math.max(l.best, num(value));
    else if (m[1] === "runs") l.runs = Math.max(l.runs, num(value));
    else if (m[1] === "review_due") l.reviewAt = Math.max(l.reviewAt, num(value));
    else if (m[1] === "clean_streak") l.cleanStreak = num(value);
    else if (m[1] === "phase") l.started ||= num(value) > 0;
  }
  for (const [id, l] of Object.entries(kotlin)) {
    if (!l.done) continue;
    const completedAt = num(p2[`last_completed_${id}`]);
    l.last = { wrong: num(p2[`last_wrong_${id}`]), hints: num(p2[`last_hints_${id}`]), conceptErrors: num(p2[`last_concept_errors_${id}`]), days: completedAt && l.reviewAt > completedAt ? Math.round((l.reviewAt - completedAt) / DAY) : 1 };
  }
  for (const [key, value] of Object.entries(f("p3_learning_analytics_v1"))) {
    const m = key.match(/^grade_\d_lesson_(.+)_(done|best|sessions|review_due)$/);
    if (!m) continue;
    const l = lesson(m[1]);
    if (m[2] === "done") l.done ||= value === true;
    else if (m[2] === "best") l.best = Math.max(l.best, num(value));
    else if (m[2] === "sessions") l.runs = Math.max(l.runs, num(value));
    else l.reviewAt = Math.max(l.reviewAt, num(value));
  }
  const grandfathered = f("o6_learning_access_v1").legacy_completed;
  if (Array.isArray(grandfathered)) for (const id of grandfathered) lesson(String(id)).done = true;
  let learned = false;
  for (const [id, l] of Object.entries(kotlin)) {
    if (!l.done && !l.started) continue;
    const before = lessons[id];
    if (before?.done) continue;
    // A lesson started in Kotlin stays open without Premium (lib/learn/access.ts): a record without a run says so.
    lessons[id] = {
      ...before,
      done: l.done,
      best: Math.max(num(before?.best), Math.min(100, l.best)),
      runs: Math.max(num(before?.runs), l.runs, l.done ? 1 : 0),
      cleanStreak: l.cleanStreak,
      ...(l.reviewAt > 0 ? { reviewAt: l.reviewAt } : {}),
      ...(l.last ? { last: l.last } : {}),
    };
    learned = true;
  }
  const lastLesson = typeof p2.last_lesson_id === "string" ? p2.last_lesson_id : undefined;
  if (learned || (lastLesson && !learn?.last)) out["mm.learn"] = { ...(learn ?? {}), lessons, ...(learn?.last ? {} : lastLesson ? { last: lastLesson } : {}) };

  // ----- Settings -----
  const audio = f("audio_settings");
  if (Object.keys(audio).length > 0 && current["mm.audio"] == null) {
    const level = (v: unknown, d: number) => (typeof v === "number" && Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : d);
    out["mm.audio"] = {
      music: audio.music_enabled !== false,
      effects: audio.sound_enabled !== false,
      musicVolume: level(audio.music_volume_v2, 0.28),
      effectsVolume: level(audio.effects_volume_v2, 0.76),
      vibration: true,
    };
  }
  const settings = f("matematik_macerasi_ayarlar");
  const reminder = f("notification_prefs");
  if (current["mm.reminders"] == null && ("notifications_enabled" in settings || "reminder_hour" in reminder)) {
    const hour = num(reminder.reminder_hour) || 19;
    out["mm.reminders"] = { on: settings.notifications_enabled !== false, hour: REMINDER_HOURS.includes(hour) ? hour : hour < 16 ? 16 : hour > 20 ? 20 : 19 };
  }

  // ----- What was found, and a premium code's licence for later -----
  const codes = f("premium_code_prefs");
  const license = f("cf_premium_license_v1").signed_license;
  const note: LegacyNote = { at: now, found };
  if (typeof license === "string" || typeof codes.activated_code === "string" || codes.is_code_premium === true) {
    note.code = {
      ...(typeof codes.activated_code === "string" ? { activated: codes.activated_code } : {}),
      ...(typeof license === "string" ? { license } : {}),
      ...(codes.is_code_premium === true ? { codePremium: true } : {}),
      ...(typeof f("device_prefs").unique_device_id === "string" ? { device: f("device_prefs").unique_device_id as string } : {}),
    };
  }
  out["mm.legacy"] = note;
  return out;
}

/** The `mm.*` keys `fromKotlin` reads from the new app before it merges. */
export const LEGACY_READS = [
  "mm.stars",
  "mm.wallet",
  "mm.name",
  "mm.grade",
  "mm.avatar",
  "mm.avatarStyle",
  "mm.premium",
  "mm.learn",
  "mm.audio",
  "mm.reminders",
  ...["space", "balloon", "maze", "market", "operations", "fractions", "time", "pattern", "geometry", "forest", "hunt", "hunt.beach", "hunt.temple"].map((g) => `mm.${g}.records`),
];
