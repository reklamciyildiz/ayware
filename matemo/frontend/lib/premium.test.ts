import { describe, expect, test } from "bun:test";
import { buy, EMPTY_WALLET, readWallet, withBonus } from "./avatars";
import { topicsFor } from "./learn/catalog";
import { nextLesson } from "./learn/progress";
import { avatarNeedsPremium, freeLessons, hasPremium, lessonOpen, mazeRoundsLeft, shopNeedsPremium, tierNeedsPremium, today } from "./premium";

const DAY = 24 * 60 * 60 * 1000;

describe("premium", () => {
  test("Orta and Zor need Premium in the Kotlin app's games, Temel never", () => {
    for (const game of ["fractions", "time", "pattern", "operations", "geometry", "balloon", "space", "hunt"]) {
      expect(tierNeedsPremium(game, 0)).toBe(false);
      expect(tierNeedsPremium(game, 1)).toBe(true);
      expect(tierNeedsPremium(game, 2)).toBe(true);
    }
    for (const game of ["forest", "maze", "market"]) expect(tierNeedsPremium(game, 2)).toBe(false);
    expect(tierNeedsPremium("operations", 4)).toBe(true);
  });

  test("the first three shops and the first six characters are free", () => {
    expect([0, 1, 2].map(shopNeedsPremium)).toEqual([false, false, false]);
    expect(shopNeedsPremium(3)).toBe(true);
    expect(shopNeedsPremium(9)).toBe(true);
    expect(avatarNeedsPremium(6)).toBe(false);
    expect(avatarNeedsPremium(7)).toBe(true);
  });

  test("two free lessons a grade, from two areas, none of them review", () => {
    for (let grade = 1; grade <= 8; grade++) {
      const free = [...freeLessons(grade)];
      expect(free.length).toBe(2);
      const areas = free.map((id) => topicsFor(grade).find((topic) => topic.area !== "review" && topic.lessons.includes(id))!.area);
      expect(areas[0]).not.toBe(areas[1]);
    }
  });

  test("a started lesson stays open; others need Premium", () => {
    const locked = topicsFor(3)
      .flatMap((topic) => topic.lessons)
      .find((id) => !freeLessons(3).has(id))!;
    expect(lessonOpen(3, locked, false, false)).toBe(false);
    expect(lessonOpen(3, locked, false, true)).toBe(true);
    expect(lessonOpen(3, locked, true, false)).toBe(true);
  });

  test("the next lesson skips the locked ones", () => {
    const open = (id: string) => freeLessons(2).has(id);
    const next = nextLesson({ lessons: {} }, 2, open)!;
    expect(freeLessons(2).has(next)).toBe(true);
  });

  test("lifetime stays; a subscription lasts a week without Play", () => {
    const now = 100 * DAY;
    expect(hasPremium({}, now)).toBe(false);
    expect(hasPremium({ lifetime: 1 }, now)).toBe(true);
    expect(hasPremium({ subscription: { checked: now - 6 * DAY } }, now)).toBe(true);
    expect(hasPremium({ subscription: { checked: now - 8 * DAY } }, now)).toBe(false);
  });

  test("the backend's Premium lasts a week offline and never past its end; its no doesn't close the device's own", () => {
    const now = 100 * DAY;
    expect(hasPremium({ server: { active: true, until: null, checked: now - 6 * DAY } }, now)).toBe(true);
    expect(hasPremium({ server: { active: true, until: null, checked: now - 8 * DAY } }, now)).toBe(false);
    expect(hasPremium({ server: { active: true, until: now + DAY, checked: now } }, now)).toBe(true);
    expect(hasPremium({ server: { active: true, until: now - 1, checked: now } }, now)).toBe(false);
    expect(hasPremium({ server: { active: false, until: null, checked: now } }, now)).toBe(false);
    expect(hasPremium({ lifetime: 1, server: { active: false, until: null, checked: now } }, now)).toBe(true);
  });

  test("five Labirent rounds a day, a new day starts again", () => {
    const now = new Date(2026, 11, 7, 12).getTime();
    expect(mazeRoundsLeft(null, now)).toBe(5);
    expect(mazeRoundsLeft({ day: today(now), rounds: 3 }, now)).toBe(2);
    expect(mazeRoundsLeft({ day: today(now), rounds: 9 }, now)).toBe(0);
    expect(mazeRoundsLeft({ day: today(now - DAY), rounds: 5 }, now)).toBe(5);
  });

  test("a Premium character needs Premium; the daily bonus is given once a day", () => {
    expect(buy(EMPTY_WALLET, 7, 100, false)).toBeNull();
    expect(buy(EMPTY_WALLET, 7, 100, true)?.owned).toEqual([1, 7]);
    const given = withBonus(EMPTY_WALLET, "2026-12-7", 5)!;
    expect(given.bonus).toBe(5);
    expect(withBonus(given, "2026-12-7", 5)).toBeNull();
    expect(readWallet(given)).toEqual(given);
  });
});
