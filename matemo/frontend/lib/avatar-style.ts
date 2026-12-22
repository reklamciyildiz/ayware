/**
 * Avatar 3.0's workshop, as the Kotlin app's Avatar3Customization and Avatar3LottiePalette: each character has three
 * looks (classic, turquoise, galaxy: colour treatments of its own animation, and for the explorer three real
 * costumes), an accessory over the head and an effect around it. All free once the character is owned; a locked one
 * can be previewed. (In Kotlin the galaxy look needed premium; there is no premium here.)
 */
export const LOOKS = [0, 1, 2] as const;
export const ACCESSORIES = [0, 1, 2] as const;
export const EFFECTS = [0, 1, 2] as const;
export type Look = (typeof LOOKS)[number];

export interface AvatarStyle {
  look: number;
  accessory: number;
  effect: number;
  /** Looks tried in the workshop, for the "Stil Meraklısı" badge. */
  previews: number[];
}

export const PLAIN: AvatarStyle = { look: 0, accessory: 0, effect: 0, previews: [] };

export type StyleBook = Record<string, AvatarStyle>;

/** A stored style, checked; out-of-range values fall back to the plain one. */
export function styleOf(book: StyleBook, id: number): AvatarStyle {
  const s = book[id];
  if (!s || typeof s !== "object") return PLAIN;
  const pick = (v: unknown) => (v === 1 || v === 2 ? v : 0);
  return {
    look: pick(s.look),
    accessory: pick(s.accessory),
    effect: pick(s.effect),
    previews: Array.isArray(s.previews) ? s.previews.filter((v) => v === 0 || v === 1 || v === 2) : [],
  };
}

/** The animation file of a character in a look; the explorer has its own costumes, the others are recoloured. */
export function lottieFile(id: number, look: number): string {
  if (id === 6 && look === 1) return "/avatars/lottie/6-forest.json";
  if (id === 6 && look === 2) return "/avatars/lottie/6-space.json";
  return `/avatars/lottie/${id}.json`;
}

/** The explorer's drawn costume (Kotlin's production art; the other characters have none). */
export function explorerArt(look: number): string {
  return `/avatars/explorer-${look === 1 ? "forest" : look === 2 ? "space" : "classic"}.webp`;
}

/** Whether the animation is recoloured for this look (not for the classic one nor the explorer's costumes). */
export const recolours = (id: number, look: number) => look !== 0 && id !== 6;

function toHsv(r: number, g: number, b: number): [number, number, number] {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  let h = 0;
  if (d > 0) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  return [h, max === 0 ? 0 : d / max, max];
}

function fromHsv(h: number, s: number, v: number): [number, number, number] {
  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;
  const [r, g, b] =
    h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return [r + m, g + m, b + m];
}

/** One colour (0-1 channels at `at`) moved into the look's hue; skin, greys and dark outlines stay. */
function rewrite(values: unknown[], look: number, at = 0): boolean {
  const [r0, g0, b0] = [values[at], values[at + 1], values[at + 2]];
  if (typeof r0 !== "number" || typeof g0 !== "number" || typeof b0 !== "number") return false;
  const clamp = (n: number) => Math.min(1, Math.max(0, n));
  const [red, green, blue] = [clamp(r0), clamp(g0), clamp(b0)];
  // Android rounds the channels to bytes before converting; so does this.
  const [h, s, v] = toHsv(Math.trunc(red * 255) / 255, Math.trunc(green * 255) / 255, Math.trunc(blue * 255) / 255);
  if (s < 0.19 || v < 0.2) return false;
  if (red >= green && green >= blue && h >= 5 && h <= 58 && s <= 0.76) return false;
  const hue = (look === 1 ? 171 : 278) + (h % 37) - 18 + 360;
  const [r, g, b] = fromHsv(hue % 360, Math.min(0.98, Math.max(0.44, s * 1.13)), Math.min(1, v * 1.09));
  values[at] = Math.round(r * 255) / 255;
  values[at + 1] = Math.round(g * 255) / 255;
  values[at + 2] = Math.round(b * 255) / 255;
  return true;
}

/** Recolours an animation in place (fills, strokes and gradient stops); returns how many colours changed. */
export function recolour(node: unknown, look: number): number {
  let count = 0;
  if (Array.isArray(node)) {
    for (const item of node) count += recolour(item, look);
    return count;
  }
  if (!node || typeof node !== "object") return 0;
  const o = node as Record<string, unknown>;
  if (o.ty === "fl" || o.ty === "st") {
    const k = (o.c as { k?: unknown } | undefined)?.k;
    if (Array.isArray(k)) {
      if (typeof k[0] === "number") {
        if (rewrite(k, look)) count++;
      } else {
        for (const frame of k as Record<string, unknown>[]) {
          for (const field of ["s", "e"]) {
            const values = frame?.[field];
            if (Array.isArray(values) && rewrite(values, look)) count++;
          }
        }
      }
    }
  }
  if (o.ty === "gf" || o.ty === "gs") {
    const g = o.g as { p?: number; k?: { k?: unknown } } | undefined;
    const stops = g?.p ?? 0;
    const k = g?.k?.k;
    if (Array.isArray(k) && stops > 0) {
      if (typeof k[0] === "number") {
        for (let i = 0; i < stops; i++) if (rewrite(k, look, 1 + i * 4)) count++;
      } else {
        for (const frame of k as Record<string, unknown>[]) {
          for (const field of ["s", "e"]) {
            const values = frame?.[field];
            if (!Array.isArray(values)) continue;
            for (let i = 0; i < stops; i++) if (rewrite(values, look, 1 + i * 4)) count++;
          }
        }
      }
    }
  }
  for (const value of Object.values(o)) if (value && typeof value === "object") count += recolour(value, look);
  return count;
}

/** The stage's colours per look (Kotlin's Avatar3CharacterStage). */
export const STAGE = [
  { palette: ["#266c94", "#20456d", "#112641"], accent: "#91dfff" },
  { palette: ["#13839d", "#155c8d", "#111b50"], accent: "#96ffe7" },
  { palette: ["#a66a21", "#593989", "#19275a"], accent: "#ffdb84" },
] as const;
