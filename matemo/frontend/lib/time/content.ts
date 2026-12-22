import { formatNumber } from "../operations/curriculum";
import type { Random } from "../random";
import { addDays, clock, DAY, dateCode, dateParts, daysInMonth, weekday, type DateCode } from "./dates";
import type { Difficulty, World } from "./engine";

/**
 * What each grade's tower asks, after the 2024 programme (Türkiye Yüzyılı Maarif Modeli) and by difficulty one step
 * further each time, never into a later grade's idea:
 *
 * 1. The programme has no time outcome; Hayat Bilgisi's day (parts of the day, the days of the week) and whole hours.
 * 2. MAT.2.1.9: whole, half and quarter hours on the analogue clock ("üç buçuk", "dördü çeyrek geçiyor"), the digital
 *    clock, day–week–month–season, comparing durations.
 * 3. MAT.3.1.12-14: to the minute, Roman numerals on the dial, the 24-hour day (before and after noon), seconds to years.
 * 4. Time in four-operation problems (several steps, minutes to hours, fractions of an hour); the hands' angle as acute,
 *    right, obtuse or straight.
 * 5. MAT.5.1.2: the time between two clock times and two dates, problems with natural numbers, decimals of an hour.
 * 6. MAT.6.4.6: the central angle between the hands (30° from number to number); MAT.6.1.4 common multiples; ratio.
 * 7. MAT.7.1.5-7: unit rate and direct proportion (the programme's "5 km in 17 minutes"); MAT.7.2.2 equations.
 * 8. MAT.8.1.1-2 powers and square roots (the programme's cells that grow nine times an hour); MAT.8.2.2 linear
 *    functions over time ("1 dakikada 60 metre").
 *
 * Every task comes as keys with values (under `time.`), never finished sentences, with what to look at when stuck
 * (`way`) and the explanation after it.
 */

export interface Text {
  key: string;
  vars?: Record<string, string | number | Text>;
}

/** An event of the day's plan; `minute` is what it is ordered by (a time, a length, a speed). */
export interface Event {
  id: number;
  minute: number;
  label?: Text;
  shown?: Text | null;
}

export interface Spec {
  ask: Text;
  way: Text;
  explain: Text;
  /** The clock world: the time to set, or what it starts from; none when the ask says it all. */
  target?: Text | null;
  /** The minutes of the day that are right (of the half day when `twelve`). */
  accept?: number[];
  /** Only the dial counts: an analogue clock can't tell morning from afternoon. */
  twelve?: boolean;
  roman?: boolean;
  step?: number;
  /** The read world's analogue clock; -1 none. */
  show?: number;
  /** Whether the part of the day is written by the read world's clock. */
  part?: boolean;
  choices?: Text[];
  right?: number;
  start?: number;
  elapsed?: number;
  range?: number;
  trip?: Text | null;
  firstDate?: DateCode;
  days?: number;
  events?: Event[];
}

type Maker = (r: Random, d: Difficulty, n: number) => Spec;

const T = (key: string, vars?: Text["vars"]): Text => (vars ? { key, vars } : { key });
export const textId = (t: Text) => JSON.stringify(t);
const num = (n: number) => formatNumber(n);
const wrap = (m: number) => ((m % DAY) + DAY) % DAY;
const half = (m: number) => ((m % 720) + 720) % 720;
const pick = <X>(r: Random, items: readonly X[]): X => items[r.int(0, items.length)];
const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
const lcm = (a: number, b: number) => (a / gcd(a, b)) * b;
const SUP = "⁰¹²³⁴⁵⁶⁷⁸⁹";
const sup = (n: number) => [...String(n)].map((c) => SUP[Number(c)]).join("");

/** The hour on the dial, 1-12. */
const h12 = (m: number) => {
  const h = Math.floor(wrap(m) / 60) % 12;
  return h === 0 ? 12 : h;
};
/** "3:05": the dial's reading, no morning or afternoon. */
export const clock12 = (m: number) => `${h12(m)}:${String(wrap(m) % 60).padStart(2, "0")}`;

/** The smaller angle between the hands, in degrees. */
export function handAngle(m: number) {
  const h = Math.floor(wrap(m) / 60) % 12;
  const a = Math.abs(30 * h - 5.5 * (wrap(m) % 60));
  return a > 180 ? 360 - a : a;
}

/** The time as said: "üç", "üç buçuk", "üçü çeyrek geçiyor", "dörde çeyrek var", "üçü 20 geçiyor", "dörde 10 var". */
export function phrase(m: number, digits = false): Text {
  const mm = wrap(m) % 60;
  const h = h12(m);
  const next = h12(m + 60);
  if (mm === 0) return T("say.full", { h: digits ? h : T(`hour.${h}`) });
  if (mm === 30) return T("say.half", { h: T(`hour.${h}`) });
  if (mm === 15) return T("say.qpast", { h: T(`hourAcc.${h}`) });
  if (mm === 45) return T("say.qto", { h: T(`hourDat.${next}`) });
  return mm < 30 ? T("say.past", { h: T(`hourAcc.${h}`), m: mm }) : T("say.to", { h: T(`hourDat.${next}`), m: 60 - mm });
}
const at = (m: number, digits = false) => T("say.at", { x: phrase(m, digits) });
const atPart = (m: number) => T(wrap(m) < 720 ? "say.am" : "say.pm", { x: phrase(m) });
const digital = (m: number) => T("digital", { time: clock(m) });
const from = (x: Text) => T("from", { x });

/** "2 saat 38 dakika", "45 dakika", "3 saat". */
export function dur(min: number): Text {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return h === 0 ? T("dur.m", { m }) : m === 0 ? T("dur.h", { h }) : T("dur.hm", { h, m });
}
/** As a second grader says it: "çeyrek saat", "yarım saat", "1 buçuk saat". */
function durWord(min: number): Text {
  if (min === 15) return T("dur.quarter");
  if (min === 30) return T("dur.half");
  if (min % 60 === 30) return T("dur.hhalf", { h: (min - 30) / 60 });
  return dur(min);
}
const dateT = (code: DateCode) => {
  const { y, m, d } = dateParts(code);
  return T("date", { d, m: T(`month.${m}`), y });
};
const dayT = (code: DateCode) => T(`day.${weekday(code)}`);
const deg = (a: number) => T("deg", { a: num(a) });

/** Choices: the right one and the first different wrong ones, shuffled. */
function choose(r: Random, right: Text, wrongs: Text[], count: number) {
  const seen = new Set([textId(right)]);
  const out: Text[] = [];
  for (const w of wrongs) {
    const id = textId(w);
    if (out.length < count - 1 && !seen.has(id)) {
      seen.add(id);
      out.push(w);
    }
  }
  const choices = r.shuffle([right, ...out]);
  return { choices, right: choices.findIndex((c) => textId(c) === textId(right)) };
}

/** Why the dial shows what it shows. */
function readExplain(m: number, full = false): Text {
  const mm = wrap(m) % 60;
  const h = h12(m);
  const n = h12(m + 60);
  const x = full ? atPart(m) : at(m);
  if (mm === 0) return T("explain.full", { h, x });
  if (mm === 30) return T("explain.half", { h, n, x });
  if (mm === 15) return T("explain.qpast", { h, x });
  if (mm === 45) return T("explain.qto", { n, x });
  return T("explain.minutes", { m: mm, h, n, x, time: full ? clock(m) : clock12(m) });
}

/** A time of a half day on the dial's marks, hours `from` to `to`. */
const dialTime = (r: Random, step: number, hours = 12) => r.int(0, hours) * 60 + r.int(0, 60 / step) * step;

// ─── the clock world: set the tower clock ────────────────────────────────────────────────────────────────────────

function setTo(m: number, step: number, o: Partial<Spec> & { way: Text }): Spec {
  return { ask: T("ask.set"), target: at(m), accept: [half(m)], twelve: true, step, explain: readExplain(m), ...o };
}

/** A time set after (or before) some time has gone by, the whole day on the dial. */
function setAfter(start: number, minutes: number, step: number, ask: Text, way: Text, explain: Text, target: Text | null = from(digital(start))): Spec {
  return { ask, target, accept: [wrap(start + minutes)], twelve: false, step, way, explain };
}
const afterExplain = (start: number, minutes: number) =>
  T(minutes >= 0 ? "explain.after" : "explain.before", { a: clock(start), d: dur(Math.abs(minutes)), b: clock(start + minutes) });

