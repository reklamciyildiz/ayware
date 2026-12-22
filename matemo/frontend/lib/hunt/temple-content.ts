import type { Random } from "../random";
import { choose, chooseLabels, f, pick, pow, ri, T, type Text } from "./kit";

/**
 * Antik Tapınak by grade (the 2024 programme): the four rooms keep their mechanism (a mosaic laid tile by tile, an
 * arrangement turned or split, stones dealt into equal groups, a mirror that undoes an operation) and take the grade's
 * idea of multiplication and division.
 *
 * - Mozaik Odası: equal rows added (MAT.1.1.7), multiplied (2.2.4-3.2.4), a rectangle's area in unit squares (5.4.2),
 *   a fraction of the mosaic (6.1.6-7), a prism's layers (7.4.3), a square (8.1.2).
 * - Denge Sütunları: turned round (a × b = b × a, as repeated addition in grade 1), split as 10 and the rest (3.2.4,
 *   4.2.4) or as two parts (5.2.1, the distributive property), every factor pair (6.1.1), a negative factor (7), powers
 *   of one base (8.1.1).
 * - Kayıp Çarpan Kapısı: sharing (1-4), a rectangle's other side from its area (5.4.3), dividing (6), a debt shared
 *   (7, integers), a square's side (8.1.2).
 * - Ayna Mekanizması: addition undone by subtraction (1.2.4), multiplication by division (2-4), the box of an equality
 *   (5.2.1), a missing prime factor (6.1.3), an equation solved by the inverse operation (7.2.2), a missing base or
 *   exponent (8.1.1).
 */
export interface Block {
  rows: number;
  columns: number;
}
export interface Mosaic extends Block {
  ask: Text;
  count: Text;
  choices: string[];
  answer: number;
  right: Text;
}
export interface Pillars extends Block {
  /** What the turned (or split) side shows: one block turned, two for a split, another pair of factors. */
  mode: "turn" | "split" | "pair";
  alt: Block[];
  eq: string;
  eqAlt: string;
  count: Text;
  choices: string[];
  answer: number;
  right: Text;
}
export interface Gate {
  groups: number;
  each: number;
  total: number;
  ask: Text;
  /** Shown once the stones are dealt: 24 ÷ 4 = 6. */
  eq: string;
  hint: Text;
}
export interface Mirror {
  ask: Text;
  eq: string;
  /** Rows of stones drawn under it, or none. */
  dots: Block | null;
  choices: string[];
  answer: number;
  hint: Text;
  right: Text;
}
export interface Temple {
  mosaic: Mosaic;
  pillars: Pillars;
  gate: Gate;
  mirror: Mirror;
}

type D = 0 | 1 | 2;
const P = (key: string, vars?: Text["vars"]) => T(`temple.${key}`, vars);
const sum = (times: number, n: number) => Array(times).fill(n).join(" + ");
const pos = { min: 1 };

