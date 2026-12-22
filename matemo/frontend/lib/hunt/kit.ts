import { formatNumber as f } from "../operations/curriculum";
import type { Random } from "../random";

/**
 * What the grade-made regions of Sayı Avı (Kumsal Koyu, Antik Tapınak) share: texts as keys with values, choices as
 * labels with the right one's place, numbers written as the grade writes them (lib/operations/curriculum's
 * `formatNumber`, fractions in lowest terms, powers with raised exponents).
 */
export interface Text {
  key: string;
  vars?: Record<string, string | number>;
}
export const T = (key: string, vars?: Text["vars"]): Text => (vars ? { key, vars } : { key });

/** An integer in [lo, hi], both included. */
export const ri = (r: Random, lo: number, hi: number) => r.int(lo, hi + 1);
export const pick = <X>(r: Random, xs: readonly X[]): X => xs[r.int(0, xs.length)];
export const chance = (r: Random, p = 0.5) => r.next() < p;
export const gcd = (a: number, b: number): number => (b === 0 ? Math.abs(a) : gcd(b, a % b));
export const lcm = (a: number, b: number) => (a / gcd(a, b)) * b;
export const round = (x: number) => Math.round(x * 1e6) / 1e6;
/** The grade a run plays: the profile's, 1 when there is none, kept within 1-8. */
export const gameGrade = (profileGrade: number | null | undefined) => Math.min(8, Math.max(1, Math.round(profileGrade ?? 1)));
export const isPrime = (n: number) => n > 1 && Array.from({ length: Math.floor(Math.sqrt(n)) - 1 }, (_, i) => i + 2).every((d) => n % d !== 0);
export { f };

/** A raised exponent: 2⁻³. */
export const sup = (n: number) =>
  String(n)
    .split("")
    .map((c) => (c === "-" ? "⁻" : ("⁰¹²³⁴⁵⁶⁷⁸⁹"[Number(c)] ?? c)))
    .join("");
export const pow = (base: number | string, e: number) => `${base}${sup(e)}`;

/** n/d in lowest terms, a whole part first when it is one or more, a sign in front: −1 1/2, 3/4, 2. */
export function mixed(n: number, d: number): string {
  if (n === 0) return "0";
  const sign = n * d < 0 ? "−" : "";
  const [a, b] = [Math.abs(n), Math.abs(d)];
  const whole = Math.floor(a / b);
  const rest = a % b;
  if (rest === 0) return sign + f(whole);
  const g = gcd(rest, b);
  const part = `${rest / g}/${b / g}`;
  return sign + (whole === 0 ? part : `${whole} ${part}`);
}
/** n/d as a plain fraction (a negative one with its sign): 7/4, −3/8. */
export const fraction = (n: number, d: number) => {
  const g = gcd(n, d);
  const [a, b] = [Math.abs(n / g), Math.abs(d / g)];
  // A whole number is written whole: 6/6 is 1, 0/4 is 0.
  return `${n * d < 0 ? "−" : ""}${b === 1 ? a : `${a}/${b}`}`;
};
/** A factor written in brackets when it is negative, as an operation writes it: 4 × (−3). */
export const br = (x: number | string) => {
  const s = typeof x === "number" ? f(x) : x;
  return s.startsWith("−") ? `(${s})` : s;
};

/** Labels for a choice: the right one and its slips (the likely first), filled with neighbours to `count`, shuffled. */
export function choose(
  r: Random,
  answer: number,
  slips: number[],
  { show = f, step = 1, min = -Infinity, count = 4 }: { show?: (x: number) => string; step?: number; min?: number; count?: number } = {},
) {
  const right = show(round(answer));
  const wrong: string[] = [];
  const add = (v: number) => {
    if (!Number.isFinite(v) || v < min) return;
    const s = show(round(v));
    if (s !== right && !wrong.includes(s)) wrong.push(s);
  };
  slips.forEach(add);
  for (let k = 1; wrong.length < count - 1 && k < 60; k++) r.shuffle([answer + k * step, answer - k * step]).forEach((v) => wrong.length < count - 1 && add(v));
  const all = r.shuffle([right, ...wrong.slice(0, count - 1)]);
  return { choices: all, answer: all.indexOf(right) };
}

/** Labels for a choice from ready-made wrong labels (the first ones kept), shuffled. */
export function chooseLabels(r: Random, right: string, wrong: string[], count = 4) {
  const others = [...new Set(wrong.filter((w) => w !== right))].slice(0, count - 1);
  if (others.length < count - 1) throw new Error(`too few wrong choices for ${right}: ${wrong.join(", ")}`);
  const all = r.shuffle([right, ...others]);
  return { choices: all, answer: all.indexOf(right) };
}