const clockMenus: Maker[][] = [
  // 1: whole hours, in digits, in words, then a few hours later.
  [
    (r) => {
      const m = r.int(1, 13) * 60;
      return setTo(m, 60, { target: at(m, true), way: T("way.hour") });
    },
    (r) => {
      const m = r.int(1, 13) * 60;
      return setTo(m, 60, { way: T("way.hour") });
    },
    (r, _d, n) => {
      const back = n % 3 === 2;
      const k = back ? r.int(1, 3) : r.int(1, 4);
      const s = (back ? r.int(k + 1, 13) : r.int(1, 13 - k)) * 60;
      const e = back ? s - 60 * k : s + 60 * k;
      return {
        ask: back ? T("ask.hoursBefore", { h: T(`hour.${h12(s)}`), n: k }) : T("ask.hoursAfter", { h: T(`hourLoc.${h12(s)}`), n: k }),
        target: null,
        accept: [half(e)],
        twelve: true,
        step: 60,
        way: T("way.hoursAfter"),
        explain: T(back ? "explain.hoursBefore" : "explain.hoursAfter", { a: h12(s), n: k, b: h12(e) }),
      };
    },
  ],
  // 2: half hours, quarter hours, then quarter and half hours later.
  [
    (r) => {
      const m = dialTime(r, 30);
      return setTo(m, 30, { way: T("way.half") });
    },
    (r) => {
      const m = r.int(0, 12) * 60 + pick(r, [15, 45]);
      return setTo(m, 15, { way: T("way.quarter") });
    },
    (r) => {
      const s = dialTime(r, 15);
      const d = pick(r, [15, 30, 45, 60, 75, 90, 105, 120]);
      return {
        ask: T("ask.lasts", { d: durWord(d) }),
        target: from(at(s)),
        accept: [half(s + d)],
        twelve: true,
        step: 15,
        way: T("way.lasts"),
        explain: T("explain.lasts", { a: at(s), d: durWord(d), b: at(s + d) }),
      };
    },
  ],
  // 3: five minutes, to the minute on a Roman dial, then the 24-hour day.
  [
    (r) => {
      const m = r.int(0, 12) * 60 + pick(r, [5, 10, 20, 25, 35, 40, 50, 55]);
      return setTo(m, 5, { way: T("way.fives") });
    },
    (r) => {
      let mm = r.int(1, 60);
      if (mm % 5 === 0) mm += 2;
      const m = r.int(0, 12) * 60 + mm;
      return setTo(m, 1, { roman: true, way: T("way.roman") });
    },
    (r, _d, n) => {
      const h = pick(r, [6, 7, 8, 9, 10, 11, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22]);
      const m = h * 60 + r.int(0, 60);
      return {
        ask: T(n % 2 === 0 ? "ask.set24" : "ask.setPart"),
        target: n % 2 === 0 ? digital(m) : atPart(m),
        accept: [m],
        twelve: false,
        step: 1,
        way: T("way.day24"),
        explain: h > 12 ? T("explain.day24pm", { h: h - 12, H: h, x: atPart(m), time: clock(m) }) : T("explain.day24am", { x: atPart(m), time: clock(m) }),
      };
    },
  ],
  // 4: some time later, a timetable of several parts, then back from minutes alone.
  [
    (r) => {
      const s = r.int(6, 20) * 60 + r.int(2, 12) * 5;
      const d = r.int(1, 3) * 60 + r.int(Math.ceil((60 - (s % 60)) / 5), 12) * 5;
      return setAfter(s, d, 5, T("ask.after", { d: dur(d) }), T("way.after"), afterExplain(s, d));
    },
    (r) => {
      const s = r.int(8, 15) * 60 + r.int(0, 12) * 5;
      const a = pick(r, [30, 35, 40, 45]);
      const b = pick(r, [10, 15, 20]);
      const c = pick(r, [30, 35, 40, 45]);
      const total = a + b + c;
      return setAfter(s, total, 5, T("ask.lessons", { a, b, c }), T("way.lessons"), T("explain.sum", { list: `${a} + ${b} + ${c}`, n: total, a: clock(s), d: dur(total), b: clock(s + total) }));
    },
    (r) => {
      const e = r.int(10, 21) * 60 + r.int(0, 12) * 5;
      const d = r.int(19, 48) * 5;
      return setAfter(
        e,
        -d,
        5,
        T("ask.departed", { n: d }),
        T("way.departed"),
        T("explain.departed", { n: d, d: dur(d), a: clock(e), b: clock(e - d) }),
        T("arrived", { time: clock(e) }),
      );
    },
  ],
  // 5: to the minute, matches and journeys of several parts, across midnight and back.
  [
    (r) => {
      const s = r.int(6, 20) * 60 + r.int(0, 60);
      const d = r.int(100, 281);
      return setAfter(s, d, 1, T("ask.after", { d: dur(d) }), T("way.after"), afterExplain(s, d));
    },
    (r, _d, n) => {
      const s = r.int(9, 18) * 60 + r.int(0, 60);
      if (n % 2 === 0) {
        const a = pick(r, [40, 45]);
        const b = pick(r, [10, 15]);
        const c = r.int(1, 8);
        const total = 2 * a + b + c;
        return setAfter(s, total, 1, T("ask.match", { a, b, c }), T("way.parts"), T("explain.sum", { list: `${a} + ${b} + ${a} + ${c}`, n: total, a: clock(s), d: dur(total), b: clock(s + total) }));
      }
      const parts = [r.int(17, 96), r.int(8, 40), r.int(17, 96)];
      const total = parts[0] + parts[1] + parts[2];
      return setAfter(
        s,
        total,
        1,
        T("ask.stages", { a: dur(parts[0]), b: dur(parts[1]), c: dur(parts[2]) }),
        T("way.parts"),
        T("explain.sum", { list: parts.join(" + "), n: total, a: clock(s), d: dur(total), b: clock(s + total) }),
      );
    },
    (r, _d, n) => {
      if (n % 2 === 0) {
        const s = r.int(21, 24) * 60 + r.int(0, 60);
        const d = r.int(70, 251);
        return setAfter(s, d, 1, T("ask.after", { d: dur(d) }), T("way.midnight"), afterExplain(s, d));
      }
      const e = r.int(0, 3) * 60 + r.int(0, 60);
      const d = r.int(100, 221);
      return setAfter(e, -d, 1, T("ask.before", { d: dur(d) }), T("way.midnight"), afterExplain(e, -d), T("now", { time: clock(e) }));
    },
  ],
  // 6: the angle between the hands at whole hours, at half hours, and the minute hand's turn.
  [
    (r) => {
      const k = r.int(1, 7);
      const a = 30 * k;
      const accept = k === 6 ? [360] : [k * 60, (12 - k) * 60];
      return {
        ask: T("ask.angleHour", { a }),
        target: deg(a),
        accept,
        twelve: true,
        step: 60,
        way: T("way.angle"),
        explain: k === 6 ? T("explain.angle6", { a }) : T("explain.angleHour", { a, k, j: 12 - k }),
      };
    },
    (r) => {
      const h = r.int(0, 6);
      const a = Math.abs(30 * h - 165);
      const times = [h * 60 + 30, (11 - h) * 60 + 30];
      return {
        ask: T("ask.angleHalf", { a }),
        target: deg(a),
        accept: times,
        twelve: true,
        step: 30,
        way: T("way.angleHalf"),
        explain: T("explain.angleHalf", { a, x: clock12(times[0]), y: clock12(times[1]) }),
      };
    },
    (r) => {
      const s = r.int(1, 12) * 60;
      const j = r.int(2, 18);
      const a = 30 * j;
      const m = 5 * j;
      return {
        ask: T("ask.rotate", { a }),
        target: from(at(s, true)),
        accept: [half(s + m)],
        twelve: true,
        step: 5,
        way: T("way.rotate"),
        explain: T("explain.rotate", { a, m, x: clock12(s), y: clock12(s + m) }),
      };
    },
  ],
  // 7: unit rates: whole, then not a whole number a minute, then decimals.
  [
    (r, _d, n) => rateClock(r, n, "whole"),
    (r, _d, n) => rateClock(r, n, "ratio"),
    (r, _d, n) => rateClock(r, n, "decimal"),
  ],
  // 8: cells that double, that grow by three or ten, a tank between two readings.
  [
    (r) => {
      const p = pick(r, [10, 15, 20, 25, 30]);
      const k = r.int(4, 9);
      const s = r.int(7, 16) * 60 + r.int(0, 12) * 5;
      return setAfter(s, k * p, 1, T("ask.cells", { p, b: 2, n: 2 ** k }), T("way.powers"), T("explain.powers", { b: 2, k: `2${sup(k)}`, n: 2 ** k, c: k, p, t: k * p, a: clock(s), e: clock(s + k * p) }));
    },
    (r) => {
      const b = pick(r, [3, 3, 9, 10]);
      const k = b === 3 ? r.int(3, 6) : b === 9 ? r.int(2, 4) : r.int(3, 7);
      const p = b === 9 ? 60 : pick(r, [5, 10, 12, 15, 20]);
      const s = r.int(7, 15) * 60 + r.int(0, 12) * 5;
      return setAfter(s, k * p, 1, T("ask.cells", { p, b, n: num(b ** k) }), T("way.powers"), T("explain.powers", { b, k: `${b}${sup(k)}`, n: num(b ** k), c: k, p, t: k * p, a: clock(s), e: clock(s + k * p) }));
    },
    (r) => {
      const m = r.int(2, 7);
      const v0 = r.int(2, 15) * 10;
      const s = r.int(7, 16) * 60 + r.int(0, 12) * 5;
      const g = pick(r, [10, 15, 20, 25, 30]);
      const x3 = g + r.int(10, 50);
      const v1 = v0 + m * g;
      const v3 = v0 + m * x3;
      return setAfter(
        s,
        x3,
        1,
        T("ask.tank", { t1: clock(s), v1: v0, t2: clock(s + g), v2: v1, v3 }),
        T("way.linear"),
        T("explain.tank", { v1: v0, v2: v1, g, m, f: `${m}x + ${v0}`, v3, x: x3, a: clock(s), e: clock(s + x3) }),
        null,
      );
    },
  ],
];

