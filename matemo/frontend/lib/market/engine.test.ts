import { describe, expect, test } from "bun:test";
import tr from "../../locales/tr";
import { ENDLESS_LIVES } from "../board";
import { bonusFor } from "./content";
import {
  basketTotal,
  begin,
  beginEndless,
  beginTour,
  CATALOG,
  checkBasket,
  choose,
  decisionsOf,
  gameGrade,
  hint,
  isValid,
  money,
  mostOf,
  rightDecisions,
  sceneOf,
  sceneOfRun,
  score,
  setQuantity,
  SHOPS,
  stars,
  type MarketRun,
  type Scene,
  type Text,
} from "./engine";
import { createRandom } from "../random";
import { say, sayLabel } from "./store";

/** Fills the basket from the list, then answers every task (with `slips` wrong answers on the first ones). */
function play(run: MarketRun, slips = 0) {
  const scene = sceneOfRun(run);
  let r = run;
  for (const line of scene.needed) for (let q = 0; q < line.quantity; q++) r = setQuantity(r, line.product, 1);
  r = checkBasket(r, scene);
  while (!r.completed) {
    const [choices, right] = current(r, scene);
    if (slips > 0) {
      r = choose(r, scene, choices.find((c) => c !== right)!);
      slips--;
    }
    r = choose(r, scene, right);
  }
  return r;
}

/** The values a task takes and its right one: amounts in kuruş at the till, the choice's place in the extra question. */
function current(run: MarketRun, scene: Scene): [number[], number] {
  if (run.phase === "total") return [scene.totalChoices, scene.total];
  if (run.phase === "change") return [scene.changeChoices, scene.paid - scene.total];
  return [scene.bonus.choices.map((_, i) => i), scene.bonus.right];
}

