import { describe, expect, test } from "bun:test";
import tr from "../../locales/tr";
import { accepts, buy, capacity, freshStall, isValidStall, MAX_LEVEL, prices, sell, STALL_ITEMS, upgrade, upgradePrice, START_WALLET } from "./stall";

describe("Kendi Tezgâhın", () => {
  test("Kotlin's six products, every one named; a fresh stall has 150 TL at level 1", () => {
    expect(STALL_ITEMS.length).toBe(6);
    for (const x of STALL_ITEMS) {
      expect(tr[`market.item.${x.item}` as keyof typeof tr]).toBeDefined();
      expect(x.wholesale + 200).toBeLessThan(x.fair);
    }
    const s = freshStall();
    expect(s.wallet).toBe(START_WALLET);
    expect(START_WALLET).toBe(15000);
    expect(capacity(s)).toBe(4);
    expect(upgradePrice(s)).toBe(4000);
    expect(isValidStall(s)).toBe(true);
  });

  test("buying costs the wholesale price, up to the stall's capacity and the money in the till", () => {
    let s = freshStall();
    for (let i = 0; i < 4; i++) s = buy(s, 0);
    expect(s.stock[0]).toBe(4);
    expect(s.wallet).toBe(15000 - 4 * 1200);
    expect(s.purchases).toBe(4);
    expect(buy(s, 0)).toBe(s);
    const poor = { ...freshStall(), wallet: 700 };
    expect(buy(poor, 5)).toBe(poor);
  });

  test("three prices; the customer takes the first two, not the dearest; profit is price minus cost", () => {
    expect(prices(0)).toEqual([1400, 1700, 2000]);
    expect(accepts(0, 1700)).toBe(true);
    expect(accepts(0, 2000)).toBe(false);
    let s = buy(freshStall(), 0);
    expect(sell(s, 0, 2000)).toBe(s);
    expect(sell(s, 0, 1500)).toBe(s);
    expect(sell(s, 1, 1400)).toBe(s);
    s = sell(s, 0, 1700);
    expect(s.stock[0]).toBe(0);
    expect(s.wallet).toBe(15000 - 1200 + 1700);
    expect(s.sales).toBe(1);
    expect(s.earned).toBe(1700);
    expect(s.profit).toBe(500);
    expect(sell(s, 0, 1700)).toBe(s);
  });

  test("growing the stall: 40 TL × level, two more of each product, at most level 5", () => {
    let s = { ...freshStall(), wallet: 100000 };
    s = upgrade(s);
    expect(s.level).toBe(2);
    expect(s.wallet).toBe(96000);
    expect(capacity(s)).toBe(6);
    while (s.level < MAX_LEVEL) s = upgrade(s);
    expect(s.wallet).toBe(100000 - 4000 * (1 + 2 + 3 + 4));
    expect(capacity(s)).toBe(12);
    expect(upgrade(s)).toBe(s);
    const poor = { ...freshStall(), wallet: 3999 };
    expect(upgrade(poor)).toBe(poor);
  });

  test("a broken save is refused", () => {
    expect(isValidStall(null)).toBe(false);
    expect(isValidStall({ ...freshStall(), level: 6 })).toBe(false);
    expect(isValidStall({ ...freshStall(), stock: [5, 0, 0, 0, 0, 0] })).toBe(false);
    expect(isValidStall({ ...freshStall(), stock: [0, 0] })).toBe(false);
    expect(isValidStall({ ...freshStall(), wallet: -1 })).toBe(false);
    expect(isValidStall({ ...freshStall(), wallet: 12.5 })).toBe(false);
  });
});
