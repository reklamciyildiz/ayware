import { describe, expect, test } from "bun:test";
import { quickOrder } from "./quick";

const IDS = ["operations", "balloon", "hunt", "forest", "space", "maze", "market", "fractions", "pattern", "time", "geometry"];
const GAMES = IDS.map((id) => ({ id }));
const order = (grade: number | null) => quickOrder(GAMES, grade).map((g) => g.id);

describe("quick access order", () => {
  test("every game stays, once", () => {
    for (const grade of [null, 1, 2, 3, 4, 5, 8]) expect([...order(grade)].sort()).toEqual([...IDS].sort());
  });

  test("no grade yet: the usual order", () => {
    expect(order(null)).toEqual(IDS);
  });

  test("the grade's games first", () => {
    expect(order(1).slice(0, 4)).toEqual(["operations", "time", "pattern", "geometry"]);
    expect(order(2)[0]).toBe("hunt");
    expect(order(4)[0]).toBe("fractions");
    expect(order(7)[0]).toBe("pattern");
  });

  test("every game is made for every grade: after the grade's own, the usual order", () => {
    expect(order(1).slice(4)).toEqual(IDS.filter((id) => !["operations", "time", "pattern", "geometry"].includes(id)));
    expect(order(6)).toEqual(["pattern", "fractions", "time", "geometry", "operations", "balloon", "hunt", "forest", "space", "maze", "market"]);
    expect(order(2).indexOf("forest")).toBe(1);
  });

  test("a grade change changes the order", () => {
    expect(order(1)).not.toEqual(order(5));
  });
});
