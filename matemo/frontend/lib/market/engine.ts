import { ENDLESS_LIVES } from "../board";
import { createRandom, mixSeed, type Random } from "../random";
import { around } from "../space/content";
import { bonusFor, money, type Label, type Text } from "./content";

export { money, type Label, type Text } from "./content";

/**
 * Pazar Simülatörü: one shop per run, four decisions in it. Fill the basket exactly from the list (within the budget),
 * work out the total at the till, the change from the banknotes handed over, then the shop's own extra question
 * (weight, litres, savings, a discount…). Ported from the Kotlin app's `MarketAdventureEngine` with its v3 catalogue
 * (`MarketPremiumCatalog`): the ten shops, twelve products each, six on the shelf per run, the same prices, options,
 * extra questions and stars. All money is integer kuruş.
 *
 * Since v2 (the 2024 programme) the shop is the child's grade's: prices as the grade writes them (whole lira to 20 in
 * grade 1, to 100 in 2, halves and quarters of a lira in 3-5, any kuruş and half kilos from 6, when decimals are
 * worked with, MAT.6.1.7), lists and amounts that grow, the real banknotes, a percent off at the till in 7 and a
 * delivery fee as a linear function in 8; the wrong amounts are the slips children make (the quantities forgotten,
 * "smaller from larger" in each column); the shop's question is the grade's (lib/market/content.ts). Runs saved
 * before keep the Kotlin shop.
 *
 * Every shop is a level with its own stars, as the maze's regions. Kotlin's journey is here too, as the tour: the shops
 * in turn from the first, 3 without Premium and all 10 with it, its stars for the whole tour (Selim, 7 December 2026).
 */
export const SHOPS = ["greengrocer", "bakery", "toys", "stationery", "clothing", "sports", "pets", "grocery", "cafe", "stall"] as const;
export type Shop = (typeof SHOPS)[number];
export const DIFFICULTIES = [0, 1, 2] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];
export type Unit = "piece" | "kg" | "litre";
export const PHASES = ["shop", "total", "change", "bonus"] as const;
export type Phase = (typeof PHASES)[number];
/** Decisions in a shop: the basket, the total, the change, the extra question. */
export const DECISIONS = PHASES.length;
export const SHELF = 6;
export const MAX_QUANTITY = 3;
/** The tour's lengths: Kotlin's FREE_MARKET_SHOPS and PREMIUM_MARKET_SHOPS. */
export const TOUR_LENGTHS = [3, SHOPS.length] as const;

interface Item {
  id: string;
  tl: number;
  unit: Unit;
}
const item = (id: string, tl: number, unit: Unit = "piece"): Item => ({ id, tl, unit });

