// The store images' characters that have no drawing of their own: an avatar's animation (frontend/public/avatars/lottie)
// drawn once, on a transparent ground, into store/art/avatar-<id>.png, 600 px on the long side. The explorer and the
// space game's pictures are taken as they are from frontend/public. Then `sh store/store-images.sh screens`.
//
//   PW_DIR=<folder with node_modules/playwright-core> node store/art.mjs [id…]   default: the ones the page uses
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const { chromium } = await import(pathToFileURL(join(process.env.PW_DIR ?? "", "node_modules/playwright-core/index.mjs")).href);
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dir = join(root, "frontend/public/avatars/lottie");
const player = readFileSync(join(root, "node_modules/lottie-web/build/player/lottie.min.js"), "utf8");
// The robot (2) and the genius girl (5), half way through their animation
const ids = process.argv.length > 2 ? process.argv.slice(2) : ["2", "5"];
const at = 0.5;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 700, height: 700 } });
await page.setContent(`<html><body style="margin:0;background:transparent"><div id="a"></div></body></html>`);
await page.addScriptTag({ content: player });
for (const file of ids.map((id) => `${id}.json`)) {
  const data = JSON.parse(readFileSync(join(dir, file), "utf8"));
  const k = 600 / Math.max(data.w, data.h);
  await page.evaluate(({ data, w, h, at }) => {
    const box = document.getElementById("a");
    box.innerHTML = "";
    Object.assign(box.style, { width: w + "px", height: h + "px" });
    window.anim?.destroy();
    window.anim = lottie.loadAnimation({ container: box, renderer: "svg", loop: false, autoplay: false, animationData: data });
    window.anim.goToAndStop(Math.floor(data.op * at), true);
  }, { data, w: Math.round(data.w * k), h: Math.round(data.h * k), at });
  await page.waitForTimeout(300);
  const png = await page.locator("#a").screenshot({ omitBackground: true });
  writeFileSync(join(root, "store/art", `avatar-${file.replace(".json", "")}.png`), png);
  console.log(file);
}
await browser.close();
