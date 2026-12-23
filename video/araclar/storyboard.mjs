// Bir videonun `storyboard.html`'i, son render'ın gerçek kareleriyle: `bun video/araclar/storyboard.mjs video/videolar/<id>`.
// Sahneler videonun `sahneler.json`'unda: { baslik, giris, sahneler: [[saniye, "aralık", "ne oluyor"], …] }.
import { spawnSync } from "node:child_process";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const klasor = process.argv[2];
if (!klasor) throw new Error("kullanım: bun video/araclar/storyboard.mjs video/videolar/<id>");
const renderlar = readdirSync(join(klasor, "renders")).filter((f) => f.endsWith(".mp4")).sort();
if (!renderlar.length) throw new Error(`${klasor}/renders'ta video yok: önce npm run render`);
const video = join(klasor, "renders", renderlar.at(-1));
const { baslik, giris, sahneler } = JSON.parse(readFileSync(join(klasor, "sahneler.json"), "utf8"));

const kare = (t) => {
  const r = spawnSync("ffmpeg", ["-v", "error", "-ss", String(t), "-i", video, "-frames:v", "1", "-vf", "scale=360:-1", "-q:v", "4", "-f", "image2", "-c:v", "mjpeg", "-"], { maxBuffer: 1 << 24 });
  if (r.status !== 0) throw new Error(String(r.stderr));
  return `data:image/jpeg;base64,${r.stdout.toString("base64")}`;
};

const html = `<!doctype html>
<html lang="tr">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${baslik}</title>
<style>
  :root { --bg: #fff; --text: #17171b; --soft: #63636b; --line: #e5e5ea; }
  @media (prefers-color-scheme: dark) { :root { --bg: #0e0e11; --text: #f4f4f5; --soft: #a1a1aa; --line: #2a2a30; } }
  * { box-sizing: border-box; }
  body { margin: 0 auto; max-width: 1180px; padding: 32px 16px 64px; background: var(--bg); color: var(--text); font: 15px/1.5 -apple-system, system-ui, sans-serif; }
  h1 { margin: 0 0 6px; font-size: 26px; }
  h2 { margin: 28px 0 8px; font-size: 18px; }
  h3 { margin: 10px 0 2px; font-size: 15px; font-variant-numeric: tabular-nums; }
  p, li { color: var(--soft); }
  p { margin: 0 0 12px; }
  em { font-style: normal; color: var(--text); }
  .sahneler { display: grid; gap: 18px; grid-template-columns: repeat(auto-fill, minmax(205px, 1fr)); margin-top: 20px; }
  .tel { aspect-ratio: 9 / 16; width: 100%; border-radius: 18px; overflow: hidden; border: 1px solid var(--line); background: #0b1d48; }
  .tel img { width: 100%; height: 100%; display: block; object-fit: cover; }
</style>
</head>
<body>
<h1>${baslik}</h1>
<p>${giris}</p>
<div class="sahneler">
${sahneler.map(([t, sure, yazi]) => `<article><div class="tel"><img src="${kare(t)}" alt=""></div>\n<h3>${sure}</h3><p>${yazi}</p></article>`).join("\n")}
</div>
<h2>Kurallar</h2>
<ul>
<li>Videoyu izleyen veli oynuyor: soru büyük, 3 saniye; sessiz izleyen de anlar.</li>
<li>Skeç, oyuncu çocuk, seslendirme yok. Oyunda olmayan bir şey gösterilmez: kart oyunun gerçek kaydı; yazılar, süre parçaları ve parmak kurgu katmanı.</li>
<li>Her yazı ve oyun 1080×1920'nin 168–1330 piksel bandında; üstünü uygulamanın çubuğu, altını açıklama ve düğmeler kaplar.</li>
<li>Biçim ortak sahneden (<code>video/araclar/sahne.mjs</code>): Nunito, tek altın vurgu, düz zemin ve yerel ışık, kartın kapanışa taşınması.</li>
</ul>
</body>
</html>
`;
writeFileSync(join(klasor, "storyboard.html"), html);
console.log(`${klasor}/storyboard.html: ${renderlar.at(-1)}, ${sahneler.length} sahne, ${(html.length / 1024).toFixed(0)} KB`);
