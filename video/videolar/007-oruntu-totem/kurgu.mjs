// Örüntü Ormanı, Hareketli Totemler: kayıttaki zamanlardan ve ölçülerden `index.html`'i ve telefonun videosunu üretir;
// görünüş ortak sahneden (`../../araclar/sahne.mjs`). `bun kurgu.mjs && npm run check && npm run render` (önce kayıt:
// ../../README.md).
// Akış: beş görev art arda, beşi beş ayrı iş; hızlı (README → Zorluk: soruyu izleyen de çözebilmeli: oklar dönüyor,
// boyutlar sırayla değişiyor, ikisi de bir bakışta görülür). Sonda bozan taşı ararken önce yanlışına dokunur, telefon
// sarsılır; doğrusu gelince "Sen kaçta takıldın?". Zemin orman yeşili (001 lacivert, 005 gökyüzü, 006 krem).
import { readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { belge, cubuk, f, kanca, kapanis, kirp, kur, parmak, renk, ses, tema, telefonYeri } from "../../araclar/sahne.mjs";
import { DURUM, dusun, plan, sorular } from "./senaryo.mjs";

tema({ ust: "#9fd9c2", vurgu: "#ffd36b", soluk: "#4f7d6c", dolu: "#ffd36b", bos: "rgb(255 255 255 / 0.16)", rozet: "rgb(255 255 255 / 0.12)", rozetYazi: "#e3fff3" });
kur(".", ["ui", "correct", "wrong", "whoosh", "success"]);
const z = JSON.parse(readFileSync("kaynak/zaman.json", "utf8"));
const adim = (e) => {
  const a = z.adimlar.find((a) => a.etiket === e);
  if (!a) throw new Error(`kayıtta ${e} yok`);
  return a;
};
const T = telefonYeri({ z, durum: DURUM });
const { K, EN, BOY, D, KENAR, X, Y, UST, yer } = T;

// ─── zaman (kayıt saniyesi) ──────────────────────────────────────────────────────────────────────────────────────────
const gorev = sorular.map((_, i) => adim(`gorev${i}`));
const geldi = gorev.map((a) => a.t + a.deger.gecti / 1000);
const log = gorev.map((a, i) => a.deger.log.map((l) => ({ ...l, t: geldi[i] + l.ms / 1000 })));
log.forEach((l, i) => {
  const sonuc = l.filter((x) => "dogru" in x).map((x) => x.dogru).join();
  if (sonuc !== (i === 4 ? "false,true" : "true")) throw new Error(`görev ${i + 1}: kontroller ${sonuc}`);
});
// Kayıt kaymamış olmalı: doğru kontrolde "Kontrol et" düğmesi kaybolur, görüntüde hemen.
log.forEach((l, i) => {
  const k = l.at(-1).kutu;
  const ds = [...spawnSync("ffmpeg", ["-v", "info", "-i", "kaynak/oyun.mp4", "-vf", `crop=${2 * Math.round((k.w * K) / 2)}:${2 * Math.round((k.h * K) / 2)}:${Math.round(k.x * K)}:${Math.round(k.y * K)},select='gt(scene,0.05)',showinfo`, "-f", "null", "-"], { encoding: "utf8" }).stderr.matchAll(/pts_time:([\d.]+)/g)].map((m) => Number(m[1]));
  const d = ds.find((x) => x > l.at(-1).t - 0.05);
  if (d === undefined || d - l.at(-1).t > 0.25) throw new Error(`görev ${i + 1}: kayıt kaymış (${d && f(d - l.at(-1).t)} sn), yeniden kaydet`);
});

const BAS = geldi[0] + 0.3;
const v = (t) => t - BAS;
const q = geldi.map((t) => Math.max(0, v(t)));
const dogru = log.map((l) => v(l.at(-1).t));
const yanlis = v(log[4].find((x) => x.dogru === false).t);
const DONUK = dogru.at(-1) + 1.1;
const KAPANIS = dogru.at(-1) + 2.0;
const TOPLAM = KAPANIS + 3.4;
if (v(z.sure) < DONUK + 0.1) throw new Error(`kayıt kısa: ${f(v(z.sure))}`);

kirp({ girdi: "kaynak/oyun.mp4", cikti: "kaynak/kart.mp4", x: 0, y: 0, w: z.genislik, h: z.yukseklik, en: EN, boy: BOY, donuk: "kaynak/donuk.jpg", donukT: BAS + DONUK - 0.03 });
const DURUM_RENK = renk("kaynak/oyun.mp4", 200, 3, BAS + 0.5);
const ZEMIN = "#0e3a2f";
const YESIM = "#5fe0b0";

// ─── kancalar ────────────────────────────────────────────────────────────────────────────────────────────────────────
const G = 0.12;
const kancalar = [
  kanca("h0", "Sıradaki <em>hangisi?</em> 🧩", 0, q[1] + G, "yok"),
  kanca("h1", "Boşluğa <em>ne gelir?</em>", q[1] + G, q[2] + G, "kelime"),
  kanca("h2", "Üçünü <em>sırala</em> ⚡", q[2] + G, q[3] + G, "satir"),
  kanca("h3", "<em>Kural</em> ne?", q[3] + G, q[4] + G, "kelime"),
  kanca("h4", "Kuralı bozan <em>hangisi?</em> 🔍", q[4] + G, yanlis + 0.1 + G, "satir"),
  kanca("h5", "O <em>değil!</em> 😅", yanlis + 0.1 + G, dogru[4] + 0.15 + G, "renk"),
  kanca("h6", "Sen kaçta <em>takıldın?</em> 👇", dogru[4] + 0.15 + G, KAPANIS + 0.17, "kelime"),
];

// ─── süre: beş parça, her görevde biri ───────────────────────────────────────────────────────────────────────────────
const sure = cubuk({ x: X + 6, y: 300, en: EN - 12, parcalar: q.map((t, i) => [t, dogru[i]]), bit: KAPANIS + 0.2 });
sure.tw.push(`  tl.to(".parca", { opacity: 0, duration: 0.16, ease: "power2.in" }, ${f(KAPANIS)});`);
const ustTw = [`  tl.to("#ust", { opacity: 0, filter: "blur(8px)", duration: 0.16, ease: "power2.in" }, ${f(KAPANIS)});`];

// ─── parmak ──────────────────────────────────────────────────────────────────────────────────────────────────────────
const el = parmak();
const uc = (b) => yer(b.x + b.w * 0.5, b.y + b.h * 0.62);
// Görevler arası parmak telefonun sağ kenarında, ekranın dışında: oyunun "Doğru!" açıklamasını kapatmaz.
const DINLENME = [X + EN + 70, Y + 560];
sorular.forEach((_, i) => {
  const t0 = v(geldi[i]);
  const ilk = gorev[i].deger.ilk;
  const l = log[i];
  // Tereddüt: dokunmadan önce başka bir seçeneğin üstüne gider.
  const tereddut = dusun.find(([g]) => g === i);
  if (tereddut) {
    const a = uc(ilk.hedefler[tereddut[1]]);
    if (i === 0) el.gir(a, 0.05, 0.45);
    else el.git(a, t0 + 0.35, 0.36, "power2.out");
  }
  l.forEach((x, n) => {
    const t = v(x.t), p = uc(x.kutu);
    const once = n ? v(l[n - 1].t) : tereddut ? (i === 0 ? 0.5 : t0 + 0.71) : Math.max(t0, dogru[i - 1] + 0.62);
    const sure = Math.min(0.36, Math.max(0.16, t - once - 0.06));
    el.git(p, t - sure - 0.04, sure, n ? "power2.inOut" : "power2.out");
    el.bas(t);
  });
  el.git(DINLENME, dogru[i] + 0.16, 0.42, "power2.inOut");
});
el.cik(KAPANIS - 0.1, 0.3);

// ─── telefon: yanlışta sarsılır ──────────────────────────────────────────────────────────────────────────────────────
const kamera = [];
[-14, 14, -10, 8, -4].forEach((x, n) => kamera.push(`  tl.to("#kart", { x: ${x}, duration: ${n ? 0.06 : 0.05}, ease: "power1.inOut" }, ${f(yanlis + 0.04 + (n ? 0.05 + (n - 1) * 0.06 : 0))});`));
kamera.push(`  tl.to("#kart", { x: 0, duration: 0.06, ease: "power1.out" }, ${f(yanlis + 0.33)});`);

// ─── kapanış ─────────────────────────────────────────────────────────────────────────────────────────────────────────
const ekranlar = ["daily", "learn"].map((e) => [e, renk(`assets/ekranlar/${e}.png`, 4, 4)]);
const son = kapanis({ t: KAPANIS, bit: TOPLAM, cumle: "Örüntüler, <em>oyun gibi.</em>", kart: { y: UST, boy: T.DIS }, ekranlar, zemin: ZEMIN, olcek: 0.42 });

// ─── sesler ──────────────────────────────────────────────────────────────────────────────────────────────────────────
const sesler = [];
log.forEach((l, i) =>
  l.forEach((x, n) => {
    const t = v(x.t);
    if (t < 0) return;
    sesler.push(ses(`u${i}${n}`, "ui", t, 0.13, 0.4, 12 + (n % 2)));
    if ("dogru" in x) sesler.push(x.dogru ? ses(`d${i}${n}`, "correct", t + 0.04, 0.5, 1, 4) : ses(`y${i}${n}`, "wrong", t + 0.04, 0.47, 0.9, 4));
  }),
);
sesler.push(ses("gecis", "whoosh", KAPANIS + 0.04, 0.34, 0.7, 5));
sesler.push(ses("basari", "success", KAPANIS + 0.4, 1.5, 0.75, 6));

const govde = [
  `  <div id="ust" class="clip" data-start="0" data-duration="${f(KAPANIS + 0.2)}" data-track-index="1">3. SINIF · ÖRÜNTÜLER</div>`,
  ...kancalar.map((k) => k.html),
  sure.html,
  `  <div id="el" class="clip" data-start="0.05" data-duration="${f(KAPANIS + 0.25)}" data-track-index="8"><span id="el-y" data-layout-ignore>👆</span></div>`,
  son.html,
].join("\n");

writeFileSync(
  "index.html",
  belge({
    baslik: "Örüntü Ormanı: sen kaçta takıldın?",
    toplam: TOPLAM,
    zemin: ZEMIN,
    parilti: YESIM,
    kart: { x: X, y: Y, en: EN, boy: BOY, telefon: { durum: D, kenar: KENAR, renk: DURUM_RENK }, video: "kaynak/kart.mp4", mediaStart: BAS, sure: DONUK, donuk: "kaynak/donuk.jpg" },
    govde,
    tw: [...ustTw, ...kancalar.flatMap((k) => k.tw), ...sure.tw, ...el.tw, ...kamera, ...son.tw],
    css: [sure.css, el.css, son.css, `  #ust { top: 150px; }\n  .kanca { top: 186px; }`].join("\n"),
    sesler,
  }),
);
console.log(`telefon ${EN}×${BOY} (${X},${Y}); görevler ${q.map(f).join(", ")}; doğrular ${dogru.map(f).join(", ")}, yanlış ${f(yanlis)}; kapanış ${f(KAPANIS)}; toplam ${f(TOPLAM)}`);