/** A printer or a tap that works at the same rate: how long until it has done all of it. */
function rateClock(r: Random, n: number, kind: "whole" | "ratio" | "decimal"): Spec {
  const s = r.int(8, 17) * 60 + r.int(0, 60);
  const unit = n % 2 === 0 ? "printer" : "tap";
  let t: number, a: number | string, total: number | string, minutes: number, explain: Text;
  if (kind === "whole") {
    const u = r.int(2, 7);
    t = r.int(2, 6);
    a = u * t;
    const T2 = r.int(12, 49);
    total = u * T2;
    minutes = T2;
    explain = T("explain.unitRate", { a, t, u, n: total, m: minutes, x: clock(s), y: clock(s + minutes) });
  } else if (kind === "ratio") {
    for (;;) {
      t = r.int(3, 10);
      const aa = r.int(4, 13);
      const N = r.int(aa + 1, aa * 6);
      if (gcd(aa, t) > 1 && aa % t !== 0 && N % aa !== 0 && (N * t) % aa === 0 && (N * t) / aa <= 90) {
        a = aa;
        total = N;
        minutes = (N * t) / aa;
        break;
      }
    }
    explain = T("explain.ratio", { a, t, n: total, k: num(Number(total) / Number(a)), m: minutes, x: clock(s), y: clock(s + minutes) });
  } else {
    const aa = pick(r, [0.5, 1.5, 2.5, 0.75, 1.2, 2.4]);
    t = r.int(2, 7);
    const k = r.int(6, 21);
    a = num(aa);
    total = num(aa * k);
    minutes = k * t;
    explain = T("explain.ratio", { a, t, n: total, k, m: minutes, x: clock(s), y: clock(s + minutes) });
  }
  return setAfter(s, minutes, 1, T(`ask.${unit}`, { t, a, n: total }), T("way.rate"), explain);
}

// ─── the read world: the hidden clock ────────────────────────────────────────────────────────────────────────────

/** Read the dial into the digital clock. */
function readSet(show: number, step: number, o: Partial<Spec> & { way: Text }): Spec {
  return { ask: T("ask.read"), show, accept: [half(show)], twelve: true, step, part: false, explain: readExplain(show), ...o };
}
/** Pick what the dial shows. */
function readPick(r: Random, show: number, right: Text, wrongs: Text[], o: { ask: Text; way: Text; explain: Text; count?: number }): Spec {
  return { ask: o.ask, show, way: o.way, explain: o.explain, ...choose(r, right, wrongs, o.count ?? 4) };
}
/** Times a child mixes this one up with: an hour off, the minutes the other way round. */
function nearTimes(m: number): number[] {
  const mm = wrap(m) % 60;
  const mirror = m - mm + (60 - mm) % 60;
  return [m + 60, m - 60, mirror, mirror + 60, mirror - 60, m + 30, m - 30].map(half).filter((x) => x !== half(m));
}

const angleType = (a: number) => (a < 90 ? "acute" : a === 90 ? "right" : a < 180 ? "obtuse" : "straight");
const ANGLE_TYPES = ["acute", "right", "obtuse", "straight"] as const;

function durationsNear(d: number): number[] {
  const h = Math.floor(d / 60);
  const m = d % 60;
  return [d + 60, d - 60, m ? h * 60 + (60 - m) : d + 30, d + 10, d - 10, d + 30].filter((x) => x > 0 && x !== d);
}

const readMenus: Maker[][] = [
  // 1: whole hours: three choices, four, then an hour or two later.
  [
    (r) => {
      const m = r.int(1, 13) * 60;
      // Reading the long hand for the hour gives 12.
      const wrongs = [h12(m) === 12 ? at(m + 60, true) : at(0, true), at(m + 60, true), at(m - 60, true)];
      return readPick(r, m, at(m, true), r.shuffle(wrongs), { ask: T("ask.whatTime"), way: T("way.hour"), explain: readExplain(m), count: 3 });
    },
    (r) => {
      const m = r.int(1, 13) * 60;
      return readPick(r, m, at(m), [at(m + 60), at(m - 60), at(h12(m) === 12 ? 60 : 0), at(m + 120)], { ask: T("ask.whatTime"), way: T("way.hour"), explain: readExplain(m) });
    },
    (r) => {
      const m = r.int(1, 10) * 60;
      const k = r.int(1, 3);
      const e = m + 60 * k;
      return readPick(r, m, at(e, true), [at(m, true), at(e + 60, true), at(e - 60 * (k + 1), true), at(e - 60, true)], {
        ask: T("ask.readLater", { n: k }),
        way: T("way.hoursAfter"),
        explain: T("explain.hoursAfter", { a: h12(m), n: k, b: h12(e), back: 0 }),
      });
    },
  ],
  // 2: whole and half hours, quarter hours (words), then the digital clock.
  [
    (r) => {
      const m = dialTime(r, 30);
      return readPick(r, m, at(m), nearTimes(m).map((x) => at(x)), { ask: T("ask.whatTime"), way: T("way.half"), explain: readExplain(m) });
    },
    (r) => {
      const m = r.int(0, 12) * 60 + pick(r, [15, 45]);
      return readPick(r, m, at(m), nearTimes(m).map((x) => at(x)), { ask: T("ask.whatTime"), way: T("way.quarter"), explain: readExplain(m) });
    },
    (r) => {
      const m = dialTime(r, 15);
      return readSet(m, 15, { way: T("way.digital") });
    },
  ],
  // 3: five minutes, to the minute on a Roman dial, the 24-hour day.
  [
    (r) => readSet(r.int(0, 12) * 60 + pick(r, [5, 10, 20, 25, 35, 40, 50, 55]), 5, { way: T("way.fives") }),
    (r) => {
      let mm = r.int(1, 60);
      if (mm % 5 === 0) mm += 3;
      return readSet(r.int(0, 12) * 60 + mm, 1, { roman: true, way: T("way.roman") });
    },
    (r) => {
      const m = r.int(5, 23) * 60 + r.int(0, 60);
      return { ask: T("ask.read24"), show: m, accept: [m], twelve: false, step: 1, part: true, way: T("way.day24"), explain: readExplain(m, true) };
    },
  ],
  // 4: the hands' angle as acute, right, obtuse or straight; at any five minutes; the time some minutes later.
  [
    (r) => {
      const type = pick(r, ANGLE_TYPES);
      const hours = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].filter((h) => angleType(handAngle(h * 60)) === type);
      const m = pick(r, hours) * 60;
      return angleTypePick(r, m);
    },
    (r) => {
      for (;;) {
        const m = r.int(0, 12) * 60 + r.int(1, 12) * 5;
        const a = handAngle(m);
        if (a >= 12 && (a <= 75 || (a >= 105 && a <= 165))) return angleTypePick(r, m);
      }
    },
    (r) => {
      const m = r.int(6, 20) * 60 + r.int(0, 12) * 5;
      const d = r.int(5, 35) * 5;
      return { ask: T("ask.readAfter", { d: dur(d) }), show: m, accept: [wrap(m + d)], twelve: false, step: 5, part: true, way: T("way.after"), explain: afterExplain(m, d) };
    },
  ],
  // 5: some minutes before, the time between the dial and a digital time, across midnight.
  [
    (r) => {
      const m = r.int(7, 21) * 60 + r.int(0, 60);
      const d = r.int(17, 100);
      return { ask: T("ask.readBefore", { d: dur(d) }), show: m, accept: [wrap(m - d)], twelve: false, step: 1, part: true, way: T("way.before"), explain: afterExplain(m, -d) };
    },
    (r) => {
      const m = r.int(6, 13) * 60 + r.int(10, 60);
      const mm = m % 60;
      // Two times in three the minutes have to be borrowed.
      const e = Math.floor(m / 60) * 60 + r.int(1, 7) * 60 + (r.int(0, 3) > 0 ? r.int(0, mm) : r.int(mm + 1, 60));
      const between = e - m;
      return {
        ask: T("ask.between", { time: clock(e) }),
        show: m,
        part: true,
        way: T("way.between"),
        explain: T("explain.between", { a: clock(m), b: clock(e), d: dur(between) }),
        ...choose(r, dur(between), durationsNear(between).map(dur), 4),
      };
    },
    (r, _d, n) => {
      if (n % 2 === 0) {
        const m = r.int(0, 2) * 60 + r.int(0, 60);
        const d = r.int(60, 201);
        return { ask: T("ask.readBefore", { d: dur(d) }), show: m, accept: [wrap(m - d)], twelve: false, step: 1, part: true, way: T("way.midnight"), explain: afterExplain(m, -d) };
      }
      const m = r.int(21, 24) * 60 + r.int(0, 60);
      const d = r.int(60, 201);
      return { ask: T("ask.readAfter", { d: dur(d) }), show: m, accept: [wrap(m + d)], twelve: false, step: 1, part: true, way: T("way.midnight"), explain: afterExplain(m, d) };
    },
  ],
  // 6: the angle in degrees at whole hours, at half hours, at any five minutes.
  [
    (r) => {
      const m = r.int(1, 12) * 60;
      const a = handAngle(m);
      return degreePick(r, m, a, [360 - a, a + 30, a - 30, a + 60], T("way.angle"), T("explain.angleRead", { k: Math.min(h12(m), 12 - h12(m)), a }));
    },
    (r) => {
      const m = r.int(0, 12) * 60 + 30;
      const a = handAngle(m);
      const naive = Math.abs(30 * (Math.floor(m / 60) % 12) - 180);
      return degreePick(r, m, a, [Math.min(naive, 360 - naive), 360 - a, a + 15, a - 15, a + 30], T("way.angleHalf"), T("explain.angleMoved", { a, m: 30, s: 15, h: h12(m) }));
    },
    (r) => {
      for (;;) {
        const m = r.int(0, 12) * 60 + r.int(1, 12) * 5;
        if (m % 30 === 0) continue;
        const a = handAngle(m);
        if (a < 10) continue;
        const raw = Math.abs(30 * (Math.floor(m / 60) % 12) - 6 * (m % 60));
        const naive = raw > 180 ? 360 - raw : raw;
        return degreePick(r, m, a, [naive, 360 - a, a + 30, a - 30, a + 5], T("way.angleMinute"), T("explain.angleMoved", { a: num(a), m: m % 60, s: num((m % 60) / 2), h: h12(m) }));
      }
    },
  ],
  // 7: a clock that runs fast or slow: by the day, by some hours, by some days.
  [
    (r) => drift(r, "day"),
    (r) => drift(r, "hours"),
    (r) => drift(r, "days"),
  ],
  // 8: the minute hand's angle f(x) = 6x, the hour hand's 30h + 0,5x, the time from the hour hand's turn.
  [
    (r) => {
      const mm = r.int(4, 56);
      const m = r.int(0, 12) * 60 + mm;
      const a = 6 * mm;
      return degreePick(r, m, a, [5 * mm, a + 30, 360 - a, a - 30, 6 * (mm + 5)], T("way.minuteFn"), T("explain.minuteFn", { x: mm, a }), T("ask.minuteFn"));
    },
    (r) => {
      const h = r.int(1, 12);
      const mm = 2 * r.int(2, 29);
      const m = h * 60 + mm;
      const a = 30 * h + mm / 2;
      return degreePick(r, m, a, [30 * h, 30 * h + mm, 30 * (h + 1), a + 30, 6 * mm], T("way.hourFn"), T("explain.hourFn", { h, x: mm, a, b: 30 * h, c: mm / 2 }), T("ask.hourFn"));
    },
    (r) => {
      const h = r.int(1, 12);
      const mm = 2 * r.int(1, 30);
      const a = 30 * h + mm / 2;
      const m = h * 60 + mm;
      return { ask: T("ask.hourTurned", { a }), show: -1, accept: [half(m)], twelve: true, step: 1, way: T("way.hourFn"), explain: T("explain.hourTurned", { a, h, r: mm / 2, m: mm, time: clock12(m) }) };
    },
  ],
];