/** The Kotlin catalogue, shop by shop, twelve products each (TL). */
export const CATALOG: Record<Shop, Item[]> = {
  greengrocer: [
    item("apple", 18, "kg"), item("banana", 23, "kg"), item("pear", 19, "kg"), item("orange", 14, "kg"),
    item("strawberry", 36, "kg"), item("grapes", 28, "kg"), item("tomato", 17, "kg"), item("cucumber", 12, "kg"),
    item("potato", 11, "kg"), item("carrot", 10, "kg"), item("lemon", 20, "kg"), item("pepper", 26, "kg"),
  ],
  bakery: [
    item("bread", 13), item("simit", 12), item("pogaca", 16), item("cookie", 14), item("cake", 20), item("sandwich", 27),
    item("acma", 15), item("toast", 25), item("borek", 22), item("bun", 18), item("milk", 17, "litre"), item("water", 8, "litre"),
  ],
  toys: [
    item("ball", 28), item("puzzle", 34), item("kite", 25), item("crayons", 19), item("book", 27), item("robot", 45),
    item("teddy", 39), item("blocks", 36), item("balloon", 8), item("toyCar", 31), item("train", 43), item("puppet", 29),
  ],
  stationery: [
    item("notebook", 24), item("pencil", 8), item("eraser", 7), item("ruler", 12), item("paints", 36), item("storybook", 32),
    item("sharpener", 11), item("planner", 27), item("folder", 19), item("brush", 16), item("sticker", 9), item("bag", 48),
  ],
  clothing: [
    item("tshirt", 44), item("cap", 31), item("socks", 15), item("scarf", 28), item("gloves", 23), item("shoes", 65),
    item("coat", 78), item("trousers", 59), item("dress", 69), item("sunglasses", 38), item("beanie", 26), item("slippers", 24),
  ],
  sports: [
    item("football", 51), item("basketball", 48), item("tennisBall", 21), item("racket", 60), item("rope", 25), item("mat", 47),
    item("bottle", 19), item("boots", 74), item("helmet", 58), item("whistle", 12), item("medal", 16), item("jersey", 46),
  ],
  pets: [
    item("petFood", 35, "kg"), item("litter", 27, "kg"), item("bowl", 22), item("toyMouse", 14), item("leash", 26), item("petBrush", 18),
    item("petBed", 64), item("waterBowl", 20), item("petBall", 12), item("kennel", 69), item("comb", 15), item("treats", 21),
  ],
  grocery: [
    item("milk", 17, "litre"), item("water", 8, "litre"), item("cheese", 38), item("eggs", 29), item("rice", 31, "kg"), item("pasta", 22),
    item("yogurt", 24, "kg"), item("tea", 35), item("honey", 45), item("jam", 32), item("salt", 12), item("olives", 30),
  ],
  cafe: [
    item("lemonade", 26), item("juice", 19), item("milk", 17), item("cocoa", 23), item("cookie", 15), item("iceCream", 28),
    item("cakeSlice", 31), item("toast", 35), item("birthdayCake", 63), item("tea", 12), item("waffle", 44), item("smoothie", 39),
  ],
  stall: [
    item("appleBasket", 25), item("flowers", 29), item("toy", 41), item("juice", 19), item("cookie", 18), item("gift", 39),
    item("notebook", 22), item("jar", 24), item("simit", 13), item("ball", 32), item("chocolate", 16), item("cup", 43),
  ],
};

export interface Product {
  item: string;
  unit: Unit;
  /** Per piece, kilogram or litre, in kuruş. */
  price: number;
  /** The amount one tap adds: 1, or half a kilo or litre (v2, from grade 6). */
  step?: number;
}
export interface Line {
  /** The product's place on the shelf. */
  product: number;
  quantity: number;
}
export interface Bonus {
  title: Text;
  prompt: Text;
  /** The way, shown with the hint. */
  hint: Text;
  /** The answer worked out, shown once it is found. */
  explanation: Text;
  choices: Label[];
  /** The right choice's place. */
  right: number;
}
export interface Scene {
  shelf: Product[];
  needed: Line[];
  total: number;
  budget: number;
  /** The banknotes handed to the cashier, in kuruş (one or more of a real note). */
  paid: number;
  note: number;
  totalChoices: number[];
  changeChoices: number[];
  bonus: Bonus;
  /** v2: the basket before the till's offer; `total` is what is paid. */
  subtotal?: number;
  /** v2: the till's offer (a percent off in grade 7, a delivery fee in grade 8). */
  deal?: Text;
  /** v2: the hints of the till, for the grade and the offer. */
  totalHint?: Text;
  changeHint?: Text;
}

const BUDGET_SPARE = [1500, 3000, 7000];
const NOTE = [5000, 10000, 20000];

/** The correct value, the wrong ones that are not below zero, then +1, +2… TL until four; shuffled. */
function options(correct: number, wrong: number[], r: Random): number[] {
  const values = new Set([correct]);
  for (const w of wrong) if (w >= 0) values.add(w);
  for (let delta = 100; values.size < 4; delta += 100) values.add(correct + delta);
  return r.shuffle([...values].slice(0, 4));
}