function mosaicOf(r: Random, g: number, d: D): Mosaic {
  const plain = (rows: number, columns: number, right?: Text): Mosaic => {
    const t = rows * columns;
    return {
      rows,
      columns,
      ask: P("mosaic.ask", { r: rows, c: columns }),
      count: P("mosaic.count"),
      ...choose(r, t, [t + columns, t - columns, t + 1, rows + columns], pos),
      right: right ?? P("mosaic.right", { r: rows, c: columns, n: t }),
    };
  };
  switch (g) {
    case 1: {
      const [rows, columns] = [[2, ri(r, 2, 4)], [ri(r, 2, 3), ri(r, 3, 5)], [ri(r, 3, 4), ri(r, 4, 5)]][d];
      return plain(rows, columns, P("m.add.right", { e: sum(rows, columns), n: rows * columns }));
    }
    case 2:
      return plain(...([[ri(r, 2, 3), ri(r, 2, 5)], [ri(r, 2, 5), pick(r, [3, 4, 5, 10])], [ri(r, 3, 5), pick(r, [4, 5, 10])]][d] as [number, number]));
    case 3:
      return plain(...([[ri(r, 2, 5), ri(r, 3, 6)], [ri(r, 3, 6), ri(r, 6, 9)], [ri(r, 4, 7), ri(r, 7, 10)]][d] as [number, number]));
    case 4:
      return plain(...([[ri(r, 6, 9), ri(r, 6, 9)], [ri(r, 3, 6), ri(r, 11, 12)], [ri(r, 6, 9), ri(r, 11, 12)]][d] as [number, number]));
    case 5: {
      // A rectangle's area in unit squares (5.4.2); the slip counts its perimeter.
      const [rows, columns] = [[ri(r, 3, 5), ri(r, 4, 7)], [ri(r, 4, 7), ri(r, 6, 10)], [ri(r, 6, 9), ri(r, 8, 12)]][d];
      const t = rows * columns;
      return {
        rows,
        columns,
        ask: P("m.area.ask", { r: rows, c: columns }),
        count: P("m.area.count"),
        ...choose(r, t, [2 * (rows + columns), t + columns, rows + columns], pos),
        right: P("m.area.right", { r: rows, c: columns, n: t }),
      };
    }
    case 6: {
      // A fraction of the mosaic.
      const [p, q] = pick(r, [[[1, 2], [1, 3], [1, 4]], [[2, 3], [3, 4], [2, 5]], [[5, 6], [3, 8], [7, 12], [4, 9]]][d]);
      let rows = 0;
      let columns = 0;
      do [rows, columns] = [ri(r, 3, 8), ri(r, 4, 12)];
      while ((rows * columns) % q !== 0);
      const t = rows * columns;
      const x = `${p}/${q}`;
      const ans = (t * p) / q;
      return {
        rows,
        columns,
        ask: P("mosaic.ask", { r: rows, c: columns }),
        count: P("m.part.count", { x }),
        ...choose(r, ans, [t / q, t - ans, t, ans + p], pos),
        right: P("m.part.right", { t, x, n: ans }),
      };
    }
    case 7: {
      // A prism's base laid and stacked (7.4.3).
      const [rows, columns, h] = [[ri(r, 2, 3), ri(r, 3, 4), ri(r, 2, 3)], [ri(r, 2, 4), ri(r, 3, 6), ri(r, 3, 4)], [ri(r, 3, 5), ri(r, 4, 6), ri(r, 4, 6)]][d];
      const t = rows * columns;
      return {
        rows,
        columns,
        ask: P("m.layer.ask", { r: rows, c: columns, h }),
        count: P("m.layer.count", { h }),
        ...choose(r, t * h, [t + h, t * (h - 1), rows + columns + h, t * h + t], pos),
        right: P("m.layer.right", { r: rows, c: columns, h, n: t * h }),
      };
    }
    default: {
      const s = [ri(r, 4, 6), ri(r, 7, 9), ri(r, 10, 12)][d];
      const t = s * s;
      return {
        rows: s,
        columns: s,
        ask: P("mosaic.ask", { r: s, c: s }),
        count: P("m.square.count"),
        ...choose(r, t, [2 * s, t + s, (s + 1) * (s + 1), 4 * s], pos),
        right: P("m.square.right", { s, n: t }),
      };
    }
  }
}

