// The store images' screens (store-images.html): the real app, from the running dev server, 390×844 @3, filled with
// `seed.ts`'s child in a fresh headless browser (nothing is written to anyone's own browser). Output:
// store/screens/tr-<name>.png; then `sh store/store-images.sh screens` embeds them in the page.
//
//   bun store/seed.ts > /tmp/mm-seed.json
//   PW_DIR=<folder with node_modules/playwright-core> node store/capture.mjs /tmp/mm-seed.json [http://localhost:5030] [name…]
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const { chromium } = await import(pathToFileURL(join(process.env.PW_DIR ?? "", "node_modules/playwright-core/index.mjs")).href);
const [seedFile, base = "http://localhost:5150", ...only] = process.argv.slice(2);
const seed = JSON.parse(readFileSync(seedFile, "utf8"));
const out = join(dirname(fileURLToPath(import.meta.url)), "screens");

// [name, path, buttons to press in turn (exact text), wait after each press in ms, screen height (default 844)]
// Space on a shorter screen: its play field takes the height that's left, so the ship comes up into the part of the
// phone the store images show (their phones run off the bottom edge; Selim, 7 December 2026: "roketi kadraja almak lazım").
const SCREENS = [
  ["space", "/games/space", ["Kalkış", "Kalkış"], 2600, 620],
  ["daily", "/daily", [], 0],
  ["time", "/games/time", ["Kuleye çık"], 2000],
  ["lesson", "/learn/lesson/g3_story_two_step", [], 0],
  ["games", "/games", [], 0],
  ["avatars", "/profile/avatars", [], 0],
];

const browser = await chromium.launch();
for (const [name, path, presses, wait, height = 844] of SCREENS) {
  if (only.length && !only.includes(name)) continue;
  // A fresh child for every screen: one screen's run doesn't show up in the next.
  const ctx = await browser.newContext({ viewport: { width: 390, height }, deviceScaleFactor: 3, colorScheme: "dark" });
  await ctx.addInitScript((s) => {
    if (sessionStorage.getItem("mm.seeded")) return;
    for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v);
    sessionStorage.setItem("mm.seeded", "1");
  }, seed);
  const page = await ctx.newPage();
  await page.goto(base + path, { waitUntil: "networkidle" });
  // Next's dev badge is not the app.
  await page.addStyleTag({ content: "nextjs-portal { display: none !important; }" });
  await page.waitForTimeout(1500);
  for (const text of presses) {
    await page.getByText(text, { exact: true }).first().click();
    await page.waitForTimeout(wait);
  }
  await page.screenshot({ path: join(out, `tr-${name}.png`) });
  console.log(name);
  await ctx.close();
}
await browser.close();