/** The shop of a seed; with a grade (v2) the grade's shop, else the Kotlin one. */
export function sceneOf(seed: number, shop: number, difficulty: Difficulty, grade?: number): Scene {
  if (grade !== undefined) return sceneV2(seed, shop, difficulty, grade);
  const r = createRandom(mixSeed(seed, shop, difficulty));
  const shelf = r
    .shuffle(CATALOG[SHOPS[shop]])
    .slice(0, SHELF)
    .map((x, i): Product => ({
      item: x.id,
      unit: x.unit,
      price: difficulty === 0 ? x.tl * 100 : difficulty === 1 ? x.tl * 200 : x.tl * 300 + (i % 2 === 0 ? 50 : 0),
    }));
  const needed = r
    .shuffle(shelf.map((_, i) => i))
    .slice(0, difficulty + 2)
    .map((product): Line => ({ product, quantity: difficulty === 0 ? 1 : 1 + r.int(0, 2) }));
  const total = needed.reduce((sum, line) => sum + shelf[line.product].price * line.quantity, 0);
  const note = NOTE[difficulty];
  const paid = (Math.floor(total / note) + 1) * note;
  const change = paid - total;
  return {
    shelf,
    needed,
    total,
    budget: total + BUDGET_SPARE[difficulty],
    paid,
    note,
    totalChoices: options(total, [total - 100, total + 100, total - 50, paid], r),
    changeChoices: options(change, [change - 100, change + 100, change - 50, change + 50], r),
    bonus: bonusOf(shop, difficulty, shelf, r),
  };
}

/** Each shop's own extra question (MarketPremiumCatalog.bonus), about the first product on its shelf. */
function bonusOf(shop: number, d: Difficulty, shelf: Product[], r: Random): Bonus {
  const first = shelf[0];
  const price = first.price;
  const vars: Record<string, string | number> = { item: first.item, price: money(price) };
  let answer: number;
  let prompt: string = `bonus.${shop}`;
  if (shop === 0) {
    answer = d === 0 ? price * 2 : d === 1 ? price / 2 : (price * 3) / 2;
    prompt = `bonus.0.${d}`;
  } else if (shop === 1) {
    answer = [3400, 5100, 2550][d];
    prompt = `bonus.1.${d}`;
  } else if (shop === 2) {
    const allowance = [10000, 20000, 30000][d];
    const spent = [6000, 12500, 18550][d];
    answer = allowance - spent;
    Object.assign(vars, { allowance: money(allowance), spent: money(spent) });
  } else if (shop === 3) {
    const off = d === 2 ? price / 10 : d === 1 ? 500 : 200;
    answer = price - off;
    prompt = d === 2 ? "bonus.3.percent" : "bonus.3";
    vars.off = money(off);
  } else if (shop === 4) {
    const saving = [200, 500, 1250][d];
    answer = saving;
    vars.other = money(price - saving);
  } else if (shop === 5) {
    const reserve = [2000, 3500, 5750][d];
    answer = reserve;
    vars.allowance = money(price + reserve);
  } else if (shop === 6) {
    answer = price * 2;
  } else if (shop === 7) {
    const count = d + 2;
    answer = price * count;
    Object.assign(vars, { unit: first.unit, count });
  } else if (shop === 8) {
    answer = price + shelf[1].price;
    vars.item2 = shelf[1].item;
  } else {
    const margin = [500, 800, 1250][d];
    answer = margin;
    vars.sale = money(price + margin);
  }
  const choices = options(answer, [answer - 100, answer + 100, answer - 200, answer + 500], r);
  return {
    title: { key: `bonus.${shop}.title` },
    prompt: { key: prompt, vars },
    hint: { key: `bonus.${shop}.explain` },
    explanation: { key: `bonus.${shop}.explain` },
    choices: choices.map(money),
    right: choices.indexOf(answer),
  };
}

// ———————————————————————————————————————— v2: the grade's shop

