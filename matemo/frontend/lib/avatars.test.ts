import { describe, expect, test } from "bun:test";
import tr from "../locales/tr";
import { AVATARS, balance, buy, EMPTY_WALLET, owns, readWallet } from "./avatars";
import { runSeconds } from "./game-store";

describe("avatar gallery", () => {
  test("every avatar has a picture name and a line", () => {
    for (const { id } of AVATARS) {
      expect(tr[`avatar.${id}.name` as keyof typeof tr]).toBeDefined();
      expect(tr[`avatar.${id}.line` as keyof typeof tr]).toBeDefined();
    }
  });

  test("the first is owned; the rest are bought with stars, once", () => {
    expect(owns(EMPTY_WALLET, 1)).toBe(true);
    expect(owns(EMPTY_WALLET, 2)).toBe(false);
    expect(buy(EMPTY_WALLET, 2, 9)).toBeNull();
    const after = buy(EMPTY_WALLET, 2, 25)!;
    expect(after).toEqual({ owned: [1, 2], spent: 10 });
    expect(balance(after, 25)).toBe(15);
    expect(buy(after, 2, 100)).toBeNull();
    expect(buy(after, 3, 24)).toBeNull();
    expect(buy(after, 3, 25)).toEqual({ owned: [1, 2, 3], spent: 25 });
    expect(buy(after, 99, 1000)).toBeNull();
    expect(buy(EMPTY_WALLET, 1, 0)).toBeNull();
  });

  test("a broken stored wallet reads as a fresh one", () => {
    expect(readWallet(null)).toEqual(EMPTY_WALLET);
    expect(readWallet({ owned: "x", spent: 3 })).toEqual(EMPTY_WALLET);
    expect(readWallet({ owned: [2], spent: -1 })).toEqual(EMPTY_WALLET);
    expect(readWallet({ owned: [2, 77], spent: 10 })).toEqual({ owned: [1, 2], spent: 10 });
  });

  test("a run's time is capped at half an hour", () => {
    expect(runSeconds(1000, 61_000)).toBe(60);
    expect(runSeconds(0, 10 * 60 * 60 * 1000)).toBe(1800);
    expect(runSeconds(5000, 1000)).toBe(0);
  });
});
