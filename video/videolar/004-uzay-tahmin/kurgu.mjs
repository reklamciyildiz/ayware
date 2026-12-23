// Uzay Macerası reklamı: kayıttaki zamanlardan ve ölçülerden `index.html`'i ve kartın videosunu üretir; görünüş ortak
// sahneden (`../../araclar/sahne.mjs`). `bun kurgu.mjs && npm run check && npm run render` (önce kayıt: ../../README.md).
// Akış: dört "yaklaşık sonucu vur"; her birinde parça 3 saniyede boşalır, parmak gemiyi yanlış meteorların altında
// gezdirir, doğrunun altında bırakır; lazer meteoru vurur, kamera patlamaya yaklaşır. "Kaçını vurdun?"; kart kapanışa
// taşınır. Elle girilen ölçü yok: kırpma, parmak, isabet ve renkler kayıttan ve oyunun kendi fiziğinden.
import { readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { advance, fire, emptyFrame, position, targets } from "../../../matemo/frontend/lib/space/physics.ts";
import { planetById } from "../../../matemo/frontend/lib/space/engine.ts";
import { belge, cubuk, f, kanca, kapanis, kirp, kur, parmak, renk, ses } from "../../araclar/sahne.mjs";
import { gemiler, PARMAK_Y, sorular } from "./senaryo.mjs";

kur(".", ["ui", "laser", "correct", "whoosh", "success"]);
const z = JSON.parse(readFileSync("kaynak/zaman.json", "utf8"));
const adim = (e) => z.adimlar.find((a) => a.etiket === e);
const K = z.genislik / 390; // CSS piksel → kayıt pikseli
const { soru, alan } = adim("soru0").deger;

// ─── zaman (kayıt saniyesi) ──────────────────────────────────────────────────────────────────────────────────────────
const ates = sorular.map((_, i) => adim(`ates${i}`).t);
// İsabet: oyun sıradaki soruya geçtiği an (sayfa yazısının değiştiği an, ölçüldü). Görüntüde patlama o kare gelir;
// yeni sorunun yazısı ekrana kaydın kendi gecikmesiyle (~0,3 sn) düşer: o anı görüntüden ölçeriz.
const isabet = sorular.map((_, i) => ates[i] + adim(`ates${i}`).deger.isabet / 1000);
const yazi = { x: soru.x + 8, y: soru.y + 30, w: 200, h: 40 }; // sorunun büyük satırı
const degisim = [...spawnSync("ffmpeg", ["-v", "info", "-i", "kaynak/oyun.mp4", "-vf", `crop=${2 * Math.round((yazi.w * K) / 2)}:${2 * Math.round((yazi.h * K) / 2)}:${Math.round(yazi.x * K)}:${Math.round(yazi.y * K)},select='gt(scene,0.02)',showinfo`, "-f", "null", "-"], { encoding: "utf8" }).stderr.matchAll(/pts_time:([\d.]+)/g)].map((m) => Number(m[1]));
const yeni = isabet.map((t, i) => {
  const d = degisim.find((x) => x > t - 0.02);
  if (d === undefined || d - t > 0.7) throw new Error(`soru ${i}: yeni soru görüntüde yok (${degisim})`);
  return d;
});
// Video kaydın bu saniyesinden başlar: perde kalkmış, ilk soru ekranda; ilk kare kanca.
const BAS = adim("soru0").t;
const v = (t) => t - BAS;
const q = [0, ...yeni.slice(0, -1).map(v)], fireT = ates.map(v), hit = isabet.map(v);
const DONUK = hit[3] + 0.22; // son patlama ekranda, son soru hâlâ yazılı; kart burada donar
const KAPANIS = hit[3] + 1.6;
const TOPLAM = KAPANIS + 3.4;
if (v(z.sure) < DONUK + 0.1) throw new Error(`kayıt kısa: ${f(v(z.sure))}`);

// ─── kart: soru şeridi ve uçuş alanı ─────────────────────────────────────────────────────────────────────────────────
const C = { x0: 6, x1: 384, y0: soru.y - 6, y1: alan.y + alan.h + 6 };
const Y = 384;
const S = Math.min(2, (1330 - Y) / (C.y1 - C.y0));
const EN = Math.round(S * (C.x1 - C.x0) / 2) * 2, BOY = Math.round(S * (C.y1 - C.y0) / 2) * 2;
const X = (1080 - EN) / 2;
kirp({ girdi: "kaynak/oyun.mp4", cikti: "kaynak/kart.mp4", x: C.x0 * K, y: C.y0 * K, w: (C.x1 - C.x0) * K, h: (C.y1 - C.y0) * K, en: EN, boy: BOY, donuk: "kaynak/donuk.jpg", donukT: BAS + DONUK - 0.03 });
const icte = (cx, cy) => [(cx - C.x0) * S, (cy - C.y0) * S];
const yer = (cx, cy) => { const [x, y] = icte(cx, cy); return [X + x, Y + y]; };
/** Uçuş alanının oranları (0–1) → videodaki nokta. */
const alanda = (ax, ay) => yer(alan.x + alan.w * ax, alan.y + alan.h * ay);

// Renkler: sayfanın alt zemini kayıttan; ışık Pyra'nın kendi rengi (oyun alanının çerçevesi): göğü bu zeminde görünmez.
const ZEMIN = renk("kaynak/oyun.mp4", 3, z.yukseklik - 6, BAS + 0.5);
const GOK = planetById("pyra").color;

// ─── patlamanın yeri: oyunun kendi fiziğiyle (lazer gemiden çıkar, ilk değdiği meteor) ─────────────────────────────────
// Meteorların saati her soruda sıfırdan başlar: ilk soruda kalkışta, sonra her isabette.
const saatBasi = [adim("kalkis").t, ...isabet.slice(0, -1)];
const patlama = sorular.map((s, i) => {
  const liste = targets(s.options.length);
  let frame = fire({ ...emptyFrame(), elapsed: ates[i] - saatBasi[i] }, gemiler[i]);
  for (let k = 1; k < 240; k++) {
    const r = advance(frame, 1 / 120, liste, 1);
    frame = r.frame;
    if (r.impact) {
      if (r.impact.value !== s.right) throw new Error(`soru ${i}: lazer ${s.options[r.impact.value]} meteoruna gider`);
      const p = position(r.impact, frame.elapsed, 1);
      return alanda(p.x, p.y);
    }
  }
  throw new Error(`soru ${i}: isabet yok`);
});

// ─── kancalar ────────────────────────────────────────────────────────────────────────────────────────────────────────
const KANCA = [
  ["Hesap yok, <em>tahmin var</em> ⏱", "yok"],
  ["Yuvarla: <em>70 × 40</em> 😏", "kelime"],
  ["Sıfırları <em>say!</em> 👀", "satir"],
  ["Son meteor. <em>Hızlı!</em>", "renk"],
];
const kancalar = KANCA.map(([yazi, giris], i) => kanca(`h${i}`, yazi, i === 0 ? 0 : q[i] + 0.08, i === 3 ? hit[3] + 0.5 : q[i + 1] - 0.05 + 0.17, giris));
kancalar.push(kanca("h4", "Kaçını <em>vurdun?</em> 👇", hit[3] + 0.5, KAPANIS + 0.17, "kelime"));

// ─── süre: parça ateşte biter, isabette yeniden dolar ────────────────────────────────────────────────────────────────
const sure = cubuk({ x: X + 6, y: 352, en: EN - 12, parcalar: q.map((t, i) => [t, fireT[i], hit[i] + 0.02]), bit: KAPANIS + 0.2 });
const ustTw = [`  tl.to("#ust", { opacity: 0, filter: "blur(8px)", duration: 0.16, ease: "power2.in" }, ${f(KAPANIS)});`];
sure.tw.push(`  tl.to(".parca", { opacity: 0, duration: 0.16, ease: "power2.in" }, ${f(KAPANIS)});`);

// ─── parmak: gemiyi sürer (kayıttaki gerçek dokunuşlar) ──────────────────────────────────────────────────────────────
const el = parmak();
sorular.forEach((_, i) => {
  const { iz } = adim(`surus${i}`).deger;
  const t0 = v(adim(`surus${i}`).t);
  const nokta = (x) => alanda(x, PARMAK_Y);
  if (i === 0) el.gir(nokta(iz[0][1]), t0 - 0.55, 0.45);
  el.tut(nokta(iz[0][1]), t0);
  // Kayıttaki her kayış: yumuşak hızlanıp yavaşlayarak (senaryodaki eğri, power1.inOut).
  for (let k = 1; k + 1 < iz.length; k += 2) el.git(nokta(iz[k + 1][1]), t0 + iz[k][0] / 1000, (iz[k + 1][0] - iz[k][0]) / 1000, "power1.inOut");
  el.birak(nokta(iz.at(-1)[1]), fireT[i]);
  if (i === sorular.length - 1) el.cik(fireT[i] + 0.45);
});

// ─── kamera: isabette patlamaya yaklaşır, sonra geri çekilir ─────────────────────────────────────────────────────────
const kamera = [];
sorular.forEach((_, i) => {
  const [px, py] = patlama[i];
  kamera.push(`  tl.set("#kamera", { transformOrigin: "${f(px - X)}px ${f(py - Y)}px" }, ${f(hit[i] - 0.01)});`);
  kamera.push(`  tl.to("#kamera", { scale: 1.07, duration: 0.3, ease: "power3.out" }, ${f(hit[i])});`);
  kamera.push(`  tl.to("#kamera", { scale: 1, duration: 0.42, ease: "power2.inOut" }, ${f(i === 3 ? hit[i] + 0.75 : Math.min(hit[i] + 0.6, (q[i + 1] ?? KAPANIS) + 0.3))});`);
});

// ─── kapanış ─────────────────────────────────────────────────────────────────────────────────────────────────────────
const ekranlar = ["daily", "learn"].map((e) => [e, renk(`assets/ekranlar/${e}.png`, 4, 4)]);
const son = kapanis({ t: KAPANIS, bit: TOPLAM, cumle: "Önce tahmin, <em>sonra hesap.</em>", kart: { y: Y, boy: BOY }, ekranlar, zemin: ZEMIN });

// ─── sesler: oyunun kendi dosyaları ──────────────────────────────────────────────────────────────────────────────────
const sesler = [];
sorular.forEach((_, i) => {
  for (let k = 0; k < 3; k++) sesler.push(ses(`t${i}${k}`, "ui", q[i] + 0.3 + k * ((fireT[i] - q[i] - 0.3) / 3), 0.15, k === 2 ? 0.5 : 0.35, 3));
  sesler.push(ses(`l${i}`, "laser", fireT[i] + 0.01, 0.35, 0.7, 9));
  sesler.push(ses(`d${i}`, "correct", hit[i] + 0.01, 0.5, 1, 4));
});
sesler.push(ses("gecis", "whoosh", KAPANIS + 0.04, 0.34, 0.7, 5));
sesler.push(ses("basari", "success", KAPANIS + 0.4, 1.5, 0.75, 6));

const govde = [
  `  <div id="ust" class="clip" data-start="0" data-duration="${f(KAPANIS + 0.2)}" data-track-index="1">4. SINIF · TAHMİN</div>`,
  ...kancalar.map((k) => k.html),
  sure.html,
  `  <div id="el" class="clip" data-start="${f(Math.max(0.05, v(adim("surus0").t) - 0.55))}" data-duration="${f(fireT[3] + 0.8 - Math.max(0.05, v(adim("surus0").t) - 0.55))}" data-track-index="8"><span id="el-y" data-layout-ignore>👆</span></div>`,
  son.html,
].join("\n");

writeFileSync(
  "index.html",
  belge({
    baslik: "Uzay Macerası: hesap yok, tahmin var",
    toplam: TOPLAM,
    zemin: ZEMIN,
    parilti: GOK,
    kart: { x: X, y: Y, en: EN, boy: BOY, video: "kaynak/kart.mp4", mediaStart: BAS, sure: DONUK, donuk: "kaynak/donuk.jpg" },
    govde,
    tw: [...ustTw, ...kancalar.flatMap((k) => k.tw), ...sure.tw, ...el.tw, ...kamera, ...son.tw],
    css: [sure.css, el.css, son.css].join("\n"),
    sesler,
  }),
);
console.log(`kart ${EN}×${BOY} @${f(S)} (${X},${Y}); sorular ${q.map(f).join(", ")}; ateş ${fireT.map(f).join(", ")}; isabet ${hit.map(f).join(", ")}; görüntüde ${yeni.map((t, i) => f(t - isabet[i])).join(", ")} sonra; kapanış ${f(KAPANIS)}; toplam ${f(TOPLAM)}; zemin ${ZEMIN}, gök ${GOK}`);