const TL = 100;
const NOTES = [500, 1000, 2000, 5000, 10000, 20000];
/** Lines on the list and the most of one, by grade and difficulty. */
const LINES: Record<number, [number, number, number]> = { 1: [2, 3, 2], 2: [2, 3, 3], 3: [2, 3, 3], 4: [3, 3, 4], 5: [3, 4, 4], 6: [3, 3, 4], 7: [3, 3, 4], 8: [3, 3, 4] };
const MOST: Record<number, [number, number, number]> = { 1: [1, 1, 2], 2: [1, 2, 3], 3: [2, 3, 5], 4: [3, 5, 5], 5: [3, 5, 5], 6: [3, 4, 5], 7: [3, 4, 5], 8: [3, 4, 5] };
/** The largest basket a grade adds up: 20, 100, three digits, four digits (MAT.1-4). */
const LIMIT: Record<number, number> = { 1: 19 * TL, 2: 99 * TL, 3: 999 * TL, 4: 9999 * TL };

/** The grade a run is written for: the profile's, 1 to 8. */
export function gameGrade(profileGrade: number | null | undefined): number {
  return Math.min(8, Math.max(1, Math.round(profileGrade ?? 1)));
}
/** How many of one product the basket holds: three to grade 2, five after. */
export const mostOf = (grade: number | undefined) => (grade !== undefined && grade >= 3 ? 5 : MAX_QUANTITY);

const ri = (r: Random, lo: number, hi: number) => r.int(lo, hi + 1);
const pickOf = <X>(r: Random, xs: readonly X[]): X => xs[r.int(0, xs.length)];

/** A price as the grade writes it, in kuruş. */
function priceOf(r: Random, grade: number, d: Difficulty, tl: number, half: boolean): number {
  switch (grade) {
    case 1:
      return ri(r, 2, d === 0 ? 7 : 9) * TL;
    case 2:
      return (tl <= 45 ? tl : Math.round(tl / 2)) * TL;
    case 3:
      // Whole lira, then halves and quarters of a lira (bütün, yarım, çeyrek: MAT.3.1.9, 3.1.16).
      return tl * TL + (d === 0 ? 0 : pickOf(r, d === 1 ? [0, 50] : [0, 25, 50, 75]));
    case 4:
      return tl * ri(r, 2, 4) * TL + (d === 0 ? 0 : pickOf(r, [0, 25, 50, 75]));
    case 5:
      return tl * ri(r, 3, 6) * TL + pickOf(r, d === 0 ? [0, 50] : [0, 25, 50, 75]);
    default: {
      // Decimals are worked with from grade 6: any 10 kuruş, any 5 at the top level; a half kilo needs an even price.
      const base = tl * (grade === 6 ? 1 : ri(r, 1, 2)) * TL;
      const cents = d === 0 ? pickOf(r, [0, 50]) : d === 1 || half ? ri(r, 0, 9) * 10 : ri(r, 0, 19) * 5;
      return base + cents;
    }
  }
}

/** "Smaller from larger" in every column: 50 − 37 = 27. */
function columnSlip(a: number, b: number): number {
  const x = String(a);
  const y = String(b).padStart(x.length, "0");
  if (y.length > x.length) return -1;
  return Number(x.split("").map((d, i) => Math.abs(Number(d) - Number(y[i]))).join(""));
}

/** Four amounts, the right one among the slips (then the nearest), shuffled. */
function amounts(r: Random, right: number, slips: number[], step: number): number[] {
  const wrong = around(r, right, step, step, slips.filter((s) => s > 0 && s !== right).map(Math.round)).slice(0, 3);
  return r.shuffle([right, ...wrong]);
}

function sceneV2(seed: number, shop: number, d: Difficulty, profileGrade: number): Scene {
  const grade = gameGrade(profileGrade);
  const r = createRandom(mixSeed(seed, shop, d, grade, 0x2a));
  for (let tries = 0; ; tries++) {
    const scene = tryScene(r, shop, d, grade);
    if (scene || tries > 200) return scene ?? tryScene(r, shop, d, grade, true)!;
  }
}