describe("market engine", () => {
  test("the catalogue: ten shops of twelve, every product and unit named", () => {
    expect(SHOPS.length).toBe(10);
    for (const shop of SHOPS) {
      expect(CATALOG[shop].length).toBe(12);
      expect(tr[`market.shop.${shop}` as keyof typeof tr]).toBeDefined();
      for (const x of CATALOG[shop]) expect(tr[`market.item.${x.id}` as keyof typeof tr]).toBeDefined();
    }
  });

  test("every shop and level: a list from the shelf, a budget above it, real banknotes, four options with the answer", () => {
    for (let shop = 0; shop < SHOPS.length; shop++) {
      for (const d of [0, 1, 2] as const) {
        for (let seed = 1; seed <= 40; seed++) {
          const s = sceneOf(seed * 7919, shop, d);
          expect(s.shelf.length).toBe(6);
          expect(new Set(s.shelf.map((p) => p.item)).size).toBe(6);
          expect(s.needed.length).toBe(d + 2);
          expect(new Set(s.needed.map((l) => l.product)).size).toBe(s.needed.length);
          for (const l of s.needed) expect(l.quantity).toBe(d === 0 ? 1 : l.quantity);
          expect(s.needed.every((l) => l.quantity >= 1 && l.quantity <= 2)).toBe(true);
          expect(s.budget).toBe(s.total + [1500, 3000, 7000][d]);
          expect(s.paid % s.note).toBe(0);
          expect(s.paid).toBeGreaterThan(s.total);
          expect(s.paid - s.total).toBeLessThanOrEqual(s.note);
          for (const [choices, right] of [
            [s.totalChoices, s.total],
            [s.changeChoices, s.paid - s.total],
          ] as const) {
            expect(choices.length).toBe(4);
            expect(new Set(choices).size).toBe(4);
            expect(choices).toContain(right);
            expect(choices.every((c) => Number.isInteger(c) && c >= 0)).toBe(true);
          }
          const labels = s.bonus.choices.map(sayLabel);
          expect(labels.length).toBe(4);
          expect(new Set(labels).size).toBe(4);
          expect(s.bonus.right).toBeGreaterThanOrEqual(0);
          expect(s.bonus.right).toBeLessThan(4);
          expect(tr[`market.${s.bonus.prompt.key}` as keyof typeof tr]).toBeDefined();
        }
      }
    }
  });

  test("the same seed gives the same shop", () => {
    expect(sceneOf(42, 3, 1)).toEqual(sceneOf(42, 3, 1));
    expect(sceneOf(42, 3, 1)).not.toEqual(sceneOf(43, 3, 1));
  });

  test("Kotlin's extra questions", () => {
    const answer = (s: Scene) => sayLabel(s.bonus.choices[s.bonus.right]);
    const fruit = sceneOf(5, 0, 1);
    expect(answer(fruit)).toBe(money(fruit.shelf[0].price / 2));
    expect(answer(sceneOf(5, 1, 2))).toBe(money(2550));
    expect(answer(sceneOf(5, 2, 2))).toBe(money(30000 - 18550));
    const pens = sceneOf(5, 3, 2);
    expect(answer(pens)).toBe(money(pens.shelf[0].price - pens.shelf[0].price / 10));
    const cafe = sceneOf(5, 8, 0);
    expect(answer(cafe)).toBe(money(cafe.shelf[0].price + cafe.shelf[1].price));
    expect(answer(sceneOf(5, 9, 1))).toBe(money(800));
  });

  test("a clean shop is three stars; slips and hints cost them", () => {
    const clean = play(begin(1234, 4, 1));
    expect(clean.completed).toBe(true);
    expect(clean.perfect).toBe(4);
    expect(stars(clean)).toBe(3);
    expect(score(clean)).toBe(100);
    expect(isValid(clean)).toBe(true);

    const one = play(begin(1234, 4, 1), 1);
    expect(one.errors).toBe(1);
    expect(stars(one)).toBe(2);

    const two = play(begin(1234, 4, 1), 2);
    expect(stars(two)).toBe(1);
    expect(score(two)).toBe(50);

    const hinted = play(hint(begin(99, 6, 0)));
    expect(hinted.hints).toBe(1);
    expect(hinted.perfect).toBe(3);
    expect(stars(hinted)).toBe(2);
  });

  test("the extra question is answered by place: a place outside the choices changes nothing", () => {
    let run = begin(1234, 4, 1);
    const scene = sceneOfRun(run);
    for (const line of scene.needed) for (let q = 0; q < line.quantity; q++) run = setQuantity(run, line.product, 1);
    run = checkBasket(run, scene);
    run = choose(run, scene, scene.total);
    run = choose(run, scene, scene.paid - scene.total);
    expect(run.phase).toBe("bonus");
    expect(choose(run, scene, 4)).toBe(run);
    expect(choose(run, scene, -1)).toBe(run);
    expect(choose(run, scene, 0.5)).toBe(run);
    expect(choose(run, scene, scene.bonus.right).completed).toBe(true);
  });

  test("a wrong basket stays in the shop; an extra product or a missing one is wrong", () => {
    const run = begin(77, 2, 2);
    const scene = sceneOfRun(run);
    expect(checkBasket(run, scene)).toBe(run);
    const extra = scene.shelf.findIndex((_, i) => !scene.needed.some((l) => l.product === i));
    let r = setQuantity(run, extra, 1);
    r = checkBasket(r, scene);
    expect(r.phase).toBe("shop");
    expect(r.errors).toBe(1);
    expect(setQuantity(setQuantity(setQuantity(setQuantity(run, 0, 1), 0, 1), 0, 1), 0, 1).basket[0]).toBe(3);
    expect(setQuantity(run, 0, -1)).toBe(run);
  });

  test("a saved run is checked; a broken one is refused", () => {
    const run = begin(31, 7, 0);
    expect(isValid(run)).toBe(true);
    expect(isValid({ ...run, phase: "change" })).toBe(false);
    expect(isValid({ ...run, shop: 10 })).toBe(false);
    expect(isValid({ ...run, basket: [4, 0, 0, 0, 0, 0] })).toBe(false);
    expect(isValid(null)).toBe(false);
  });

  test("money reads as TL", () => {
    expect(money(1800)).toBe("18 TL");
    expect(money(5450)).toBe("54,50 TL");
    expect(money(5)).toBe("0,05 TL");
    expect(money(125000)).toBe("1250 TL");
  });
});

