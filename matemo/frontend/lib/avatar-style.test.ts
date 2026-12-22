import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import tr from "../locales/tr";
import { AVATARS } from "./avatars";
import { lottieFile, recolour, recolours, styleOf } from "./avatar-style";

const file = (id: number, look = 0) => JSON.parse(readFileSync(join(import.meta.dir, "../public", lottieFile(id, look)), "utf8"));

describe("avatar workshop", () => {
  test("every character has its animation and three named looks", () => {
    for (const { id } of AVATARS) {
      for (const look of [0, 1, 2]) {
        expect(file(id, look).layers.length).toBeGreaterThan(0);
        expect(tr[`avatar.${id}.look.${look}` as keyof typeof tr]).toBeDefined();
      }
    }
  });

  // Character 11's animation is a sequence of pictures, with no vector colour to change: Kotlin keeps it as it is.
  test("a look recolours the animation (not the explorer's costumes, not the classic look)", () => {
    expect(recolours(2, 0)).toBe(false);
    expect(recolours(6, 2)).toBe(false);
    for (const { id } of AVATARS) {
      if (id === 6 || id === 11) continue;
      const before = JSON.stringify(file(id));
      const data = file(id);
      expect(recolour(data, 1)).toBeGreaterThan(0);
      expect(JSON.stringify(data)).not.toBe(before);
    }
  });

  test("a saturated colour moves to the look's hue; skin, greys and outlines stay", () => {
    const fill = (c: number[]) => ({ ty: "fl", c: { k: [...c] } });
    const blue = fill([0.1, 0.4, 0.9, 1]);
    recolour(blue, 2);
    const [r, g, b] = blue.c.k;
    expect(r > g && b > g).toBe(true); // purple
    for (const kept of [[0.96, 0.8, 0.65, 1], [0.5, 0.5, 0.52, 1], [0.05, 0.05, 0.1, 1]]) {
      const node = fill(kept);
      recolour(node, 1);
      expect(node.c.k).toEqual(kept);
    }
  });

  test("a broken stored style reads as plain", () => {
    expect(styleOf({}, 3)).toEqual({ look: 0, accessory: 0, effect: 0, previews: [] });
    expect(styleOf({ 3: { look: 7, accessory: 2, effect: "x", previews: [1, 9] } } as never, 3)).toEqual({
      look: 0,
      accessory: 2,
      effect: 0,
      previews: [1],
    });
  });
});