function pillarsOf(r: Random, g: number, d: D): Pillars {
  const turn = (rows: number, columns: number, eq: string, eqAlt: string, right?: Text): Pillars => {
    const t = rows * columns;
    return {
      rows,
      columns,
      mode: "turn",
      alt: [{ rows: columns, columns: rows }],
      eq,
      eqAlt,
      count: P("pillars.count"),
      ...choose(r, t, [t + rows, t - columns, t + 1, rows + columns], pos),
      right: right ?? P("pillars.right"),
    };
  };
  const factors = (lo: number, hi: number) => {
    const rows = ri(r, lo, hi);
    let columns = ri(r, lo, hi);
    if (columns === rows) columns = columns < hi ? columns + 1 : columns - 1;
    return [rows, columns];
  };
  /** rows × (a + b) = rows × a + rows × b: the distributive property, drawn as two blocks. */
  const split = (rows: number, a: number, b: number): Pillars => {
    const t = rows * (a + b);
    const eq = `${rows} × ${a + b}`;
    const eqAlt = `${rows} × ${a} + ${rows} × ${b}`;
    return {
      rows,
      columns: a + b,
      mode: "split",
      alt: [{ rows, columns: a }, { rows, columns: b }],
      eq,
      eqAlt,
      count: P("pillars.count"),
      ...choose(r, t, [rows * a + b, rows * a, t + rows, rows + a + b], pos),
      right: P("p.split.right", { e: eq, f: eqAlt, n: t }),
    };
  };
  switch (g) {
    case 1: {
      const [rows, columns] = [[2, 3], [2, 4], [2, 5], [3, 4]][ri(r, 0, d + 1)];
      return turn(rows, columns, sum(rows, columns), sum(columns, rows), P("p.add.right", { e: sum(rows, columns), f: sum(columns, rows), n: rows * columns }));
    }
    case 2:
    case 3: {
      if (g === 3 && d === 2) return split(ri(r, 3, 6), 10, ri(r, 1, 2));
      const [rows, columns] = factors(...((g === 2 ? [[2, 4], [2, 5], [3, 5]] : [[2, 5], [3, 7], [5, 9]])[d] as [number, number]));
      return turn(rows, columns, `${rows} × ${columns}`, `${columns} × ${rows}`);
    }
    case 4: {
      if (d === 0) {
        const [rows, columns] = factors(6, 9);
        return turn(rows, columns, `${rows} × ${columns}`, `${columns} × ${rows}`);
      }
      return split(ri(r, d === 1 ? 3 : 6, d === 1 ? 6 : 9), 10, ri(r, 1, 2));
    }
    case 5: {
      const c = ri(r, 6 + 2 * d, 10 + d);
      const a = d === 0 ? 5 : ri(r, 3, c - 3);
      return split(ri(r, 3, 4 + 2 * d), a, c - a);
    }
    case 6: {
      // Every factor pair of the stones' count (6.1.1): the arrangement and another one.
      const t = pick(r, [[12, 18, 20], [24, 30, 36], [36, 40, 48, 60]][d]);
      const pairs: [number, number][] = [];
      for (let a = 2; a <= 12; a++) if (t % a === 0 && t / a <= 12 && t / a >= 2) pairs.push([a, t / a]);
      const shuffled = r.shuffle(pairs.filter(([a, b]) => a !== b || pairs.length < 3));
      const [[rows, columns], other] = [shuffled[0], shuffled.find(([a, b]) => a !== shuffled[0][0] && a !== shuffled[0][1]) ?? [shuffled[0][1], shuffled[0][0]]];
      const all = Array.from({ length: t }, (_, i) => i + 1).filter((n) => t % n === 0);
      const list = (xs: number[]) => xs.join(", ");
      const missing = all.filter((n) => n !== all[Math.floor(all.length / 2)]);
      const extra = [...all, ...[5, 7, 9, 11].filter((n) => t % n !== 0).slice(0, 1)].sort((a, b) => a - b);
      const right = list(all);
      const c = chooseLabels(r, right, [list(missing), list(all.slice(1, -1)), list(extra)]);
      const eq = `${rows} × ${columns}`;
      const eqAlt = `${other[0]} × ${other[1]}`;
      return {
        rows,
        columns,
        mode: "pair",
        alt: [{ rows: other[0], columns: other[1] }],
        eq,
        eqAlt,
        count: P("p.pair.count", { n: t }),
        ...c,
        right: P("p.pair.right", { n: t, e: eq, f: eqAlt }),
      };
    }
    case 7: {
      // A negative factor: turned round, the product stays (7.1.4); two negatives give a positive.
      const [a, b] = factors(2, 6);
      const both = d === 2;
      const [x, y] = both ? [`(−${a})`, `(−${b})`] : d === 1 ? [`(−${a})`, `${b}`] : [`${a}`, `(−${b})`];
      const t = both ? a * b : -a * b;
      const eq = `${x} × ${y}`;
      const eqAlt = `${y} × ${x}`;
      return {
        rows: a,
        columns: b,
        mode: "turn",
        alt: [{ rows: b, columns: a }],
        eq,
        eqAlt,
        count: P("p.signed.count"),
        ...choose(r, t, [-t, both ? -(a + b) : -(a + b), both ? a + b : a - b], { step: 1 }),
        right: P(both ? "p.signed.pos" : "p.signed.neg", { e: eq, f: eqAlt, n: f(t) }),
      };
    }
    default: {
      // Powers of one base (8.1.1): 2³ × 2² = 2⁵ however the stones are arranged.
      if (d === 2) {
        const [base, [a, b], [c, e]] = pick(r, [
          [2, [3, 1], [2, 2]],
          [2, [1, 3], [2, 2]],
          [3, [2, 0], [1, 1]],
        ] as [number, [number, number], [number, number]][]);
        const n = a + b;
        const c2 = chooseLabels(r, pow(base, n), [pow(base, a * b || n + 1), pow(base * base, n), pow(base, n + 1), pow(base, n - 1)]);
        const eq = `${pow(base, a)} × ${pow(base, b)}`;
        const eqAlt = `${pow(base, c)} × ${pow(base, e)}`;
        return {
          rows: base ** a,
          columns: base ** b,
          mode: "pair",
          alt: [{ rows: base ** c, columns: base ** e }],
          eq,
          eqAlt,
          count: P("p.power.count"),
          ...c2,
          right: P("p.power.right", { e: eq, f: eqAlt, n: pow(base, n) }),
        };
      }
      const [base, [a, b]] = d === 0 ? [2, pick(r, [[3, 2], [2, 3], [3, 1], [1, 3], [2, 1]])] : [3, pick(r, [[2, 1], [1, 2]])];
      const n = a + b;
      const eq = `${pow(base, a)} × ${pow(base, b)}`;
      const eqAlt = `${pow(base, b)} × ${pow(base, a)}`;
      const c2 = chooseLabels(r, pow(base, n), [pow(base, a * b === n ? n + 1 : a * b), pow(base * base, n), pow(base, n + 1), pow(base, n - 1)]);
      return {
        rows: base ** a,
        columns: base ** b,
        mode: "turn",
        alt: [{ rows: base ** b, columns: base ** a }],
        eq,
        eqAlt,
        count: P("p.power.count"),
        ...c2,
        right: P("p.power.right", { e: eq, f: eqAlt, n: pow(base, n) }),
      };
    }
  }
}