function tryScene(r: Random, shop: number, d: Difficulty, grade: number, force = false): Scene | null {
  const half = (unit: Unit) => grade >= 6 && unit !== "piece";
  const shelf = r
    .shuffle(CATALOG[SHOPS[shop]])
    .slice(0, SHELF)
    .map((x): Product => {
      // Grade 1 counts pieces; grade 2 knows the kilogram, not yet the litre (MAT.2.1.10-11, 2.3.5).
      const unit: Unit = grade === 1 || (grade === 2 && x.unit === "litre") ? "piece" : x.unit;
      return { item: x.id, unit, price: priceOf(r, grade, d, x.tl, half(unit)), step: half(unit) ? 0.5 : 1 };
    });
  const needed = r
    .shuffle(shelf.map((_, i) => i))
    .slice(0, LINES[grade][d])
    .map((product): Line => ({ product, quantity: ri(r, 1, MOST[grade][d]) }));
  // Grade 1 at the top level: one line of two, the rest one each (adding the same twice).
  if (grade === 1 && d === 2) needed.forEach((line, i) => (line.quantity = i === 0 ? 2 : 1));
  const amount = (line: Line) => shelf[line.product].price * line.quantity * (shelf[line.product].step ?? 1);
  const subtotal = needed.reduce((sum, line) => sum + amount(line), 0);
  if (!force && LIMIT[grade] !== undefined && subtotal > LIMIT[grade]) return null;

  let total = subtotal;
  let deal: Text | undefined;
  const slips: number[] = [];
  let totalHint: Text = { key: needed.some((l) => (shelf[l.product].step ?? 1) < 1) ? "market.hint.total.half" : "market.hint.total" };
  if (grade === 7 && d > 0) {
    const q = pickOf(r, d === 1 ? [10, 20] : [15, 25, 30]);
    if (!force && (subtotal * q) % 100 !== 0) return null;
    total = Math.round((subtotal * (100 - q)) / 100);
    deal = { key: "market.deal.percent", vars: { q: `%${q}` } };
    totalHint = { key: "market.hint.total.percent", vars: { q: `%${q}` } };
    slips.push(subtotal, Math.round((subtotal * q) / 100), subtotal - q * TL);
  } else if (grade === 8 && d > 0) {
    const fixed = ri(r, 3, 6) * 5 * TL;
    const each = ri(r, d === 1 ? 2 : 4, d === 1 ? 5 : 9) * TL;
    total = subtotal + fixed + each * needed.length;
    deal = { key: "market.deal.delivery", vars: { b: money(fixed), a: money(each) } };
    totalHint = { key: "market.hint.total.delivery", vars: { b: money(fixed), a: money(each), n: needed.length } };
    slips.push(subtotal + fixed, subtotal + each * needed.length, subtotal + fixed + each, subtotal);
  }
  // The slips of the basket: the amounts forgotten, a line left out, a half kilo taken for a whole one.
  const once = needed.reduce((sum, line) => sum + shelf[line.product].price, 0);
  const whole = needed.reduce((sum, line) => sum + shelf[line.product].price * line.quantity, 0);
  const last = amount(needed[needed.length - 1]);
  const fix = (x: number) => (deal ? (grade === 7 ? Math.round((x * (total / subtotal)) / 10) * 10 : x + (total - subtotal)) : x);
  slips.push(fix(once), fix(whole), fix(subtotal - last), fix(subtotal + shelf[needed[0].product].price));

  const single = NOTES.find((n) => n > total);
  const note = single ?? 20000;
  const paid = single ?? (Math.floor(total / note) + 1) * note;
  const change = paid - total;
  const cents = total % TL !== 0;
  const changeSlips = [columnSlip(paid, total), change + TL, change - TL, change + 10 * TL, change - 10 * TL];
  if (cents) changeSlips.push(change + (grade >= 6 ? 10 : 50), change - (grade >= 6 ? 10 : 50));
  if (deal) changeSlips.push(paid - subtotal);
  const step = grade >= 6 && cents ? 10 : TL;

  const spare = [0.15, 0.25, 0.35][d];
  const budget = grade === 1 ? 20 * TL : grade === 2 ? 100 * TL : Math.ceil((subtotal * (1 + spare)) / (10 * TL)) * 10 * TL;
  const goods = CATALOG[SHOPS[shop]];
  const b = bonusFor(shop, { r, d, grade, items: goods.map((p) => p.id), prices: goods.map((p) => p.tl) });
  const key = `market.b.${b.id}`;
  return {
    shelf,
    needed,
    subtotal,
    total,
    deal,
    budget: Math.max(budget, subtotal),
    paid,
    note,
    totalChoices: amounts(r, total, slips, step),
    changeChoices: amounts(r, change, changeSlips, step),
    totalHint,
    changeHint: { key: grade <= 2 ? "market.hint.change.count" : cents ? "market.hint.change.kurus" : "market.hint.change" },
    bonus: {
      title: { key: `market.b.title.${shop}` },
      prompt: { key, vars: b.vars },
      hint: { key: `${key}.hint`, vars: b.vars },
      explanation: { key: `${key}.explain`, vars: b.vars },
      choices: b.choices,
      right: b.right,
    },
  };
}

