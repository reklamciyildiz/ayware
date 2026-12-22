import { describe, expect, test } from "bun:test";
import { balance, readWallet } from "./avatars";
import { BALLOON_BOARD } from "./balloon/board";
import { HUNT_BOARD, upgradeRecords as upgradeHunt } from "./hunt/store";
import { fromKotlin, BALLOON_REALMS, MAZE_REGIONS, OPS_KOTLIN, SPACE_PLANETS, type LegacyFiles, type LegacyNote } from "./legacy";
import { MAZE_BOARD } from "./maze/board";
import { LEVELS, MODES } from "./operations/engine";
import { SPACE_BOARD } from "./space/board";
import { TIME_BOARD, upgradeRecords as upgradeTime } from "./time/store";

const NOW = Date.UTC(2026, 11, 7, 12);
const DAY = 86_400_000;

/** A child a while into the Kotlin app: third grade, some games, two avatars bought, a lesson done. */
const KOTLIN: LegacyFiles = {
  star_manager_prefs: {
    display_stars: 21,
    total_stars: 46,
    game_stars_SpaceMathAdventureActivity_Level_1: 3,
    game_stars_SpaceMathAdventureActivity_Level_2: 2,
    game_stars_BalloonPopGameActivity_level_1: 1,
    game_stars_MathMazeGameActivity_0: 3,
    game_stars_addition_game_1: 2,
    game_stars_addition_game_level_1: 3,
    game_stars_time_tower_first_complete_v1: 3,
  },
  game_progress: { display_stars: 21, total_stars: 40, game_stars_SpaceMathAdventureActivity_Level_2: 1 },
  user_prefs: { user_name: "  Ece  ", user_class: "3. Sınıf" },
  avatar_prefs: { current_avatar_id: 3, unlocked_avatar_ids: ["1", "2", "3"] },
  avatar3_customization_v1: { look_selected_3: 1, accessory_3: 2, look_previewed_3: ["1", "2"] },
  premium_prefs: { is_premium: true },
  daily_premium_bonus: { last_bonus_date: "2026-12-07", total_bonus_received: 10 },
  space_expedition_v2: { planet_0_stars: 2, planet_0_runs: 4, planet_0_score: 900, planet_1_runs: 1 },
  balloon_adventure_free_checkpoint_v1: { realm_0_stars: 2, realm_0_completed: 2 },
  math_maze_adventure_v2: { region_0_best_stars: 2, region_0_completed: 3 },
  time_tower_v1: { completed: 2, best_clean: 21 },
  sayi_avi_2_preferences: { mission_1_completed: true, mission_1_total_completions: 1 },
  p2_learning_pilot_v1: {
    last_lesson_id: "g3_story_two_step",
    done_g3_place_value: true,
    best_g3_place_value: 88,
    runs_g3_place_value: 2,
    clean_streak_g3_place_value: 1,
    last_completed_g3_place_value: NOW - 2 * DAY,
    review_due_g3_place_value: NOW + 5 * DAY,
    last_wrong_g3_place_value: 1,
    phase_g3_story_two_step: 1,
  },
  o6_learning_access_v1: { captured: true, legacy_completed: ["add_20"] },
  audio_settings: { music_enabled: false, sound_enabled: true, music_volume_v2: 0.4, effects_volume_v2: 0.5 },
  matematik_macerasi_ayarlar: { notifications_enabled: true },
  notification_prefs: { reminder_hour: 21 },
  cf_premium_license_v1: { signed_license: "a.b.c" },
  device_prefs: { unique_device_id: "dev-1" },
};