function angleTypePick(r: Random, m: number): Spec {
  const a = handAngle(m);
  const type = angleType(a);
  return {
    ask: T("ask.angleType"),
    show: m,
    way: T("way.angleType"),
    explain: T("explain.angleType", { a: num(a), type: T(`angle.${type}`) }),
    choices: ANGLE_TYPES.map((k) => T(`angle.${k}`)),
    right: ANGLE_TYPES.indexOf(type),
  };
}

function degreePick(r: Random, m: number, right: number, wrongs: number[], way: Text, explain: Text, ask = T("ask.angleDeg")): Spec {
  const fine = wrongs.filter((w) => w > 0 && w <= 360 && w !== right);
  return { ask, show: m, way, explain, ...choose(r, deg(right), fine.map(deg), 4) };
}

/** A clock set right now, that runs slow or fast: what it shows some days later at this same moment. */
function drift(r: Random, kind: "day" | "hours" | "days"): Spec {
  const m = r.int(0, 12) * 60 + r.int(0, 60);
  const slow = r.int(0, 2) === 0;
  let k: number, total: number, ask: Text, explain: Text;
  if (kind === "day") {
    k = r.int(2, 6);
    const days = r.int(3, 11);
    total = k * days;
    ask = T(slow ? "ask.slowDay" : "ask.fastDay", { k, n: days });
    explain = T(slow ? "explain.slow" : "explain.fast", { list: `${days} × ${k}`, t: total, time: clock12(m + (slow ? -total : total)) });
  } else if (kind === "hours") {
    const p = pick(r, [4, 6, 8, 12]);
    k = r.int(1, 4);
    const days = r.int(2, 8);
    total = ((24 * days) / p) * k;
    if (total > 90) return drift(r, kind);
    ask = T(slow ? "ask.slowHours" : "ask.fastHours", { p, k, n: days });
    explain = T(slow ? "explain.slow" : "explain.fast", { list: `${24 * days} ÷ ${p} × ${k}`, t: total, time: clock12(m + (slow ? -total : total)) });
  } else {
    const p = r.int(2, 5);
    k = r.int(1, 8);
    if (k % p === 0) k++;
    const days = p * r.int(2, 6) + 0;
    total = (days / p) * k;
    if (total > 90) return drift(r, kind);
    ask = T(slow ? "ask.slowDays" : "ask.fastDays", { p, k, n: days });
    explain = T(slow ? "explain.slow" : "explain.fast", { list: `${days} ÷ ${p} × ${k}`, t: total, time: clock12(m + (slow ? -total : total)) });
  }
  return { ask, show: m, accept: [half(m + (slow ? -total : total))], twelve: true, step: 1, part: false, way: T("way.drift"), explain };
}

// ─── the train world ─────────────────────────────────────────────────────────────────────────────────────────────

function trainSpec(r: Random, start: number, elapsed: number, step: number, ask: Text, trip: Text | null, way: Text, explain: Text): Spec {
  const extra = step >= 30 ? r.int(2, 4) : r.int(4, 12);
  return { ask, start, elapsed, step, range: elapsed + extra * step, trip, way, explain };
}
const trip = (d: Text) => T("tripText", { d });
const arriveExplain = (start: number, elapsed: number) => T("explain.arrive", { a: clock(start), d: dur(elapsed), b: clock(start + elapsed) });