export interface MarketRun {
  seed: number;
  shop: number;
  difficulty: Difficulty;
  phase: Phase;
  /** How many of each shelf product are in the basket, 0–3. */
  basket: number[];
  /** The banknotes handed over, once the total was found. */
  paid: number;
  attempts: number;
  errors: number;
  hints: number;
  /** Decisions right on the first try with no hint. */
  perfect: number;
  taskHadError: boolean;
  /** The hint of the current task is open. */
  taskHadHint: boolean;
  completed: boolean;
  /**
   * A difficulty's endless trip, open once its ten shops are finished (lib/market/board.ts): after a shop's last
   * question the next shop opens (the ten in turn, then round again, a new shelf each visit). Every decision answered
   * right counts; a wrong one costs a life and the last one ends the trip. The record is the most right decisions.
   */
  endless?: boolean;
  /** Lives left in an endless trip (lib/board.ts ENDLESS_LIVES). */
  lives?: number;
  /** Endless: shops finished so far; with the seed it sets the shelf of the shop being visited. */
  visits?: number;
  /**
   * Kotlin's journey (MarketAdventureEngine, content v3 without `singleShop`): this many shops (TOUR_LENGTHS) from the
   * first, in turn; after a shop's last question the next one opens. Its stars count every decision of the tour.
   */
  tour?: number;
  /** Since the 2024 programme: the shop is written for this grade (1-8). Runs saved before have neither. */
  v?: 2;
  grade?: number;
}

const endlessShop = (visits: number) => visits % SHOPS.length;

/** A new run, for the profile's grade; with `profileGrade` left out, the Kotlin shop (as runs saved before v2). */
export function begin(seed: number, shop: number, difficulty: Difficulty, profileGrade?: number | null): MarketRun {
  return {
    seed,
    shop,
    difficulty,
    ...(profileGrade !== undefined ? { v: 2 as const, grade: gameGrade(profileGrade) } : {}),
    phase: "shop",
    basket: new Array<number>(SHELF).fill(0),
    paid: 0,
    attempts: 0,
    errors: 0,
    hints: 0,
    perfect: 0,
    taskHadError: false,
    taskHadHint: false,
    completed: false,
  };
}

export function beginTour(seed: number, difficulty: Difficulty, shops: number, profileGrade?: number | null): MarketRun {
  return { ...begin(seed, 0, difficulty, profileGrade), tour: shops };
}

export function beginEndless(seed: number, difficulty: Difficulty, profileGrade?: number | null): MarketRun {
  return { ...begin(seed, endlessShop(0), difficulty, profileGrade), endless: true, lives: ENDLESS_LIVES, visits: 0 };
}