function gateOf(r: Random, g: number, d: D): Gate {
  const share = (groups: number, each: number, eq?: string, ask?: Text, hint?: Text): Gate => {
    const total = groups * each;
    return {
      groups,
      each,
      total,
      ask: ask ?? P("gate.ask", { t: total, g: groups }),
      eq: eq ?? `${total} ÷ ${groups} = ${each}`,
      hint: hint ?? P("gate.hint"),
    };
  };
  switch (g) {
    case 1: {
      const [groups, each] = [[2, ri(r, 2, 4)], [3, ri(r, 2, 4)], [ri(r, 2, 4), ri(r, 3, 5)]][d];
      return share(groups, each, `${sum(groups, each)} = ${groups * each}`, undefined, P("g.share.hint"));
    }
    case 2:
      return share(ri(r, 2, [3, 5, 5][d]), ri(r, 2, [5, 5, 10][d]));
    case 3:
      return share(ri(r, 2, [5, 9, 9][d]), ri(r, 2, [5, 9, 12][d]));
    case 4:
      // At most twelve groups and 144 stones to deal.
      return d === 2 ? share(ri(r, 3, 6), ri(r, 11, 20)) : share(ri(r, 3, 9), ri(r, ...([[6, 9], [6, 12]][d] as [number, number])));
    case 5: {
      // A rectangle's other side from its area (5.4.3).
      const [groups, each] = [ri(r, 3, 6 + d), ri(r, 6, 10 + 2 * d)];
      return share(groups, each, `${groups * each} ÷ ${groups} = ${each}`, P("g.side.ask", { t: groups * each, g: groups }), P("g.side.hint"));
    }
    case 6:
      return share(ri(r, 4, 6 + 3 * d), ri(r, 4, 8 + 2 * d));
    case 7: {
      // A debt shared: a negative divided by a positive (integers).
      const [groups, each] = [ri(r, 2, 4 + d), ri(r, 3, 8 + 2 * d)];
      return share(groups, each, `(−${groups * each}) ÷ ${groups} = −${each}`, P("g.debt.ask", { t: groups * each, g: groups }), P("g.debt.hint"));
    }
    default: {
      // A square's side from its stones (8.1.2).
      const s = [ri(r, 4, 6), ri(r, 7, 9), ri(r, 10, 12)][d];
      return share(s, s, `√${s * s} = ${s}`, P("g.root.ask", { t: s * s, g: s }), P("g.root.hint", { t: s * s }));
    }
  }
}