describe("endless trip", () => {
  /** One shop of an endless trip, every decision right. */
  function shopThrough(run: MarketRun) {
    const scene = sceneOfRun(run);
    let r = run;
    for (const line of scene.needed) for (let q = 0; q < line.quantity; q++) r = setQuantity(r, line.product, 1);
    r = checkBasket(r, scene);
    const visits = r.visits;
    while (r.visits === visits) r = choose(r, scene, current(r, scene)[1]);
    return r;
  }

  test("after a shop's last question the next shop opens, with a new shelf; right decisions add up", () => {
    let run = beginEndless(42, 2);
    for (let i = 0; i < SHOPS.length + 2; i++) {
      run = shopThrough(run);
      expect(run.completed).toBe(false);
      expect(run.visits).toBe(i + 1);
      expect(run.shop).toBe((i + 1) % SHOPS.length);
      expect(run.phase).toBe("shop");
      expect(run.basket.every((q) => q === 0)).toBe(true);
      expect(isValid(run)).toBe(true);
    }
    expect(rightDecisions(run)).toBe((SHOPS.length + 2) * 4);
    expect(score(run)).toBe((SHOPS.length + 2) * 4);
    expect(sceneOfRun({ ...run, visits: 0, shop: 2 })).not.toEqual(sceneOfRun(run));
  });

  test("a wrong decision costs a life, the last one ends the trip; no stars", () => {
    let run = shopThrough(beginEndless(7, 0));
    const scene = sceneOfRun(run);
    run = setQuantity(run, scene.needed[0].product, 1);
    run = setQuantity(run, scene.needed[0].product, 1);
    run = setQuantity(run, scene.needed[0].product, 1);
    for (let i = 0; i < ENDLESS_LIVES; i++) {
      run = checkBasket(run, scene);
      expect(run.lives).toBe(ENDLESS_LIVES - i - 1);
    }
    expect(run.completed).toBe(true);
    expect(isValid(run)).toBe(true);
    expect(stars(run)).toBe(0);
    expect(score(run)).toBe(4);
    expect(checkBasket(run, scene)).toBe(run);
  });

  test("a normal run is not read as endless", () => {
    expect(isValid({ ...beginEndless(9, 0), shop: 4 })).toBe(false);
    expect(isValid({ ...begin(9, 0, 0), endless: false })).toBe(false);
  });

  test("an endless trip keeps the grade from shop to shop", () => {
    let run = beginEndless(42, 1, 6);
    for (let i = 0; i < 4; i++) {
      run = shopThrough(run);
      expect(run.grade).toBe(6);
      expect(run.v).toBe(2);
      expect(isValid(run)).toBe(true);
    }
  });
});

describe("tour", () => {
  /** A tour's shops one after another, the first `slips` decisions answered wrong once. */
  function tourThrough(run: MarketRun, slips = 0) {
    let r = run;
    while (!r.completed) {
      const shop = r.shop;
      const scene = sceneOfRun(r);
      for (const line of scene.needed) for (let q = 0; q < line.quantity; q++) r = setQuantity(r, line.product, 1);
      r = checkBasket(r, scene);
      while (!r.completed && r.shop === shop) {
        const [choices, right] = current(r, scene);
        if (slips > 0) {
          r = choose(r, scene, choices.find((c) => c !== right)!);
          slips--;
        }
        r = choose(r, scene, right);
      }
      expect(isValid(r)).toBe(true);
    }
    return r;
  }

  test("the shops in turn from the first; after the last one it is done (Kotlin's journey: 3, or 10 with Premium)", () => {
    for (const n of [3, 10]) {
      const run = tourThrough(beginTour(555, 1, n));
      expect(run.completed).toBe(true);
      expect(run.shop).toBe(n - 1);
      expect(run.perfect).toBe(n * 4);
      expect(decisionsOf(run)).toBe(n * 4);
      expect(stars(run)).toBe(3);
      expect(score(run)).toBe(100);
    }
  });

  test("each shop of a tour has the shelf its seed gives it", () => {
    let run = beginTour(901, 0, 3);
    const first = sceneOfRun(run);
    expect(first).toEqual(sceneOf(901, 0, 0));
    const scene = first;
    for (const line of scene.needed) for (let q = 0; q < line.quantity; q++) run = setQuantity(run, line.product, 1);
    run = checkBasket(run, scene);
    while (run.shop === 0) run = choose(run, scene, current(run, scene)[1]);
    expect(run.shop).toBe(1);
    expect(run.phase).toBe("shop");
    expect(run.basket.every((q) => q === 0)).toBe(true);
    expect(run.tour).toBe(3);
    expect(sceneOfRun(run)).toEqual(sceneOf(901, 1, 0));
  });

  test("Kotlin's stars over the whole tour: 85 % perfect → 3, 55 % → 2 (3 shops: 11 and 7 of 12)", () => {
    expect(stars(tourThrough(beginTour(77, 0, 3), 1))).toBe(3);
    expect(stars(tourThrough(beginTour(77, 0, 3), 2))).toBe(2);
    expect(stars(tourThrough(beginTour(77, 0, 3), 5))).toBe(2);
    expect(stars(tourThrough(beginTour(77, 0, 3), 6))).toBe(1);
    // Ten shops: 34 and 22 of 40.
    expect(stars(tourThrough(beginTour(77, 2, 10), 6))).toBe(3);
    expect(stars(tourThrough(beginTour(77, 2, 10), 7))).toBe(2);
    expect(stars(tourThrough(beginTour(77, 2, 10), 19))).toBe(1);
  });

  test("a saved tour is checked", () => {
    const run = beginTour(12, 0, 3);
    expect(isValid(run)).toBe(true);
    expect(isValid({ ...run, tour: 5 })).toBe(false);
    expect(isValid({ ...run, shop: 3 })).toBe(false);
    expect(isValid({ ...run, endless: true, lives: 3, visits: 0 })).toBe(false);
    expect(isValid({ ...run, perfect: 12 })).toBe(true);
    expect(isValid({ ...run, perfect: 13 })).toBe(false);
  });

  test("a tour keeps the grade through every shop, and plays to the end", () => {
    for (const g of [1, 4, 8]) {
      const run = tourThrough(beginTour(321, 2, 10, g));
      expect(run.completed).toBe(true);
      expect(run.grade).toBe(g);
      expect(stars(run)).toBe(3);
    }
  });
});