/** The shop's scene: one per run, or in the endless trip a new one every visit. */
export const sceneOfRun = (run: MarketRun) =>
  sceneOf(run.endless ? mixSeed(run.seed, run.visits ?? 0) : run.seed, run.shop, run.difficulty, run.v === 2 ? run.grade : undefined);
/** The run's grade for a next shop: kept as it was. */
const gradeOf = (run: MarketRun) => (run.v === 2 ? run.grade : undefined);

/** Decisions answered right: the endless trip's count. */
export const rightDecisions = (run: MarketRun) => run.attempts - run.errors;

/**
 * The endless trip around a decision: a wrong one costs a life (the last ends the trip), the shop's last one opens the
 * next shop. A normal run passes through as it is.
 */
function endlessStep(before: MarketRun, after: MarketRun): MarketRun {
  if (!before.endless || after === before) return after;
  if (after.errors > before.errors) {
    const lives = (before.lives ?? ENDLESS_LIVES) - 1;
    return { ...after, lives, completed: lives === 0 };
  }
  if (!after.completed) return after;
  const visits = (before.visits ?? 0) + 1;
  return { ...begin(after.seed, endlessShop(visits), after.difficulty, gradeOf(after)), ...counts(after), endless: true, lives: after.lives, visits };
}
const counts = ({ attempts, errors, hints, perfect }: MarketRun) => ({ attempts, errors, hints, perfect });

/** A tour's shop finished: the next shop opens with the counts so far; after the last one the tour is done. */
function tourStep(before: MarketRun, after: MarketRun): MarketRun {
  if (!before.tour || !after.completed || before.shop >= before.tour - 1) return after;
  return { ...begin(after.seed, before.shop + 1, after.difficulty, gradeOf(after)), ...counts(after), tour: before.tour };
}
const advance = (before: MarketRun, after: MarketRun) => tourStep(before, endlessStep(before, after));

/** The decisions a run is judged on: four a shop, every shop of a tour. */
export const decisionsOf = (run: MarketRun) => (run.tour ?? 1) * DECISIONS;
export const basketTotal = (run: MarketRun, scene: Scene) => run.basket.reduce((sum, q, i) => sum + scene.shelf[i].price * q * (scene.shelf[i].step ?? 1), 0);

/** Exactly the list's products and amounts, nothing else, within the budget. */
export function basketExact(run: MarketRun, scene: Scene): boolean {
  const want = new Array<number>(SHELF).fill(0);
  for (const line of scene.needed) want[line.product] = line.quantity;
  return run.basket.every((q, i) => q === want[i]) && basketTotal(run, scene) <= scene.budget;
}

export function setQuantity(run: MarketRun, product: number, delta: 1 | -1): MarketRun {
  if (run.completed || run.phase !== "shop" || product < 0 || product >= SHELF) return run;
  const quantity = Math.min(mostOf(gradeOf(run)), Math.max(0, run.basket[product] + delta));
  if (quantity === run.basket[product]) return run;
  return { ...run, basket: run.basket.map((q, i) => (i === product ? quantity : q)) };
}

function register(run: MarketRun, correct: boolean): MarketRun {
  return {
    ...run,
    attempts: run.attempts + 1,
    errors: run.errors + (correct ? 0 : 1),
    perfect: run.perfect + (correct && !run.taskHadError && !run.taskHadHint ? 1 : 0),
    taskHadError: !correct,
    taskHadHint: correct ? false : run.taskHadHint,
  };
}

/** "Kasaya git": an exact basket moves on to the total. An empty basket is not checked. */
export function checkBasket(run: MarketRun, scene: Scene): MarketRun {
  if (run.completed || run.phase !== "shop" || run.basket.every((q) => q === 0)) return run;
  const correct = basketExact(run, scene);
  return advance(run, { ...register(run, correct), phase: correct ? "total" : "shop" });
}

/** A tap on one of the four amounts of the current task. */
export function choose(run: MarketRun, scene: Scene, value: number): MarketRun {
  return advance(run, decide(run, scene, value));
}

