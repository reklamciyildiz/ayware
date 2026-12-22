// The explorer's three costumes (frontend/public/avatars/explorer-*.webp, the Kotlin app's art) carry a pale backdrop
// left from their cut-out: behind and between the legs (Selim, 7 December 2026: "bacaklarda arka plan tam kesilmemiş").
// This clears it for the store images: from a seed in the backdrop it spreads to neighbours of nearly the same pale colour
// (the drawing's dark outlines stop it), inside a box round the legs, and makes them transparent.
// Output: store/art/explorer-<costume>.png. Then `sh store/store-images.sh screens`.
//
//   PW_DIR=<folder with node_modules/playwright-core> node store/explorers.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const { chromium } = await import(pathToFileURL(join(process.env.PW_DIR ?? "", "node_modules/playwright-core/index.mjs")).href);
const root = join(dirname(fileURLToPath(import.meta.url)), "..");

// [seeds in the backdrop (x, y on the 512 × 768 picture), box the fill stays in: x0, y0, x1, y1, pink: only pinkish
// or lilac pixels (the space suit is white itself, a little warm; its backdrop is a pink-lilac glow, blue above green)]
const COSTUMES = {
  classic: [[[260, 600], [270, 630], [180, 560], [182, 600]], [150, 440, 330, 690], false],
  forest: [[[270, 600], [275, 640], [175, 560], [178, 610]], [150, 440, 330, 690], false],
  space: [[[250, 600], [260, 640], [180, 560], [185, 610], [183, 539], [269, 544], [185, 520]], [150, 440, 330, 690], true],
};

const browser = await chromium.launch();
const page = await browser.newPage();
for (const [name, [seeds, box, pink]] of Object.entries(COSTUMES)) {
  const url = "data:image/webp;base64," + readFileSync(join(root, `frontend/public/avatars/explorer-${name}.webp`)).toString("base64");
  const png = await page.evaluate(async ({ url, seeds, box, pink }) => {
    const img = new Image();
    img.src = url;
    await img.decode();
    const c = document.createElement("canvas");
    c.width = img.width; c.height = img.height;
    const g = c.getContext("2d");
    g.drawImage(img, 0, 0);
    const im = g.getImageData(0, 0, c.width, c.height), d = im.data, W = c.width;
    const [x0, y0, x1, y1] = box;
    const light = (i) => d[i + 3] > 0 && d[i] + d[i + 1] + d[i + 2] > 470
      && (!pink || d[i + 2] - d[i + 1] > 12);
    const near = (i, j) => Math.abs(d[i] - d[j]) + Math.abs(d[i + 1] - d[j + 1]) + Math.abs(d[i + 2] - d[j + 2]) < 36;
    const seen = new Uint8Array(W * c.height);
    const stack = [];
    for (const [x, y] of seeds) { const i = (y * W + x) * 4; if (light(i)) { stack.push([x, y]); seen[y * W + x] = 1; } }
    const gone = [];
    while (stack.length) {
      const [x, y] = stack.pop(), i = (y * W + x) * 4;
      gone.push(i);
      for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
        if (nx < x0 || nx > x1 || ny < y0 || ny > y1 || seen[ny * W + nx]) continue;
        const j = (ny * W + nx) * 4;
        if (d[j + 3] === 0 || !light(j) || !near(i, j)) continue;
        seen[ny * W + nx] = 1;
        stack.push([nx, ny]);
      }
    }
    for (const i of gone) d[i + 3] = 0;
    // A soft edge: a kept pixel next to a cleared one keeps half of itself
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const k = y * W + x;
      if (seen[k]) continue;
      if (seen[k + 1] || seen[k - 1] || seen[k + W] || seen[k - W]) { const i = k * 4; if (light(i)) d[i + 3] = Math.min(d[i + 3], 90); }
    }
    g.putImageData(im, 0, 0);
    return c.toDataURL("image/png");
  }, { url, seeds, box, pink });
  writeFileSync(join(root, "store/art", `explorer-${name}.png`), Buffer.from(png.split(",")[1], "base64"));
  console.log(name);
}
await browser.close();