const trainMenus: Maker[][] = [
  // 1: whole hours before noon: one, two or three, four to six.
  [
    [1, 1],
    [2, 3],
    [4, 6],
  ].map(
    ([lo, hi]): Maker =>
      (r) => {
        const k = r.int(lo, hi + 1);
        const s = r.int(6, 13 - k) * 60;
        return trainSpec(r, s, 60 * k, 60, T("ask.trainHours", { h: T(`hourLoc.${h12(s)}`), n: k }), trip(dur(60 * k)), T("way.hoursAfter"), T("explain.hoursAfter", { a: h12(s), n: k, b: h12(s + 60 * k), back: 0 }));
      },
  ),
  // 2: half hours, quarter hours, an hour and some quarters.
  [
    (r) => {
      const s = r.int(7, 11) * 60 + pick(r, [0, 30]);
      const e = pick(r, [30, 60, 90]);
      return trainSpec(r, s, e, 30, T("ask.trainGo"), trip(durWord(e)), T("way.lasts"), arriveExplain(s, e));
    },
    (r) => {
      const s = r.int(7, 11) * 60 + pick(r, [0, 15, 30, 45]);
      const e = pick(r, [15, 45, 75]);
      return trainSpec(r, s, e, 15, T("ask.trainGo"), trip(durWord(e)), T("way.lasts"), arriveExplain(s, e));
    },
    (r) => {
      const s = r.int(7, 11) * 60 + pick(r, [15, 30, 45]);
      const e = pick(r, [90, 105, 120, 135, 150, 165]);
      return trainSpec(r, s, e, 15, T("ask.trainGo"), trip(durWord(e)), T("way.lasts"), arriveExplain(s, e));
    },
  ],
  // 3: minutes past the hour, hours and minutes, seconds.
  [
    (r) => {
      const s = r.int(7, 20) * 60 + r.int(6, 12) * 5;
      const e = r.int(5, 12) * 5;
      return trainSpec(r, s, e, 5, T("ask.trainGo"), trip(dur(e)), T("way.after"), arriveExplain(s, e));
    },
    (r) => {
      const s = r.int(7, 20) * 60 + r.int(0, 12) * 5;
      const e = 60 + r.int(1, 12) * 5;
      return trainSpec(r, s, e, 5, T("ask.trainGo"), trip(dur(e)), T("way.after"), arriveExplain(s, e));
    },
    (r) => {
      const s = r.int(7, 20) * 60 + r.int(0, 12) * 5;
      const e = r.int(2, 19) * 5;
      return trainSpec(r, s, e, 5, T("ask.trainGo"), trip(T("dur.s", { s: num(e * 60) })), T("way.seconds"), T("explain.seconds", { s: num(e * 60), m: e, a: clock(s), b: clock(s + e) }));
    },
  ],
  // 4: stops of the same length, journeys with a break, a fraction of the way.
  [
    (r) => {
      const s = r.int(7, 17) * 60 + r.int(0, 12) * 5;
      const k = r.int(3, 6);
      const a = r.int(3, 8) * 5;
      return trainSpec(r, s, k * a, 5, T("ask.trainStops", { k, a }), null, T("way.times"), T("explain.times", { k, a, t: k * a, d: dur(k * a), x: clock(s), y: clock(s + k * a) }));
    },
    (r) => {
      const s = r.int(6, 14) * 60 + r.int(0, 12) * 5;
      const a = 60 + r.int(1, 12) * 5;
      const b = r.int(2, 8) * 5;
      const c = 60 + r.int(1, 12) * 5;
      const t = a + b + c;
      return trainSpec(r, s, t, 5, T("ask.trainBreak", { a: dur(a), b, c: dur(c) }), null, T("way.parts"), T("explain.sum", { list: `${a} + ${b} + ${c}`, n: t, a: clock(s), d: dur(t), b: clock(s + t) }));
    },
    (r) => {
      const s = r.int(7, 16) * 60 + r.int(0, 12) * 5;
      const [p, q] = pick(r, [[1, 2], [1, 3], [1, 4], [1, 5], [2, 3], [3, 4], [2, 5]] as const);
      const u = 5 * r.int(2, 9);
      const whole = q * u;
      const part = p * u;
      return trainSpec(r, s, whole, 5, T("ask.trainFraction", { f: `${p}/${q}`, a: part }), null, T("way.fraction"), p === 1
          ? T("explain.fractionUnit", { f: `${p}/${q}`, a: part, q, t: whole, x: clock(s), y: clock(s + whole) })
          : T("explain.fraction", { f: `${p}/${q}`, a: part, p, u, q, t: whole, x: clock(s), y: clock(s + whole) }));
    },
  ],
  // 5: to the minute, overnight, with a change of trains.
  [
    (r) => {
      const s = r.int(6, 18) * 60 + r.int(0, 60);
      const e = r.int(100, 281);
      return trainSpec(r, s, e, 1, T("ask.trainGo"), trip(dur(e)), T("way.after"), arriveExplain(s, e));
    },
    (r) => {
      const s = r.int(21, 24) * 60 + r.int(0, 60);
      const e = r.int(DAY - s + 10, DAY - s + 241);
      return trainSpec(r, s, e, 1, T("ask.trainGo"), trip(dur(e)), T("way.midnight"), arriveExplain(s, e));
    },
    (r) => {
      const s = r.int(6, 14) * 60 + r.int(0, 60);
      const a = r.int(61, 160);
      const b = r.int(12, 49);
      const c = r.int(61, 160);
      const t = a + b + c;
      return trainSpec(r, s, t, 1, T("ask.trainChange", { a: dur(a), b, c: dur(c) }), null, T("way.parts"), T("explain.sum", { list: `${a} + ${b} + ${c}`, n: t, a: clock(s), d: dur(t), b: clock(s + t) }));
    },
  ],
  // 6: so many kilometres a minute, an hour; so many kilometres in so many minutes.
  [
    (r) => {
      const s = r.int(7, 19) * 60 + r.int(0, 60);
      const v = r.int(2, 6);
      const t = r.int(17, 61);
      return trainSpec(r, s, t, 1, T("ask.speedMinute", { v, d: v * t }), null, T("way.speed"), T("explain.speed", { d: v * t, v, t, x: clock(s), y: clock(s + t) }));
    },
    (r) => {
      const s = r.int(7, 18) * 60 + r.int(0, 60);
      for (;;) {
        const V = pick(r, [60, 72, 80, 90, 100, 120, 150]);
        const t = r.int(30, 181);
        if ((V * t) % 60 !== 0 || t % 60 === 0) continue;
        const D = (V * t) / 60;
        return trainSpec(r, s, t, 1, T("ask.speedHour", { v: V, d: D }), null, T("way.speedHour"), T("explain.speedHour", { d: D, v: V, h: num(D / V), t, x: clock(s), y: clock(s + t) }));
      }
    },
    (r) => {
      const s = r.int(7, 19) * 60 + r.int(0, 60);
      for (;;) {
        const a = r.int(3, 10);
        const t = r.int(2, 8);
        if (a % t === 0 || t % a === 0) continue;
        const k = r.int(4, 16);
        if (k * t > 100) continue;
        return trainSpec(r, s, k * t, 1, T("ask.ratioTrain", { a, t, d: a * k }), null, T("way.ratio"), T("explain.ratioTrain", { a, t, d: a * k, k, m: k * t, x: clock(s), y: clock(s + k * t) }));
      }
    },
  ],
  // 7: unit rate when the way is not a multiple, decimals, two stretches at two rates.
  [
    (r) => {
      const s = r.int(7, 19) * 60 + r.int(0, 60);
      for (;;) {
        const a = r.int(4, 13);
        const t = r.int(3, 18);
        const D = r.int(a + 1, a * 8);
        if (gcd(a, t) === 1 || a % t === 0 || D % a === 0 || (D * t) % a !== 0 || (D * t) / a > 120) continue;
        const m = (D * t) / a;
        return trainSpec(r, s, m, 1, T("ask.ratioTrain", { a, t, d: D }), null, T("way.unitRate"), T("explain.unitTrain", { a, t, d: D, u: `${t / gcd(t, a)}/${a / gcd(t, a)}`, m, x: clock(s), y: clock(s + m) }));
      }
    },
    (r) => {
      const s = r.int(7, 19) * 60 + r.int(0, 60);
      const a = pick(r, [0.5, 1.5, 2.5, 1.2, 0.8, 2.4, 3.5]);
      const t = r.int(1, 5);
      const k = r.int(8, Math.min(31, Math.floor(120 / t) + 1));
      return trainSpec(r, s, k * t, 1, T("ask.ratioTrain", { a: num(a), t, d: num(a * k) }), null, T("way.unitRate"), T("explain.ratioTrain", { a: num(a), t, d: num(a * k), k, m: k * t, x: clock(s), y: clock(s + k * t) }));
    },
    (r) => {
      const s = r.int(7, 18) * 60 + r.int(0, 60);
      const a1 = r.int(2, 7), t1 = r.int(2, 6), k1 = r.int(3, 9);
      let a2 = r.int(2, 7), t2 = r.int(2, 6);
      if (a2 * t1 === a1 * t2) [a2, t2] = [a2 + 1, t2];
      const k2 = r.int(3, 9);
      const m = k1 * t1 + k2 * t2;
      return trainSpec(
        r,
        s,
        m,
        1,
        T("ask.twoRates", { d1: a1 * k1, a1, t1, d2: a2 * k2, a2, t2 }),
        null,
        T("way.parts"),
        T("explain.twoRates", { m1: k1 * t1, m2: k2 * t2, m, x: clock(s), y: clock(s + m) }),
      );
    },
  ],
  // 8: f(x) = mx, f(x) = mx + n, the rule from two readings.
  [
    (r) => {
      const s = r.int(7, 19) * 60 + r.int(0, 60);
      const m = r.int(2, 6);
      const x = r.int(15, 61);
      return trainSpec(r, s, x, 1, T("ask.lineFrom0", { m, d: m * x }), null, T("way.linear"), T("explain.line", { f: `${m}x`, d: m * x, x, eq: `${m}x = ${m * x}`, a: clock(s), b: clock(s + x) }));
    },
    (r) => {
      const s = r.int(7, 19) * 60 + r.int(0, 60);
      const m = r.int(2, 6);
      const c = r.int(3, 30);
      const x = r.int(15, 61);
      return trainSpec(r, s, x, 1, T("ask.lineFromN", { m, c, d: m * x + c }), null, T("way.linear"), T("explain.line", { f: `${m}x + ${c}`, d: m * x + c, x, eq: `${m}x + ${c} = ${m * x + c}`, a: clock(s), b: clock(s + x) }));
    },
    (r) => {
      const s = r.int(7, 19) * 60 + r.int(0, 60);
      const m = r.int(2, 6);
      const c = r.int(0, 25);
      const x1 = r.int(3, 15);
      const x2 = x1 + r.int(5, 20);
      const x = x2 + r.int(8, 40);
      return trainSpec(
        r,
        s,
        x,
        1,
        T("ask.lineTable", { x1, y1: m * x1 + c, x2, y2: m * x2 + c, d: m * x + c }),
        null,
        T("way.linearTable"),
        T("explain.lineTable", { dy: m * (x2 - x1), dx: x2 - x1, m, c, f: c ? `${m}x + ${c}` : `${m}x`, d: m * x + c, x, a: clock(s), b: clock(s + x) }),
      );
    },
  ],
];

// ─── the calendar world ──────────────────────────────────────────────────────────────────────────────────────────

const YEARS = [2025, 2026, 2027, 2029, 2030];
function someDate(r: Random, minDay = 1, maxDay = 28): DateCode {
  return dateCode(pick(r, YEARS), r.int(1, 13), r.int(minDay, maxDay + 1));
}
function calendarSpec(first: DateCode, days: number, ask: Text, way: Text, explain: Text): Spec {
  return { ask, firstDate: first, days, way, explain };
}
const daysExplain = (first: DateCode, days: number) => T(days >= 0 ? "explain.daysLater" : "explain.daysBefore", { n: Math.abs(days), a: dateT(first), b: dateT(addDays(first, days)) });
function addMonths(code: DateCode, k: number): DateCode {
  const { y, m, d } = dateParts(code);
  const total = y * 12 + (m - 1) + k;
  return dateCode(Math.floor(total / 12), (total % 12) + 1, d);
}
const between = (a: DateCode, b: DateCode) => {
  let n = 0;
  for (let c = a; c !== b && n < 2000; c = addDays(c, 1)) n++;
  return n;
};

