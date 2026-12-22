import { t, type MessageKey } from "../i18n";
import { fix, formatNumber, places } from "../operations/curriculum";
import type { Operation } from "../space/engine";
import type { Way } from "./mental";

/**
 * A solved balloon question worked out with its own numbers, under the answer: "651 + 80 = 651 + 50 + 30 = 701 + 30 =
 * 731", not the strategy's general example (the hint keeps that, before the answer). Until 10 December 2026 the
 * explanation was the hint, so 651 + 80 was explained with 47 + 6.
 *
 * `chain` is the equalities alone, each side worth the answer (the tests evaluate them); `text` is what the page shows.
 */
export interface Worked {
  text: string;
  chain: string[];
}

interface Q {
  a: number;
  b: number;
  operation: Operation;
  answer: number;
  way?: Way;
}

const n = formatNumber;
/** A negative number inside a sum or a product is written in brackets. */
const p = (x: number) => (x < 0 ? `(${n(x)})` : n(x));
const SIGN: Record<Operation, string> = { add: "+", subtract: "−", multiply: "×", divide: "÷" };
const ZEROS = ["", "bir", "iki", "üç", "dört"];
/** How many zeros a power of ten has (10 → 1). */
const zeros = (k: number) => Math.round(Math.log10(k));
const isPow10 = (k: number) => k >= 10 && 10 ** zeros(k) === k;
/** The trailing zeros of a whole number. */
const trailing = (x: number) => {
  let z = 0;
  while (x !== 0 && x % 10 === 0) {
    x /= 10;
    z++;
  }
  return z;
};
/** The largest power of ten not over x (x ≥ 1). */
const placeOf = (x: number) => 10 ** Math.floor(Math.log10(Math.abs(x)));
const PLACE: Record<number, string> = { 1: "birler", 10: "onlar", 100: "yüzler", 1000: "binler", 10000: "on binler" };

const say = (key: string, vars: Record<string, string | number>) => t(`balloon.worked.${key}` as MessageKey, vars);
const make = (key: string, steps: string[], vars: Record<string, string | number> = {}): Worked => {
  const chain = steps.filter((step, i) => step !== steps[i - 1]);
  return { chain, text: say(key, { chain: chain.join(" = "), ...vars }) };
};