describe("legacy: Kotlin's saved data", () => {
  test("Kotlin's place order is the boards'", () => {
    expect(SPACE_BOARD.places).toEqual([...SPACE_PLANETS]);
    expect(BALLOON_BOARD.places).toEqual([...BALLOON_REALMS]);
    expect(MAZE_BOARD.places).toEqual([...MAZE_REGIONS]);
    expect(LEVELS.length).toBe(5);
    for (const mode of Object.keys(OPS_KOTLIN)) expect(MODES).toContain(mode as (typeof MODES)[number]);
  });

  const out = fromKotlin(KOTLIN, {}, NOW);

  test("profile, avatar and its look", () => {
    expect(out["mm.name"]).toBe("Ece");
    expect(out["mm.grade"]).toBe(3);
    expect(out["mm.avatar"]).toBe(3);
    expect(out["mm.avatarStyle"]).toEqual({ 3: { look: 1, accessory: 2, effect: 0, previews: [1, 2] } });
  });

  test("best stars per place, on the first difficulty", () => {
    const space = out["mm.space.records"] as Record<string, { bestStars: number; runs: number; bestScore: number }>;
    expect(space["terra.0"]).toMatchObject({ bestStars: 3, runs: 4, bestScore: 900 });
    expect(space["aqua.0"]).toMatchObject({ bestStars: 2, runs: 1 });
    expect(space["pyra.0"]).toBeUndefined();
    expect((out["mm.balloon.records"] as Record<string, { bestStars: number }>)["sun.0"].bestStars).toBe(2);
    expect((out["mm.maze.records"] as Record<string, { bestStars: number }>)["meadow.0"].bestStars).toBe(3);
    // Both spellings of Kotlin's operations key: the better one.
    expect((out["mm.operations.records"] as Record<string, { bestStars: number }>)["add-0"].bestStars).toBe(3);
  });

  test("a whole-game round spreads over the places through the store's upgrade", () => {
    const time = upgradeTime(out["mm.time.records"] as never);
    // 21 clean of 25: three stars on each world.
    expect(TIME_BOARD.places.map((w) => time[`${w}.0`]?.bestStars)).toEqual([3, 3, 3, 3, 3]);
    expect((out["mm.hunt.beach.records"] as Record<string, unknown>)["beach-0"]).toBeDefined();
    expect(out["mm.hunt.records"]).toBeUndefined();
    const hunt = upgradeHunt({ "level-0": { runs: 1, bestStars: 1, bestScore: 0, lastSeed: 0 } });
    expect(HUNT_BOARD.places.every((p) => hunt[`${p}.0`]?.bestStars === 1)).toBe(true);
  });

  test("the balance is what the child saw in Kotlin", () => {
    const wallet = readWallet(out["mm.wallet"]);
    const earned = Object.values(out["mm.stars"] as Record<string, number>).reduce((a, b) => a + b, 0);
    expect(balance(wallet, earned)).toBe(21);
    expect(wallet.owned).toEqual([1, 2, 3]);
    // Today's Premium bonus was given in Kotlin: not again today.
    expect(wallet.bonusDay).toBe("2026-12-7");
  });

  test("a balance above the stars earned comes as a bonus", () => {
    const rich = fromKotlin({ star_manager_prefs: { display_stars: 300, game_stars_BalloonPopGameActivity_level_1: 2 } }, {}, NOW);
    expect(balance(readWallet(rich["mm.wallet"]), 2)).toBe(300);
  });

  test("lessons: done, review day, started ones stay open, the grandfathered ones", () => {
    const learn = out["mm.learn"] as { last?: string; lessons: Record<string, Record<string, unknown>> };
    expect(learn.last).toBe("g3_story_two_step");
    expect(learn.lessons.g3_place_value).toMatchObject({ done: true, best: 88, runs: 2, reviewAt: NOW + 5 * DAY, last: { wrong: 1, days: 7 } });
    expect(learn.lessons.g3_story_two_step).toMatchObject({ done: false });
    expect(learn.lessons.add_20).toMatchObject({ done: true });
  });

  test("Premium, settings and the code licence kept aside", () => {
    expect((out["mm.premium"] as { lifetime: number }).lifetime).toBe(NOW);
    expect(out["mm.audio"]).toMatchObject({ music: false, effects: true, musicVolume: 0.4, effectsVolume: 0.5 });
    expect(out["mm.reminders"]).toEqual({ on: true, hour: 20 });
    const note = out["mm.legacy"] as LegacyNote;
    expect(note).toMatchObject({ found: true, code: { license: "a.b.c", device: "dev-1" } });
  });

  test("nothing in the new app is lowered", () => {
    const current = {
      "mm.name": "Deniz",
      "mm.grade": 5,
      "mm.space.records": { "terra.0": { runs: 9, bestStars: 3, bestScore: 1200, lastSeed: 7 } },
      "mm.stars": { SpaceMathAdventureActivity_Level_1: 3, "daily.2026-12-6": 4 },
      "mm.wallet": { owned: [1, 5], spent: 0 },
    };
    const merged = fromKotlin(KOTLIN, current, NOW);
    expect(merged["mm.name"]).toBeUndefined();
    expect(merged["mm.grade"]).toBeUndefined();
    expect((merged["mm.space.records"] as Record<string, { runs: number; bestScore: number }>)["terra.0"]).toMatchObject({ runs: 9, bestScore: 1200 });
    const wallet = readWallet(merged["mm.wallet"]);
    expect(wallet.owned).toEqual([1, 2, 3, 5]);
    const earned = Object.values(merged["mm.stars"] as Record<string, number>).reduce((a, b) => a + b, 0);
    // The new app showed more than Kotlin's 21: that stays.
    expect(balance(wallet, earned)).toBe(Math.max(21, 3 + 4));
  });

  test("a fresh install finds nothing and writes only the note", () => {
    const fresh = fromKotlin({}, {}, NOW);
    expect(Object.keys(fresh)).toEqual(["mm.legacy"]);
    expect(fresh["mm.legacy"]).toEqual({ at: NOW, found: false });
  });
});