const calendarMenus: Maker[][] = [
  // 1: tomorrow, two or three days or yesterday, the next of a weekday.
  [
    (r) => {
      const f = someDate(r, 2, 24);
      return calendarSpec(f, 1, T("ask.tomorrow", { day: dayT(f) }), T("way.week"), T("explain.tomorrow", { a: dayT(f), b: dayT(addDays(f, 1)) }));
    },
    (r, _d, n) => {
      const f = someDate(r, 2, 24);
      if (n % 3 === 2) return calendarSpec(f, -1, T("ask.yesterday", { day: dayT(f) }), T("way.week"), T("explain.yesterday", { a: dayT(f), b: dayT(addDays(f, -1)) }));
      const k = r.int(2, 4);
      return calendarSpec(f, k, T("ask.daysLater1", { day: dayT(f), n: k }), T("way.week"), T("explain.weekdays", { n: k, a: dayT(f), b: dayT(addDays(f, k)) }));
    },
    (r) => {
      const f = someDate(r, 2, 21);
      const k = r.int(2, 8);
      const g = addDays(f, k);
      return calendarSpec(f, k, T("ask.nextWeekday", { day: dayT(f), next: dayT(g) }), T("way.week"), T("explain.weekdays", { n: k, a: dayT(f), b: dayT(g) }));
    },
  ],
  // 2: one or two weeks, weeks and days or days back, a month later.
  [
    (r) => {
      const f = someDate(r);
      const w = r.int(1, 3);
      return calendarSpec(f, 7 * w, T("ask.weeksLater", { date: dateT(f), w }), T("way.weeks"), T("explain.weeks", { w, n: 7 * w, b: dateT(addDays(f, 7 * w)) }));
    },
    (r, _d, n) => {
      const f = someDate(r);
      if (n % 2 === 1) {
        const k = r.int(3, 7);
        return calendarSpec(f, -k, T("ask.daysBefore", { date: dateT(f), n: k }), T("way.back"), daysExplain(f, -k));
      }
      const k = r.int(1, 7);
      return calendarSpec(f, 7 + k, T("ask.weekDays", { date: dateT(f), w: 1, n: k }), T("way.weeks"), T("explain.weekDays", { w: 1, n: k, t: 7 + k, b: dateT(addDays(f, 7 + k)) }));
    },
    (r, _d, n) => {
      const f = someDate(r);
      const back = n % 3 === 2;
      const g = addMonths(f, back ? -1 : 1);
      return calendarSpec(f, back ? -between(g, f) : between(f, g), T(back ? "ask.monthBefore" : "ask.monthLater", { date: dateT(f) }), T("way.month"), T("explain.month", { b: dateT(g) }));
    },
  ],
  // 3: weeks and days across months, the end of February, days back.
  [
    (r) => {
      const f = someDate(r, 8, 28);
      const w = r.int(2, 5);
      const k = r.int(0, 7);
      return calendarSpec(f, 7 * w + k, k ? T("ask.weekDays", { date: dateT(f), w, n: k }) : T("ask.weeksLater", { date: dateT(f), w }), T("way.weeks"), T("explain.weekDays", { w, n: k, t: 7 * w + k, b: dateT(addDays(f, 7 * w + k)) }));
    },
    (r) => {
      const y = pick(r, [2027, 2028, 2029, 2032]);
      const f = dateCode(y, 2, r.int(18, daysInMonth(y, 2) + 1));
      const k = r.int(4, 14);
      return calendarSpec(f, k, T("ask.daysLater", { date: dateT(f), n: k }), T("way.february"), T("explain.february", { y, k: daysInMonth(y, 2), n: k, b: dateT(addDays(f, k)) }));
    },
    (r) => {
      const f = someDate(r, 2, 20);
      const k = r.int(10, 31);
      return calendarSpec(f, -k, T("ask.daysBefore", { date: dateT(f), n: k }), T("way.back"), daysExplain(f, -k));
    },
  ],
  // 4: many days, weeks back and forth, a holiday counted with its first day.
  [
    (r) => {
      const f = someDate(r);
      const k = r.int(35, 76);
      return calendarSpec(f, k, T("ask.daysLater", { date: dateT(f), n: k }), T("way.months"), daysExplain(f, k));
    },
    (r, _d, n) => {
      const f = someDate(r);
      const w = r.int(5, 10);
      const back = n % 2 === 1;
      return calendarSpec(f, back ? -7 * w : 7 * w, T(back ? "ask.weeksBefore" : "ask.weeksLater", { date: dateT(f), w }), T("way.weeksTimes"), T("explain.weeksTimes", { w, n: 7 * w, b: dateT(addDays(f, back ? -7 * w : 7 * w)) }));
    },
    (r) => {
      const f = someDate(r);
      const k = r.int(10, 31);
      return calendarSpec(f, k - 1, T("ask.holiday", { date: dateT(f), n: k }), T("way.inclusive"), T("explain.inclusive", { n: k, m: k - 1, b: dateT(addDays(f, k - 1)) }));
    },
  ],
  // 5: months and days, a hundred days back, a book read a few pages a day.
  [
    (r) => {
      const f = someDate(r);
      const a = r.int(1, 4);
      const b = r.int(5, 21);
      const mid = addMonths(f, a);
      const e = addDays(mid, b);
      return calendarSpec(f, between(f, e), T("ask.monthsDays", { date: dateT(f), a, b }), T("way.monthsDays"), T("explain.monthsDays", { a, b, m: dateT(mid), e: dateT(e) }));
    },
    (r) => {
      const f = someDate(r);
      const k = r.int(60, 121);
      return calendarSpec(f, -k, T("ask.daysBefore", { date: dateT(f), n: k }), T("way.back"), daysExplain(f, -k));
    },
    (r) => {
      const f = someDate(r);
      const p = r.int(8, 26);
      const days = r.int(12, 36);
      return calendarSpec(f, days - 1, T("ask.book", { date: dateT(f), n: p * days, p }), T("way.book"), T("explain.book", { n: p * days, p, k: days, m: days - 1, b: dateT(addDays(f, days - 1)) }));
    },
  ],
  // 6: common multiples (MAT.6.1.4): small, bigger, the second time.
  [
    (r) => lcmTask(r, 2, 7, 1),
    (r) => lcmTask(r, 6, 16, 1),
    (r) => lcmTask(r, 2, 10, 2),
  ],
  // 7: a unit rate, rates as fractions, an equation.
  [
    (r) => {
      const f = someDate(r);
      for (;;) {
        const t = r.int(2, 7);
        const a = r.int(2, 8);
        if (a % t === 0 || t % a === 0) continue;
        const k = r.int(3, 11);
        return calendarSpec(f, k * t, T("ask.grow", { date: dateT(f), t, a, n: a * k }), T("way.grow"), T("explain.grow", { n: a * k, a, k, t, d: k * t, b: dateT(addDays(f, k * t)) }));
      }
    },
    (r) => {
      const f = someDate(r);
      const [p, q] = pick(r, [[2, 3], [3, 4], [3, 5], [2, 5], [4, 5]] as const);
      const k = r.int(3, 13);
      const days = k * q;
      return calendarSpec(f, days, T("ask.snail", { date: dateT(f), f: `${p}/${q}`, n: k * p }), T("way.divideFraction"), T("explain.snail", { n: k * p, f: `${p}/${q}`, d: days, b: dateT(addDays(f, days)) }));
    },
    (r) => {
      const f = someDate(r);
      const a = r.int(2, 6);
      const x = r.int(8, 26);
      const b = r.int(-9, 15) || 4;
      const c = a * x + b;
      const eq = b > 0 ? `${a}x + ${b} = ${c}` : `${a}x − ${-b} = ${c}`;
      return calendarSpec(f, x, T("ask.equation", { date: dateT(f), eq }), T("way.equation"), T("explain.equation", { eq, ax: `${a}x = ${a * x}`, x, b: dateT(addDays(f, x)) }));
    },
  ],
  // 8: powers, square roots, the n-th term of a linear rule.
  [
    (r) => {
      const f = someDate(r);
      const [b, k] = pick(r, [[2, 4], [2, 5], [2, 6], [3, 3], [4, 3], [5, 2], [6, 2], [7, 2], [8, 2], [3, 4]] as const);
      return calendarSpec(f, b ** k, T("ask.power", { date: dateT(f), p: `${b}${sup(k)}` }), T("way.powers"), T("explain.power", { p: `${b}${sup(k)}`, n: b ** k, b: dateT(addDays(f, b ** k)) }));
    },
    (r, _d, n) => {
      const f = someDate(r);
      if (n % 2 === 0) {
        const w = r.int(3, 10);
        return calendarSpec(f, 7 * w, T("ask.rootWeeks", { date: dateT(f), s: w * w }), T("way.root"), T("explain.rootWeeks", { s: w * w, w, n: 7 * w, b: dateT(addDays(f, 7 * w)) }));
      }
      const k = r.int(10, 21);
      return calendarSpec(f, -k, T("ask.rootBefore", { date: dateT(f), s: k * k }), T("way.root"), T("explain.root", { s: k * k, k, b: dateT(addDays(f, -k)) }));
    },
    (r) => {
      const f = someDate(r);
      const m = r.int(2, 6);
      const c = r.int(-3, 7);
      const k = r.int(5, 13);
      const rule = c === 0 ? `${m}n` : c > 0 ? `${m}n + ${c}` : `${m}n − ${-c}`;
      const days = m * k + c;
      return calendarSpec(f, days, T("ask.nthTerm", { date: dateT(f), rule, k }), T("way.nthTerm"), T("explain.nthTerm", { rule, k, n: days, b: dateT(addDays(f, days)) }));
    },
  ],
];