export function worked(q: Q): Worked | null {
  const { a, b, answer: c } = q;
  const op = SIGN[q.operation];
  const head = `${p(a)} ${op} ${p(b)}`;
  const plain = (key: string, vars: Record<string, string | number> = {}) => make(key, [head, n(c)], vars);
  if (!q.way) return null;
  switch (q.way) {
    case "countOn":
      return make("countOn", [head, n(c)], { x: n(Math.max(a, b)), k: n(Math.min(a, b)) });
    case "makeTen":
      return make("makeTen", [head, n(c)]);
    case "tenAnd": {
      const ones = a === 10 ? b : a;
      return make("tenAnd", [head, `10 + ${n(ones)}`, n(c)]);
    }
    case "onesOnly": {
      const [big, small] = a >= b ? [a, b] : [b, a];
      const ten = big - (big % 10);
      return make("onesOnly", [head, `${n(ten)} + (${n(big % 10)} + ${n(small)})`, `${n(ten)} + ${n((big % 10) + small)}`, n(c)]);
    }
    case "countBack":
      return make("countBack", [head, n(c)], { x: n(a), k: n(b) });
    case "onesBack": {
      const ten = a - (a % 10);
      return make("onesBack", [head, `${n(ten)} + (${n(a % 10)} − ${n(b)})`, `${n(ten)} + ${n((a % 10) - b)}`, n(c)]);
    }
    case "placeOnly":
      return plain("placeOnly", { place: PLACE[10 ** trailing(Math.abs(b))] ?? "" });
    case "split": {
      if (q.operation === "add") {
        const unit = placeOf(Math.min(a, b));
        const [ah, al, bh, bl] = [a - (a % unit), a % unit, b - (b % unit), b % unit];
        if (al === 0 && bl === 0) return plain("plain");
        return make("split", [head, `(${n(ah)} + ${n(bh)}) + (${n(al)} + ${n(bl)})`, `${n(ah + bh)} + ${n(al + bl)}`, n(c)]);
      }
      const unit = placeOf(b);
      const [bh, bl] = [b - (b % unit), b % unit];
      if (bh === 0 || bl === 0) return plain("plain");
      return make("split", [head, `${n(a)} − ${n(bh)} − ${n(bl)}`, `${n(a - bh)} − ${n(bl)}`, n(c)]);
    }
    case "bridgeTen": {
      const [x, y] = a >= b ? [a, b] : [b, a];
      const unit = y % 10 === 0 ? 10 : 1;
      const step = 10 * unit - (Math.floor(x / unit) % 10) * unit;
      const rest = y - step;
      if (step <= 0 || rest <= 0) return plain("plain");
      return make("bridgeTen", [head, `${n(x)} + ${n(step)} + ${n(rest)}`, `${n(x + step)} + ${n(rest)}`, n(c)], { to: n(x + step) });
    }
    case "bridgeDown": {
      const step = a % 10;
      const rest = b - step;
      if (step === 0 || rest <= 0) return plain("plain");
      return make("bridgeDown", [head, `${n(a)} − ${n(step)} − ${n(rest)}`, `${n(a - step)} − ${n(rest)}`, n(c)], { to: n(a - step) });
    }
    case "complement": {
      // Count up from b: to its next round number, then on to a.
      const unit = 10 ** (trailing(b) + 1);
      const stop = b - (b % unit) + unit;
      if (stop >= a) return make("complementOne", [head, n(c)], { from: n(b), to: n(a), k: n(c) });
      return make("complement", [head, `${n(stop - b)} + ${n(a - stop)}`, n(c)], { from: n(b), stop: n(stop), to: n(a) });
    }
    case "compensate": {
      const near = (x: number) => [1, 2, 3].find((d) => (x + d) % 100 === 0);
      const [x, y, swap] = near(a) !== undefined ? [a, b, false] : [b, a, true];
      const d = near(x);
      if (d === undefined) return plain("plain");
      const round = x + d;
      const middle = swap ? `${n(y)} + ${n(round)} − ${n(d)}` : `${n(round)} + ${n(y)} − ${n(d)}`;
      return make("compensate", [head, middle, `${n(round + y)} − ${n(d)}`, n(c)]);
    }
    case "compensateSub": {
      const d = [1, 2, 3].find((k) => (b + k) % 100 === 0);
      if (d === undefined) return plain("plain");
      const round = b + d;
      return make("compensate", [head, `${n(a)} − ${n(round)} + ${n(d)}`, `${n(a - round)} + ${n(d)}`, n(c)]);
    }
    case "repeat": {
      const [times, x] = a <= b ? [a, b] : [b, a];
      return make("repeat", [head, Array.from({ length: times }, () => n(x)).join(" + "), n(c)]);
    }
    case "table": {
      // One step back from the bigger factor, a fact the child knows: 7 × 8 = 7 × 7 + 7.
      const [x, m] = a <= b ? [a, b] : [b, a];
      const known = a <= b ? `${n(x)} × ${n(m - 1)}` : `${n(m - 1)} × ${n(x)}`;
      return make("table", [head, `${known} + ${n(x)}`, `${n(x * (m - 1))} + ${n(x)}`, n(c)]);
    }
    case "share":
      return make("share", [head, n(c)], { b: n(b), c: n(c), a: n(a) });
    case "tenShift": {
      const k = isPow10(b) ? b : a;
      return make("tenShift", [head, n(c)], { z: ZEROS[zeros(k)] });
    }
    case "tenDrop":
      return make("tenDrop", [head, n(c)], { z: ZEROS[zeros(b)] });
    case "roundTimes": {
      const [za, zb] = [trailing(a), trailing(b)];
      const [da, db] = [a / 10 ** za, b / 10 ** zb];
      return make("roundTimes", [head, `${n(da)} × ${n(db)} × ${n(10 ** (za + zb))}`, `${n(da * db)} × ${n(10 ** (za + zb))}`, n(c)]);
    }
    case "roundShare": {
      const common = Math.min(trailing(a), trailing(b));
      if (common > 0) return make("roundShareCommon", [head, `${n(a / 10 ** common)} ÷ ${n(b / 10 ** common)}`, n(c)]);
      // As many zeros aside as still leave the digits divisible: 4000 ÷ 8 = 40 ÷ 8 × 100.
      let z = trailing(a);
      while (z > 0 && (a / 10 ** z) % b !== 0) z--;
      const d = a / 10 ** z;
      if (z === 0) return plain("plain");
      return make("roundShare", [head, `${n(d)} ÷ ${n(b)} × ${n(10 ** z)}`, `${n(d / b)} × ${n(10 ** z)}`, n(c)]);
    }
    case "times5": {
      const [f, x] = [5, 25, 50].includes(b) ? [b, a] : [a, b];
      const [up, down] = f === 5 ? [10, 2] : f === 25 ? [100, 4] : [100, 2];
      return make("times5", [head, `${n(x)} × ${n(up)} ÷ ${n(down)}`, `${n(x * up)} ÷ ${n(down)}`, n(c)]);
    }
    case "splitTimes": {
      // The many-digit factor is split; the one-digit one stays where it was written.
      const bigFirst = a >= b;
      const [x, y] = bigFirst ? [a, b] : [b, a];
      const unit = placeOf(x);
      const [h, l] = [x - (x % unit), x % unit];
      if (l === 0) return plain("plain");
      const part = (k: number) => (bigFirst ? `${n(k)} × ${n(y)}` : `${n(y)} × ${n(k)}`);
      return make("splitTimes", [head, `${part(h)} + ${part(l)}`, `${n(h * y)} + ${n(l * y)}`, n(c)]);
    }
    case "splitShare": {
      const block = b * 10 ** Math.max(1, Math.floor(Math.log10(c)));
      const first = Math.floor(a / block) * block;
      const rest = a - first;
      if (first === 0 || rest === 0) return plain("plain");
      return make("splitShare", [head, `${n(first)} ÷ ${n(b)} + ${n(rest)} ÷ ${n(b)}`, `${n(first / b)} + ${n(rest / b)}`, n(c)]);
    }
    case "nineEleven": {
      const [x, k] = b === 9 || b === 11 ? [a, b] : [b, a];
      const s = k === 9 ? "−" : "+";
      return make("nineEleven", [head, `${n(x)} × 10 ${s} ${n(x)}`, `${n(x * 10)} ${s} ${n(x)}`, n(c)]);
    }
    case "friendly": {
      const pair: [number, number][] = [
        [125, 8],
        [25, 4],
        [15, 2],
      ];
      for (const [f, g] of pair) {
        const [x, other] = a === f ? [a, b] : b === f ? [b, a] : [0, 0];
        if (x && other % g === 0) return make("friendly", [head, `${n(f)} × ${n(g)} × ${n(other / g)}`, `${n(f * g)} × ${n(other / g)}`, n(c)]);
      }
      if (a === 12 || b === 12) {
        const other = a === 12 ? b : a;
        return make("friendly", [head, `10 × ${n(other)} + 2 × ${n(other)}`, `${n(10 * other)} + ${n(2 * other)}`, n(c)]);
      }
      return plain("plain");
    }
    case "bigShare": {
      // Down to a one-digit divisor: 3360 ÷ 48 = 560 ÷ 8.
      const d = [9, 8, 7, 6, 5, 4, 3, 2].find((k) => b % k === 0 && b / k > 1);
      if (d === undefined) return plain("plain");
      const f = b / d;
      return make("bigShare", [head, `${n(a / f)} ÷ ${n(b / f)}`, n(c)], { f: n(f) });
    }
    case "decimalAdd": {
      const [ia, ib] = [Math.floor(a), Math.floor(b)];
      const [fa, fb] = [fix(a - ia), fix(b - ib)];
      if (ia + ib === 0 || fa === 0 || fb === 0) return plain("decimalAdd");
      const whole = ia > 0 && ib > 0 ? `(${n(ia)} + ${n(ib)})` : n(ia + ib);
      return make("decimalAdd", [head, `${whole} + (${n(fa)} + ${n(fb)})`, `${n(ia + ib)} + ${n(fix(fa + fb))}`, n(c)]);
    }
    case "decimalSub": {
      const k = Math.max(places(a), places(b));
      const padded = new Intl.NumberFormat("tr-TR", { minimumFractionDigits: k, maximumFractionDigits: k, useGrouping: false }).format(a);
      if (places(a) < k) return make("decimalSub", [head, `${padded} − ${n(b)}`, n(c)]);
      const [ib, fb, fa] = [Math.floor(b), fix(b - Math.floor(b)), fix(a - Math.floor(a))];
      // The whole part, then the rest; or down to a whole number first: 3,6 − 0,9 = 3,6 − 0,6 − 0,3.
      if (ib > 0 && fb > 0) return make("decimalSplit", [head, `${n(a)} − ${n(ib)} − ${n(fb)}`, `${n(fix(a - ib))} − ${n(fb)}`, n(c)]);
      if (ib === 0 && fa > 0 && fa < fb) return make("decimalDown", [head, `${n(a)} − ${n(fa)} − ${n(fix(fb - fa))}`, `${n(Math.floor(a))} − ${n(fix(fb - fa))}`, n(c)], { to: n(Math.floor(a)) });
      return plain("decimalSubPlain");
    }
    case "decimalShift": {
      const k = q.operation === "multiply" ? (isPow10(b) ? b : a) : b;
      return make(q.operation === "multiply" ? "shiftRight" : "shiftLeft", [head, n(c)], { z: ZEROS[zeros(k)] });
    }
    case "decimalTimes": {
      const [pa, pb] = [places(a), places(b)];
      const [ia, ib] = [Math.round(a * 10 ** pa), Math.round(b * 10 ** pb)];
      return make("decimalTimes", [head, `${n(ia * ib)} ÷ ${n(10 ** (pa + pb))}`, n(c)], { ia: n(ia), ib: n(ib), ip: n(ia * ib), k: pa + pb });
    }
    case "decimalShare": {
      const k = places(c);
      const ia = Math.round(a * 10 ** k);
      return make("decimalShare", [head, `${n(ia)} ÷ ${n(b)} ÷ ${n(10 ** k)}`, `${n(ia / b)} ÷ ${n(10 ** k)}`, n(c)]);
    }
    case "byDecimal": {
      const k = 10 ** places(b);
      return make("byDecimal", [head, `${n(fix(a * k))} ÷ ${n(fix(b * k))}`, n(c)]);
    }
    case "signAdd": {
      if (Math.sign(a) === Math.sign(b) || a === 0 || b === 0)
        return make("signSame", [head, n(c)], { s: `${n(Math.abs(a))} + ${n(Math.abs(b))} = ${n(Math.abs(a) + Math.abs(b))}`, sign: a < 0 || b < 0 ? "−" : "+" });
      const [big, small] = Math.abs(a) >= Math.abs(b) ? [a, b] : [b, a];
      return make("signOther", [head, n(c)], { s: `${n(Math.abs(big))} − ${n(Math.abs(small))} = ${n(Math.abs(big) - Math.abs(small))}`, sign: big < 0 ? "−" : "+" });
    }
    case "signSub":
      return make("signSub", [head, `${p(a)} + ${p(-b)}`, n(c)]);
    case "signTimes": {
      const same = (a < 0) === (b < 0);
      return make(same ? "signTimesSame" : "signTimesOther", [head, n(c)], { s: `${n(Math.abs(a))} ${op} ${n(Math.abs(b))} = ${n(Math.abs(c))}` });
    }
  }
}