function mirrorOf(r: Random, g: number, d: D): Mirror {
  const divide = (left: number, right: number, dots = true): Mirror => {
    const total = left * right;
    const divisor = r.next() < 0.5 ? left : right;
    const ans = total / divisor;
    return {
      ask: P("mirror.ask", { l: left, r: right, t: total }),
      eq: `${total} ÷ ${divisor} = ?`,
      dots: dots && total <= 100 ? { rows: left, columns: right } : null,
      ...choose(r, ans, [ans + 1, ans - 1, total - divisor, divisor], pos),
      hint: P("mirror.hint"),
      right: P("mr.div.right", { t: total, d: divisor, n: ans }),
    };
  };
  switch (g) {
    case 1: {
      // Addition undone by subtraction (1.2.4).
      const t = ri(r, [5, 8, 12][d], [10, 15, 20][d]);
      const a = ri(r, 1, t - 1);
      const b = t - a;
      return {
        ask: P("mr.add.ask", { a, b, t }),
        eq: `${t} − ${a} = ?`,
        dots: null,
        ...choose(r, b, [t, a, b + 1, b - 1], { min: 0 }),
        hint: P("mr.add.hint", { a, t }),
        right: P("mr.add.right", { t, a, b }),
      };
    }
    case 2:
      return divide(ri(r, 2, 5), pick(r, [[2, 3, 4, 5], [2, 3, 4, 5, 10], [3, 4, 5, 10]][d]));
    case 3:
      return divide(ri(r, 2, [5, 9, 9][d]), ri(r, [2, 6, 6][d], [5, 9, 12][d]));
    case 4:
      return d === 0 ? divide(ri(r, 6, 9), ri(r, 6, 9)) : divide(ri(r, 3, 9), ri(r, d === 1 ? 11 : 15, d === 1 ? 15 : 30), false);
    case 5: {
      // The box of an equality: both sides divided (5.2.1).
      const a = ri(r, 3, 6 + 3 * d);
      const ans = ri(r, [6, 11, 15][d], [12, 25, 40][d]);
      const t = a * ans;
      return {
        ask: P("mr.box.ask", { a, t }),
        eq: `${a} × □ = ${t}`,
        dots: null,
        ...choose(r, ans, [t - a, ans + 1, ans - 1, t * a], pos),
        hint: P("mr.box.hint", { a }),
        right: P("mr.box.right", { a, t, n: ans }),
      };
    }
    case 6: {
      // A missing prime factor (6.1.3).
      const factors = pick(r, [
        [[2, 2, 3], [2, 3, 5], [2, 2, 5], [3, 3, 2]],
        [[2, 2, 3, 5], [2, 3, 3, 5], [2, 2, 2, 7], [2, 3, 7]],
        [[2, 2, 3, 3, 5], [2, 2, 2, 3, 7], [2, 3, 5, 7], [2, 2, 3, 11]],
      ][d]);
      const hide = r.int(0, factors.length);
      const ans = factors[hide];
      const t = factors.reduce((a, b) => a * b, 1);
      const shown = factors.map((p, i) => (i === hide ? "□" : String(p))).join(" × ");
      const known = t / ans;
      const wrong = [ans * 2, ans + 2, ...[2, 3, 5, 7, 11].filter((p) => p !== ans), 1].filter((v) => known * v !== t);
      return {
        ask: P("mr.prime.ask"),
        eq: `${shown} = ${t}`,
        dots: null,
        ...chooseLabels(r, String(ans), wrong.map(String)),
        hint: P("mr.prime.hint", { t, k: known }),
        right: P("mr.prime.right", { e: factors.join(" × "), t }),
      };
    }
    case 7: {
      // An equation undone (7.2.2): a × x = t, a × x = −t, x ÷ a = b.
      const a = ri(r, 2, 9);
      const x = ri(r, 2, 12);
      const [eq, ans, slips] =
        d === 0
          ? [`${a}x = ${a * x}`, x, [a * x - a, a * x * a, x + 1]]
          : d === 1
            ? [`${a}x = −${a * x}`, -x, [x, -(a * x - a), -x - 1]]
            : [`x ÷ ${a} = ${x}`, a * x, [x / a, x - a, a + x]];
      return {
        ask: P("mr.eq.ask"),
        eq,
        dots: null,
        ...choose(r, ans, slips.filter((v) => Number.isInteger(v) && v !== 0 && (d === 1 || v > 0)), { step: 1, ...(d === 1 ? {} : pos) }),
        hint: P("mr.eq.hint"),
        right: P("mr.eq.right", { e: eq, n: f(ans) }),
      };
    }
    default: {
      // A missing base or exponent (8.1.1, 8.1.2).
      if (d === 0) {
        const s = ri(r, 4, 15);
        return {
          ask: P("mr.pow.ask"),
          eq: `□² = ${s * s}`,
          dots: s <= 10 ? { rows: s, columns: s } : null,
          ...choose(r, s, [(s * s) / 2, s + 1, s - 1, 2 * s], pos),
          hint: P("mr.pow.hint.square", { t: s * s }),
          right: P("mr.pow.right", { e: `${s}² = ${s * s}`, n: s }),
        };
      }
      if (d === 1) {
        const [base, e] = pick(r, [
          [2, ri(r, 4, 10)],
          [3, ri(r, 2, 6)],
          [5, ri(r, 2, 4)],
        ]);
        const t = base ** e;
        return {
          ask: P("mr.pow.ask"),
          eq: `${base}^□ = ${f(t)}`,
          dots: null,
          ...choose(r, e, [t / base, e + 1, e - 1, t / e].filter(Number.isInteger), pos),
          hint: P("mr.pow.hint.exp", { b: base }),
          right: P("mr.pow.right", { e: `${pow(base, e)} = ${f(t)}`, n: e }),
        };
      }
      const [base, e] = pick(r, [
        [10, -ri(r, 1, 3)],
        [2, -ri(r, 1, 4)],
      ]);
      const value = base === 10 ? f(10 ** e) : `1/${2 ** -e}`;
      return {
        ask: P("mr.pow.ask"),
        eq: `${base}^□ = ${value}`,
        dots: null,
        ...choose(r, e, [-e, e - 1, e + 1, 0], { step: 1 }),
        hint: P("mr.pow.hint.negative"),
        right: P("mr.pow.right", { e: `${pow(base, e)} = ${value}`, n: f(e) }),
      };
    }
  }
}

/** The grade's temple at a level (grades outside 1-8 are taken to the nearest). */
export function templeFor(r: Random, grade: number, d: D): Temple {
  const g = Math.min(8, Math.max(1, Math.round(grade)));
  return { mosaic: mosaicOf(r, g, d), pillars: pillarsOf(r, g, d), gate: gateOf(r, g, d), mirror: mirrorOf(r, g, d) };
}