function lcmTask(r: Random, lo: number, hi: number, times: number): Spec {
  const f = someDate(r);
  for (;;) {
    const a = r.int(lo, hi);
    const b = r.int(lo, hi);
    if (a >= b || b % a === 0) continue;
    const L = lcm(a, b);
    if (L * times > 70 || (lo >= 6 && gcd(a, b) === 1)) continue;
    const list = [1, 2, 3].map((i) => i * L).join(", ");
    return calendarSpec(
      f,
      L * times,
      T(times === 1 ? "ask.lcm" : "ask.lcm2", { date: dateT(f), a, b }),
      T("way.lcm"),
      T(times === 1 ? "explain.lcm" : "explain.lcm2", { a, b, list, l: L, n: L * times, d: dateT(addDays(f, L * times)) }),
    );
  }
}

// ─── the route world: put things in order ───────────────────────────────────────────────────────────────────────

interface Item {
  key: number;
  label: Text;
  shown?: Text | null;
}
/** The plan: items with keys far enough apart, shuffled so they don't already stand in order. */
function routeSpec(r: Random, items: Item[], ask: Text, way: Text, explain: Text): Spec {
  let events = r.shuffle(items.map((it, id) => ({ id, minute: it.key, label: it.label, shown: it.shown ?? null })));
  for (let i = 0; i < 5 && events.every((e, j) => j === 0 || events[j - 1].minute < e.minute); i++) events = r.shuffle(events);
  return { ask, way, explain, events };
}
/** `count` of the pool, no two keys closer than `gap`. */
function spread(r: Random, pool: Item[], count: number, gap = 0, near?: (a: Item, b: Item) => boolean): Item[] {
  for (let tries = 0; tries < 200; tries++) {
    const out = r.shuffle(pool).slice(0, count);
    const ok = out.every((a, i) => out.every((b, j) => i === j || (Math.abs(a.key - b.key) > gap && !(near && near(a, b)))));
    if (ok) return out;
  }
  return r.shuffle(pool).slice(0, count);
}
const TOWER = [1, 2, 3, 4, 5, 6, 7, 8, 9];
const activity = (id: number) => T(`event.${id}`);
/** The tower's activities (not breakfast), one each. */
const activities = (r: Random, count: number) => r.shuffle(TOWER).slice(0, count).map(activity);
/** The parts of the day and what fits each. */
const DAY_PARTS: [string, number[]][] = [
  ["morning", [0, 10]],
  ["noon", [11]],
  ["afternoon", [12, 13]],
  ["evening", [14, 15]],
  ["night", [16]],
];

/** Lengths, with what each is in minutes: units a grade uses. */
const g2Lengths: Item[] = [
  { key: 1, label: T("dur.m", { m: 1 }) },
  { key: 15, label: T("dur.quarter") },
  { key: 30, label: T("dur.half") },
  { key: 60, label: T("dur.h", { h: 1 }) },
  { key: 1440, label: T("unit.day", { n: 1 }) },
  { key: 10080, label: T("unit.week", { n: 1 }) },
  { key: 43200, label: T("unit.month", { n: 1 }) },
  { key: 129600, label: T("unit.season", { n: 1 }) },
  { key: 525600, label: T("unit.year", { n: 1 }) },
];

function g3Lengths(r: Random): Item[] {
  const out: Item[] = [];
  for (const m of r.shuffle([20, 35, 45, 50, 70, 75, 80, 90, 100, 110, 120, 150, 180])) {
    const as = r.int(0, 3);
    out.push({ key: m * 60, label: as === 0 || m < 60 ? T("dur.m", { m }) : dur(m) });
  }
  for (const s of [30, 90, 120, 150, 200, 300]) out.push({ key: s, label: T("dur.s", { s }) });
  return out;
}
const g3Days: Item[] = [
  { key: 10, label: T("unit.day", { n: 10 }) },
  { key: 14, label: T("unit.week", { n: 2 }) },
  { key: 18, label: T("unit.weekDay", { w: 2, n: 4 }) },
  { key: 21, label: T("unit.week", { n: 3 }) },
  { key: 25, label: T("unit.day", { n: 25 }) },
  { key: 30.5, label: T("unit.month", { n: 1 }) },
  { key: 45, label: T("unit.day", { n: 45 }) },
  { key: 60.5, label: T("unit.month", { n: 2 }) },
  { key: 84, label: T("unit.week", { n: 12 }) },
  { key: 100, label: T("unit.day", { n: 100 }) },
  { key: 365, label: T("unit.year", { n: 1 }) },
  { key: 350, label: T("unit.week", { n: 50 }) },
];
function g4Lengths(r: Random): Item[] {
  // In hours.
  const out: Item[] = [];
  for (const d of r.shuffle([1, 2, 3, 4, 5]).slice(0, 3)) out.push({ key: 24 * d, label: T("unit.day", { n: d }) });
  for (const h of r.shuffle([30, 40, 50, 60, 80, 100, 130]).slice(0, 3)) out.push({ key: h, label: T("dur.h", { h }) });
  for (const h of r.shuffle([10, 20, 25, 36, 45, 70]).slice(0, 2)) out.push({ key: h, label: T("dur.m", { m: num(h * 60) }) });
  out.push({ key: 168, label: T("unit.week", { n: 1 }) });
  return out;
}
const g4Fractions: Item[] = [
  { key: 10, label: T("fracOf.hour", { f: "1/6" }) },
  { key: 15, label: T("fracOf.hour", { f: "1/4" }) },
  { key: 20, label: T("fracOf.hour", { f: "1/3" }) },
  { key: 25, label: T("dur.m", { m: 25 }) },
  { key: 30, label: T("fracOf.hour", { f: "1/2" }) },
  { key: 40, label: T("fracOf.hour", { f: "2/3" }) },
  { key: 45, label: T("fracOf.hour", { f: "3/4" }) },
  { key: 50, label: T("dur.m", { m: 50 }) },
  { key: 360, label: T("fracOf.day", { f: "1/4" }) },
  { key: 480, label: T("fracOf.day", { f: "1/3" }) },
  { key: 720, label: T("fracOf.day", { f: "1/2" }) },
];
const g5Decimals: Item[] = [
  { key: 45, label: T("decHour", { h: num(0.75) }) },
  { key: 72, label: T("decHour", { h: num(1.2) }) },
  { key: 90, label: T("decHour", { h: num(1.5) }) },
  { key: 135, label: T("decHour", { h: num(2.25) }) },
  { key: 150, label: T("decHour", { h: num(2.5) }) },
  { key: 60, label: T("dur.m", { m: 60 }) },
  { key: 100, label: T("dur.m", { m: 100 }) },
  { key: 130, label: dur(130) },
  { key: 160, label: T("dur.m", { m: 160 }) },
  { key: 50, label: T("dur.m", { m: 50 }) },
  { key: 105, label: dur(105) },
];
const g8Powers: Item[] = [
  { key: 64, label: T("unit.sec", { n: `2${sup(6)}` }) },
  { key: 81, label: T("unit.sec", { n: `3${sup(4)}` }) },
  { key: 125, label: T("unit.sec", { n: `5${sup(3)}` }) },
  { key: 1000, label: T("unit.sec", { n: `10${sup(3)}` }) },
  { key: 1024, label: T("unit.sec", { n: `2${sup(10)}` }) },
  { key: 1920, label: T("unit.min", { n: `2${sup(5)}` }) },
  { key: 2160, label: T("unit.min", { n: `6${sup(2)}` }) },
  { key: 6000, label: T("unit.min", { n: `10${sup(2)}` }) },
  { key: 3600, label: T("dur.h", { h: 1 }) },
  { key: 10000, label: T("unit.sec", { n: `10${sup(4)}` }) },
  { key: 7290, label: T("unit.sec", { n: `9${sup(4)}` }) },
  { key: 15360, label: T("unit.min", { n: `4${sup(4)}` }) },
];
const sci = (a: number, k: number) => `${num(a)} · 10${sup(k)}`;
const g8Science: Item[] = [
  { key: 3600, label: T("unit.sec", { n: sci(3.6, 3) }) },
  { key: 7200, label: T("unit.min", { n: sci(1.2, 2) }) },
  { key: 5000, label: T("unit.sec", { n: sci(5, 3) }) },
  { key: 1500, label: T("unit.min", { n: sci(2.5, 1) }) },
  { key: 4800, label: T("unit.sec", { n: sci(4.8, 3) }) },
  { key: 5400, label: T("unit.min", { n: sci(9, 1) }) },
  { key: 9000, label: T("unit.hour", { n: sci(2.5, 0) }) },
  { key: 12000, label: T("unit.sec", { n: sci(1.2, 4) }) },
  { key: 2400, label: T("unit.min", { n: sci(4, 1) }) },
  { key: 18000, label: T("unit.min", { n: sci(3, 2) }) },
];