function decide(run: MarketRun, scene: Scene, value: number): MarketRun {
  if (run.completed) return run;
  if (run.phase === "total") {
    if (!scene.totalChoices.includes(value)) return run;
    const correct = value === scene.total;
    return correct ? { ...register(run, true), phase: "change", paid: scene.paid } : register(run, false);
  }
  if (run.phase === "change") {
    if (!scene.changeChoices.includes(value)) return run;
    const correct = value === run.paid - scene.total;
    return correct ? { ...register(run, true), phase: "bonus" } : register(run, false);
  }
  if (run.phase === "bonus") {
    // The shop's question is answered by the choice's place.
    if (!(Number.isInteger(value) && value >= 0 && value < scene.bonus.choices.length)) return run;
    const correct = value === scene.bonus.right;
    return correct ? { ...register(run, true), completed: true } : register(run, false);
  }
  return run;
}

/** One hint per task. */
export const hint = (run: MarketRun): MarketRun => (run.completed || run.taskHadHint ? run : { ...run, hints: run.hints + 1, taskHadHint: true });

/** As the Kotlin app: 85 % of the decisions perfect → three stars, 55 % → two (a shop's four: 4 and 3; 3-shop tour: 11 and 7). */
export function stars(run: MarketRun): number {
  if (!run.completed || run.endless) return 0;
  const decisions = decisionsOf(run);
  if (run.perfect >= Math.ceil((decisions * 85) / 100)) return 3;
  return run.perfect >= Math.ceil((decisions * 55) / 100) ? 2 : 1;
}

/** As the Kotlin app's score: the share of perfect decisions, in percent. */
export const score = (run: MarketRun) => (run.endless ? rightDecisions(run) : Math.round((run.perfect * 100) / decisionsOf(run)));

export const phaseIndex = (run: MarketRun) => (run.completed ? DECISIONS : PHASES.indexOf(run.phase));

export function isValid(value: unknown): value is MarketRun {
  if (!value || typeof value !== "object") return false;
  const r = value as MarketRun;
  if (
    !(typeof r.seed === "number" && r.seed > 0) ||
    !(Number.isInteger(r.shop) && r.shop >= 0 && r.shop < SHOPS.length) ||
    !DIFFICULTIES.includes(r.difficulty) ||
    !PHASES.includes(r.phase) ||
    !(r.v === undefined ? r.grade === undefined : r.v === 2 && Number.isInteger(r.grade) && (r.grade as number) >= 1 && (r.grade as number) <= 8) ||
    !(Array.isArray(r.basket) && r.basket.length === SHELF && r.basket.every((q) => Number.isInteger(q) && q >= 0 && q <= mostOf(gradeOf(r)))) ||
    !(r.attempts >= 0 && r.errors >= 0 && r.errors <= r.attempts && r.hints >= 0) ||
    !(r.tour === undefined || ((TOUR_LENGTHS as readonly number[]).includes(r.tour) && r.endless === undefined && r.shop < r.tour && (!r.completed || r.shop === r.tour - 1))) ||
    !(Number.isInteger(r.perfect) && r.perfect >= 0 && (r.endless === true || r.perfect <= decisionsOf(r))) ||
    typeof r.taskHadError !== "boolean" ||
    typeof r.taskHadHint !== "boolean" ||
    typeof r.completed !== "boolean"
  )
    return false;
  if (r.endless === true) {
    const whole = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 0;
    if (!whole(r.lives) || r.lives > ENDLESS_LIVES || r.completed !== (r.lives === 0) || !whole(r.visits) || r.shop !== endlessShop(r.visits)) return false;
  } else if (r.endless !== undefined || (r.completed && r.phase !== "bonus")) return false;
  if (r.phase === "shop") return r.paid === 0;
  const scene = sceneOfRun(r);
  if (!basketExact(r, scene)) return false;
  return r.phase === "total" ? r.paid === 0 : r.paid === scene.paid;
}