// ———————————————————————————————————————— MEB: grade × level

const GRADES = [1, 2, 3, 4, 5, 6, 7, 8];
const LEVELS = [0, 1, 2] as const;
/** Every grade, shop and level over a few seeds. */
function* scenes(seeds = 12) {
  for (const g of GRADES)
    for (let shop = 0; shop < SHOPS.length; shop++)
      for (const d of LEVELS) for (let s = 1; s <= seeds; s++) yield { g, shop, d, s, scene: sceneOf(s * 6007 + g, shop, d, g) };
}
/** Every text a scene shows, rendered. */
function texts(scene: Scene): string[] {
  const b = scene.bonus;
  const all: (Text | undefined)[] = [b.title, b.prompt, b.hint, b.explanation, scene.deal, scene.totalHint, scene.changeHint];
  return [...all.filter((x): x is Text => x !== undefined).map(say), ...b.choices.map(sayLabel)];
}

describe("market by grade (Maarif 2024)", () => {
  test("a grade is 1 to 8; a run for a grade says so and is saved as v2", () => {
    expect(gameGrade(null)).toBe(1);
    expect(gameGrade(0)).toBe(1);
    expect(gameGrade(12)).toBe(8);
    const run = begin(5, 3, 1, 5);
    expect(run.v).toBe(2);
    expect(run.grade).toBe(5);
    expect(isValid(run)).toBe(true);
    expect(isValid({ ...run, grade: 9 })).toBe(false);
    expect(isValid({ ...run, v: undefined })).toBe(false);
    expect(isValid({ ...begin(5, 3, 1), grade: 5 })).toBe(false);
    expect(sceneOfRun(run)).toEqual(sceneOf(5, 3, 1, 5));
    expect(sceneOfRun(run)).not.toEqual(sceneOf(5, 3, 1, 6));
  }, 60_000);

  test("every grade, shop and level: a fair till, four different options, the right one among them; every text complete", () => {
    for (const { g, shop, d, scene } of scenes()) {
      const where = `g${g} shop${shop} d${d}`;
      expect(scene.paid > scene.total, where).toBe(true);
      expect(scene.budget >= scene.subtotal!, where).toBe(true);
      for (const [choices, right] of [
        [scene.totalChoices, scene.total],
        [scene.changeChoices, scene.paid - scene.total],
      ] as const) {
        expect(new Set(choices).size, where).toBe(4);
        expect(choices, where).toContain(right);
        expect(choices.every((c) => Number.isInteger(c) && c > 0), where).toBe(true);
      }
      const labels = scene.bonus.choices.map(sayLabel);
      expect(new Set(labels).size, where).toBe(4);
      expect(scene.bonus.right >= 0 && scene.bonus.right < 4, where).toBe(true);
      for (const text of texts(scene)) expect(text, where).not.toMatch(/[{}]|market\.|undefined|NaN|Infinity/);
    }
  }, 60_000);

  test("the till's numbers grow with the grade: 20 TL, 100 TL, three and four digits; kuruş from grade 3, any kuruş from grade 6", () => {
    for (const { g, shop, d, scene } of scenes(20)) {
      const where = `g${g} shop${shop} d${d}`;
      const prices = scene.needed.map((l) => scene.shelf[l.product].price);
      if (g === 1) {
        expect(scene.total <= 19 * 100 && scene.budget === 2000, where).toBe(true);
        expect(prices.every((p) => p >= 200 && p <= 900 && p % 100 === 0), where).toBe(true);
      }
      if (g === 2) expect(scene.total <= 9900 && scene.budget === 10000 && prices.every((p) => p % 100 === 0), where).toBe(true);
      if (g === 3) expect(scene.total <= 99900 && prices.every((p) => p % 25 === 0) && (d > 0 || prices.every((p) => p % 100 === 0)), where).toBe(true);
      if (g === 4) expect(scene.total <= 999900, where).toBe(true);
      if (g <= 5) expect(prices.every((p) => p % 25 === 0), where).toBe(true);
      if (g <= 2) expect(scene.changeHint!.key).toBe("market.hint.change.count");
      // Half a kilo or litre is a decimal: only from grade 6.
      if (g < 6) expect(scene.shelf.every((p) => (p.step ?? 1) === 1), where).toBe(true);
      // Grade 1 counts pieces: no kilos, no litres.
      if (g === 1) expect(scene.shelf.every((p) => p.unit === "piece"), where).toBe(true);
      expect(scene.needed.every((l) => l.quantity <= mostOf(g)), where).toBe(true);
    }
  }, 60_000);

  test("grade 6 weighs half kilos; the basket counts them as halves", () => {
    let halves = 0;
    for (let s = 1; s <= 80; s++) {
      const scene = sceneOf(s, 0, 2, 6);
      const half = scene.needed.filter((l) => scene.shelf[l.product].step === 0.5);
      halves += half.length;
      let run = begin(s, 0, 2, 6);
      for (const line of scene.needed) for (let q = 0; q < line.quantity; q++) run = setQuantity(run, line.product, 1);
      expect(basketTotal(run, scene)).toBe(scene.subtotal!);
      for (const l of half) expect(scene.shelf[l.product].price % 2).toBe(0);
    }
    expect(halves).toBeGreaterThan(20);
  }, 60_000);

  test("the till's offer: a percent off in grade 7, a delivery fee y = b + a·n in grade 8, none before", () => {
    let percent = 0;
    let delivery = 0;
    for (const { g, d, scene } of scenes(10)) {
      if (g < 7 || d === 0) {
        expect(scene.deal).toBeUndefined();
        expect(scene.total).toBe(scene.subtotal!);
        continue;
      }
      expect(scene.deal).toBeDefined();
      if (g === 7) {
        percent++;
        const q = Number(String(scene.deal!.vars!.q).slice(1));
        expect(scene.total * 100).toBe(scene.subtotal! * (100 - q));
      } else {
        delivery++;
        expect(scene.total).toBeGreaterThan(scene.subtotal!);
        expect(say(scene.totalHint!)).toContain(`${scene.needed.length} ×`);
      }
    }
    expect(percent).toBeGreaterThan(100);
    expect(delivery).toBeGreaterThan(100);
  }, 60_000);

  test("a basket holds three of a product up to grade 2, five after", () => {
    const small = begin(3, 0, 0, 2);
    let r = small;
    for (let i = 0; i < 6; i++) r = setQuantity(r, 0, 1);
    expect(r.basket[0]).toBe(3);
    let big = begin(3, 0, 0, 3);
    for (let i = 0; i < 6; i++) big = setQuantity(big, 0, 1);
    expect(big.basket[0]).toBe(5);
    expect(isValid(big)).toBe(true);
    expect(isValid({ ...small, basket: [5, 0, 0, 0, 0, 0] })).toBe(false);
  }, 60_000);

  test("every grade plays through: a clean shop is three stars", () => {
    for (const g of GRADES)
      for (let shop = 0; shop < SHOPS.length; shop++) {
        const run = play(begin(100 + shop, shop, 2, g));
        expect(run.completed).toBe(true);
        expect(stars(run)).toBe(3);
        expect(isValid(run)).toBe(true);
      }
  }, 60_000);

  test("the extra question follows the programme: no percent before grade 5, no fractions or decimals as answers before grade 3, no x before grade 7", () => {
    for (const { g, shop, d, scene } of scenes(15)) {
      const where = `g${g} shop${shop} d${d} ${scene.bonus.prompt.key}`;
      const prompt = say(scene.bonus.prompt);
      const answer = sayLabel(scene.bonus.choices[scene.bonus.right]);
      if (g < 5) expect(prompt, where).not.toContain("%");
      if (g < 3) expect(answer, where).not.toMatch(/\/|,\d/);
      if (g < 7) expect(prompt, where).not.toMatch(/\bx\b/);
      if (g < 8) expect(prompt + answer, where).not.toMatch(/[⁰¹²³⁴⁵⁶⁷⁸⁹]|olasılı/);
      if (g === 1) expect(Number(answer.replace(/\D/g, "")), where).toBeLessThanOrEqual(20);
      if (g === 2) expect(Number(answer.replace(/\D/g, "")), where).toBeLessThanOrEqual(100);
    }
  }, 60_000);

  test("each grade asks its own questions: a shop's questions or their sizes change from one grade to the next", () => {
    for (let shop = 0; shop < SHOPS.length; shop++) {
      // A question's shape: its kind, and how many digits the median answer has (the same kind runs to 20, then 100).
      const ids = (g: number) => {
        const seen = new Map<string, number[]>();
        for (const d of LEVELS)
          for (let s = 1; s <= 30; s++) {
            const b = bonusFor(shop, { r: createRandom(s * 31 + d), d, grade: g, items: CATALOG[SHOPS[shop]].map((x) => x.id) });
            const answer = b.choices[b.right];
            const size = typeof answer === "string" ? answer.replace(/\D/g, "").length : 0;
            seen.set(`${d}:${b.id}`, [...(seen.get(`${d}:${b.id}`) ?? []), size]);
          }
        const median = (xs: number[]) => xs.sort((a, b) => a - b)[xs.length >> 1];
        return [...seen].map(([k, sizes]) => `${k}/${median(sizes)}`).sort().join(" ");
      };
      for (let g = 1; g < 8; g++) expect(ids(g), `shop${shop} g${g}`).not.toBe(ids(g + 1));
    }
  }, 60_000);

  test("every question of every grade has its prompt, hint and worked answer", () => {
    const ids = new Set<string>();
    for (let shop = 0; shop < SHOPS.length; shop++)
      for (const g of GRADES)
        for (const d of LEVELS)
          for (let s = 1; s <= 40; s++) ids.add(bonusFor(shop, { r: createRandom(s * 97 + g), d, grade: g, items: CATALOG[SHOPS[shop]].map((x) => x.id) }).id);
    expect(ids.size).toBeGreaterThan(110);
    for (const id of ids)
      for (const part of ["", ".hint", ".explain"]) expect(tr[`market.b.${id}${part}` as keyof typeof tr], id + part).toBeDefined();
    for (let i = 0; i < SHOPS.length; i++) expect(tr[`market.b.title.${i}` as keyof typeof tr]).toBeDefined();
    for (const g of GRADES) {
      expect(tr[`market.gradeNote.${g}` as keyof typeof tr]).toBeDefined();
      for (const shop of SHOPS) expect(tr[`market.topic.${g}.${shop}` as keyof typeof tr]).toBeDefined();
    }
  }, 60_000);

  test("a product in a question reads as a common noun, and every sentence starts with a capital", () => {
    const scene = sceneOf(3, 0, 0, 1);
    const prompt = say(scene.bonus.prompt);
    expect(prompt).toMatch(/^Terazinin bir kefesinde \d+ [a-zçğıöşü]/);
    for (const { scene: sc } of scenes(3)) {
      const text = say(sc.bonus.prompt);
      expect(text[0]).toBe(text[0].toLocaleUpperCase("tr"));
      expect(text).not.toMatch(/[.!?] [a-zçğıöşü]/);
    }
  }, 60_000);
});