const routeMenus: Maker[][] = [
  // 1: the parts of the day (three, four), whole hours of a morning.
  [
    (r) => partsOfDay(r, 3),
    (r) => partsOfDay(r, 4),
    (r) => {
      const hours = r.shuffle([7, 8, 9, 10, 11]).slice(0, 4);
      const names = activities(r, 4);
      return routeSpec(r, hours.map((h, i) => ({ key: h * 60, label: names[i], shown: at(h * 60, true) })), T("ask.orderTime"), T("way.orderHours"), T("explain.orderTime"));
    },
  ],
  // 2: digital times of a morning, before and after noon in words, lengths from a minute to a year.
  [
    (r) => {
      const times = r.shuffle([8, 9, 10, 11].flatMap((h) => [h * 60, h * 60 + 30])).slice(0, 3);
      const names = activities(r, 3);
      return routeSpec(r, times.map((m, i) => ({ key: m, label: names[i], shown: digital(m) })), T("ask.orderTime"), T("way.orderDigital"), T("explain.orderTime"));
    },
    (r) => {
      const pool = [8, 9, 10, 11, 13, 14, 15, 16, 17, 18, 19, 20].flatMap((h) => [0, 15, 30, 45].map((q) => h * 60 + q));
      const times = r.shuffle(pool).slice(0, 4);
      const names = activities(r, 4);
      return routeSpec(r, times.map((m, i) => ({ key: m, label: names[i], shown: atPart(m) })), T("ask.orderTime"), T("way.orderPart"), T("explain.orderPart"));
    },
    (r) => routeSpec(r, spread(r, g2Lengths, 4), T("ask.orderLength"), T("way.orderLength"), T("explain.orderLength")),
  ],
  // 3: the 24-hour day, lengths in seconds, minutes and hours, lengths in days, weeks, months.
  [
    (r) => {
      const pool = Array.from({ length: 16 }, (_, i) => (6 + i) * 60).flatMap((h) => [0, 10, 20, 35, 45, 50].map((m) => h + m));
      let times = spread(r, pool.map((m) => ({ key: m, label: T("x") })), 4, 30).map((i) => i.key);
      while (!times.some((m) => m >= 780)) times = spread(r, pool.map((m) => ({ key: m, label: T("x") })), 4, 30).map((i) => i.key);
      const names = activities(r, 4);
      return routeSpec(r, times.map((m, i) => ({ key: m, label: names[i], shown: digital(m) })), T("ask.orderTime"), T("way.order24"), T("explain.order24"));
    },
    (r) => routeSpec(r, spread(r, g3Lengths(r), 4, 5 * 60 - 1), T("ask.orderLength"), T("way.orderUnits"), T("explain.orderUnits")),
    (r) =>
      routeSpec(
        r,
        spread(r, g3Days, 4, 2, (a, b) => (a.key % 1 !== 0 || b.key % 1 !== 0) && Math.abs(a.key - b.key) < 8),
        T("ask.orderLength"),
        T("way.orderDays"),
        T("explain.orderDays"),
      ),
  ],
  // 4: by when each ends, lengths in days, hours and minutes, fractions of an hour or a day.
  [
    (r) => {
      for (;;) {
        const names = activities(r, 4);
        const items = names.map((label) => {
          const s = r.int(8, 17) * 60 + r.int(0, 12) * 5;
          const d = r.int(4, 20) * 5;
          return { key: s + d, label, shown: T("startFor", { time: clock(s), d: dur(d) }), s };
        });
        const ends = new Set(items.map((i) => i.key));
        const byStart = [...items].sort((a, b) => a.s - b.s).map((i) => i.key);
        const byEnd = [...items].sort((a, b) => a.key - b.key).map((i) => i.key);
        if (ends.size === 4 && byStart.join() !== byEnd.join()) return routeSpec(r, items, T("ask.orderEnd"), T("way.orderEnd"), T("explain.orderEnd"));
      }
    },
    (r) => routeSpec(r, spread(r, g4Lengths(r), 4, 1), T("ask.orderLength"), T("way.orderConvert"), T("explain.orderConvert")),
    (r) => routeSpec(r, spread(r, g4Fractions, 4, 1), T("ask.orderLength"), T("way.orderFractions"), T("explain.orderFractions")),
  ],
  // 5: how long each lasted (start to end), decimals of an hour, overnight.
  [
    (r) => lengthsFromTimes(r, false),
    (r) => routeSpec(r, spread(r, g5Decimals, 4, 4), T("ask.orderLength"), T("way.orderDecimals"), T("explain.orderDecimals")),
    (r) => lengthsFromTimes(r, true),
  ],
  // 6: by the angle between the hands: whole hours, half hours, any five minutes.
  [
    (r) => byAngle(r, (h) => h * 60, 12),
    (r) => byAngle(r, (h) => h * 60 + 30, 12),
    (r) => byAngle(r, (h) => h * 60 + r.int(1, 12) * 5, 12),
  ],
  // 7: trains by speed: whole unit rates, fractions, km an hour against km in minutes.
  [
    (r) => bySpeed(r, "whole"),
    (r) => bySpeed(r, "ratio"),
    (r) => bySpeed(r, "mixed"),
  ],
  // 8: powers, scientific notation, linear functions at x = 10.
  [
    (r) => routeSpec(r, spread(r, g8Powers, 4, 20), T("ask.orderLength"), T("way.orderPowers"), T("explain.orderPowers")),
    (r) => routeSpec(r, spread(r, g8Science, 4, 200), T("ask.orderLength"), T("way.orderScience"), T("explain.orderScience")),
    (r) => {
      for (;;) {
        const items = ["A", "B", "C", "D"].map((x) => {
          const m = r.int(2, 9);
          const c = r.int(0, 8) * 5;
          return { key: 10 * m + c, label: T("runner", { x }), shown: T("fn", { f: c ? `${m}x + ${c}` : `${m}x` }), m };
        });
        const values = new Set(items.map((i) => i.key));
        const slopes = new Set(items.map((i) => i.m));
        const bySlope = [...items].sort((a, b) => a.m - b.m).map((i) => i.key);
        const byValue = [...items].sort((a, b) => a.key - b.key).map((i) => i.key);
        if (values.size === 4 && slopes.size === 4 && bySlope.join() !== byValue.join())
          return routeSpec(r, items, T("ask.orderRunners"), T("way.orderRunners"), T("explain.orderRunners"));
      }
    },
  ],
];

function partsOfDay(r: Random, count: number): Spec {
  const parts = r.shuffle(DAY_PARTS.map((p, i) => [i, p] as const)).slice(0, count);
  return routeSpec(
    r,
    parts.map(([i, [part, ids]]) => ({ key: i, label: T(`event.${pick(r, ids)}`), shown: T(`dayPart.${part}`) })),
    T("ask.orderDay"),
    T("way.dayParts"),
    T("explain.dayParts"),
  );
}

function lengthsFromTimes(r: Random, overnight: boolean): Spec {
  for (;;) {
    const names = activities(r, 4);
    const items = names.map((label) => {
      const s = overnight ? r.int(19, 24) * 60 + r.int(0, 12) * 5 : r.int(8, 16) * 60 + r.int(0, 60);
      const d = overnight ? r.int(DAY - s + 10, DAY - s + 240) : r.int(25, 200);
      return { key: d, label, shown: T("fromTo", { a: clock(s), b: clock(s + d) }), s };
    });
    const lengths = items.map((i) => i.key).sort((a, b) => a - b);
    const apart = lengths.every((x, i) => i === 0 || x - lengths[i - 1] >= 6);
    const byStart = [...items].sort((a, b) => a.s - b.s).map((i) => i.key);
    if (apart && byStart.join() !== lengths.join()) return routeSpec(r, items, T("ask.orderLasted"), T(overnight ? "way.midnight" : "way.between"), T("explain.orderLasted"));
  }
}

function byAngle(r: Random, at: (h: number) => number, hours: number): Spec {
  for (;;) {
    const times = r.shuffle(Array.from({ length: hours }, (_, h) => at(h))).slice(0, 4);
    const angles = times.map(handAngle);
    if (new Set(angles).size === 4 && angles.every((a) => angles.every((b) => a === b || Math.abs(a - b) >= 10)))
      return routeSpec(r, times.map((m) => ({ key: handAngle(m), label: T("digital", { time: clock12(m) }) })), T("ask.orderAngle"), T("way.angle"), T("explain.orderAngle"));
  }
}

function bySpeed(r: Random, kind: "whole" | "ratio" | "mixed"): Spec {
  for (;;) {
    const items = [0, 1, 2, 3].map((c) => {
      if (kind === "mixed" && c % 2 === 0) {
        const v = pick(r, [48, 60, 72, 90, 96, 108, 120, 150]);
        return { key: v / 60, label: T(`train.${c}`), shown: T("perHour", { v }) };
      }
      const t = r.int(2, 10);
      const a = kind === "whole" ? t * r.int(1, 7) : r.int(3, 20);
      return { key: a / t, label: T(`train.${c}`), shown: T("kmIn", { a, t }) };
    });
    const keys = items.map((i) => i.key).sort((a, b) => a - b);
    const apart = keys.every((x, i) => i === 0 || x - keys[i - 1] >= 0.05);
    const whole = kind !== "ratio" || items.filter((i) => !Number.isInteger(i.key)).length >= 3;
    if (apart && whole) return routeSpec(r, items, T("ask.orderSpeed"), T(kind === "mixed" ? "way.speedUnits" : "way.unitRate"), T("explain.orderSpeed"));
  }
}

const MENUS: Record<World, Maker[][]> = { clock: clockMenus, read: readMenus, train: trainMenus, calendar: calendarMenus, route: routeMenus };

/** The grade's task for a world at a difficulty; `n` is its place among the world's five. */
export function recipe(world: World, grade: number, difficulty: Difficulty, r: Random, n: number): Spec {
  const g = Math.min(8, Math.max(1, grade));
  return MENUS[world][g - 1][difficulty](r, difficulty, n);
}
