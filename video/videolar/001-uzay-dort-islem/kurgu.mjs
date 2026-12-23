// Uzay Macerası, dört işlem reklamı: kayıttaki zamanlardan ve ölçülerden `index.html`'i ve kartın videosunu üretir;
// görünüş ortak sahneden (`../../araclar/sahne.mjs`). `bun kurgu.mjs && npm run check && npm run render` (önce kayıt:
// ../../README.md).
// Akış: dört soru, dördü dört ayrı iş (README → Zorluk): ısınma (258 − 150), tuzak (6 × 9: önce 56 vurulur, telefon
// sarsılır, sonra 54), hız (72 ÷ 9), izleyene (107 + 235: parmak şıklar arasında kalır, kare donar, "Bunu sen
// söyle"); telefon kapanışa taşınır. Oyun gerçek oranlı bir telefonun bütün ekranında; ekranın içine yaklaşan kamera
// yok, içeriği kırpıyordu (22 Aralık 2026, Selim). Elle girilen ölçü yok: kırpma, parmak, isabet ve renkler
// kayıttan ve oyunun kendi fiziğinden.
import { readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { advance, fire, emptyFrame, position, targets } from "../../../matemo/frontend/lib/space/physics.ts";
import { planetById } from "../../../matemo/frontend/lib/space/engine.ts";
import { belge, cubuk, f, kanca, kapanis, kirp, kur, parmak, renk, ses } from "../../araclar/sahne.mjs";
import { DURUM, gemiler, PARMAK_Y, plan, RUN, sorular, tuzak } from "./senaryo.mjs";

kur(".", ["ui", "laser", "correct", "wrong", "whoosh", "success"]);
const z = JSON.parse(readFileSync("kaynak/zaman.json", "utf8"));
const adim = (e) => {
  const a = z.adimlar.find((a) => a.etiket === e);
  if (!a) throw new Error(`kayıtta ${e} yok`);
  return a;
};
const K = z.genislik / 390; // CSS piksel → kayıt pikseli
const { soru, alan } = adim("soru0").deger;

// ─── vuruşlar (kayıt saniyesi) ───────────────────────────────────────────────────────────────────────────────────────
const vuruslar = plan.flatMap((vs, i) =>
  vs.flatMap((s, k) => {
    if (!s.ates) return [];
    const a = adim(`ates${i}${k}`);
    return [{ i, k, ates: a.t, isabet: a.t + a.deger.isabet / 1000, dogru: a.deger.dogru, gemi: gemiler[i][k] }];
  }),
);
vuruslar.forEach((s) => {
  const beklenen = !(s.i === 1 && s.k === 0);
  if (s.dogru !== beklenen) throw new Error(`soru ${s.i}, vuruş ${s.k}: ${s.dogru ? "doğru" : "yanlış"} çıktı`);
});
const dogruVurus = (i) => vuruslar.find((s) => s.i === i && s.dogru);

// Yeni sorunun yazısı ekrana kaydın kendi gecikmesiyle (~0,3 sn) düşer: o anı görüntüden ölçeriz.
const yazi = { x: soru.x + 8, y: soru.y + 8, w: 220, h: 44 };
const degisim = [...spawnSync("ffmpeg", ["-v", "info", "-i", "kaynak/oyun.mp4", "-vf", `crop=${2 * Math.round((yazi.w * K) / 2)}:${2 * Math.round((yazi.h * K) / 2)}:${Math.round(yazi.x * K)}:${Math.round(yazi.y * K)},select='gt(scene,0.02)',showinfo`, "-f", "null", "-"], { encoding: "utf8" }).stderr.matchAll(/pts_time:([\d.]+)/g)].map((m) => Number(m[1]));
const yeniSoru = [0, 1, 2].map((i) => {
  const t = dogruVurus(i).isabet;
  const d = degisim.find((x) => x > t - 0.02);
  if (d === undefined || d - t > 0.7) throw new Error(`soru ${i + 1}: görüntüde yok (${degisim})`);
  return d;
});

// Video kaydın bu saniyesinden başlar: perde kalkmış, ilk soru ekranda; ilk kare kanca.
// İlk meteor kalkıştan ~0,8 sn sonra ekrana girer: ilk karede üç şık da görünsün diye video kalkıştan 1 sn sonra başlar.
const BAS = Math.max(adim("soru0").t, adim("kalkis").t + 1);
const v = (t) => t - BAS;
const q = [0, ...yeniSoru.map(v)];
const V = vuruslar.map((s) => ({ ...s, ates: v(s.ates), isabet: v(s.isabet) }));
const hit = (i) => V.find((s) => s.i === i && s.dogru);
const yanlis = V.find((s) => !s.dogru);
// Son soru: senaryonun beklediği an (342 dağlara inerken) kare donar.
const s3 = adim("surus30");
const DONUK = v(s3.t) + s3.deger.son / 1000 + 0.05; // parmak son durakta, 342 yere inmek üzere
const KAPANIS = DONUK + 2.3;
const TOPLAM = KAPANIS + 3.4;
if (v(z.sure) < DONUK + 0.1) throw new Error(`kayıt kısa: ${f(v(z.sure))}`);

// ─── telefon: uygulamanın bütün ekranı, üstünde durum çubuğu ────────────────────────────────────────────────────────────
const EN = 700; // telefon ekranı geniş: yanlarda boşluk kalmasın (22 Aralık 2026)
const S = EN / 390;
const BOY = 2 * Math.round((S * z.yukseklik) / K / 2);
const D = Math.round(S * DURUM), KENAR = 12;
const UST = 322; // telefonun dış üst kenarı: kancanın ve sürenin hemen altında
const X = (1080 - EN) / 2, Y = UST + KENAR + D;
kirp({ girdi: "kaynak/oyun.mp4", cikti: "kaynak/kart.mp4", x: 0, y: 0, w: z.genislik, h: z.yukseklik, en: EN, boy: BOY, donuk: "kaynak/donuk.jpg", donukT: BAS + DONUK - 0.03 });
const yer = (cx, cy) => [X + cx * S, Y + cy * S];
/** Uçuş alanının oranları (0–1) → videodaki nokta. */
const alanda = (ax, ay) => yer(alan.x + alan.w * ax, alan.y + alan.h * ay);
const DURUM_RENK = renk("kaynak/oyun.mp4", 200, 3, BAS + 0.5);

// Renkler: sayfanın alt zemini kayıttan; ışık Nova'nın kendi rengi (oyun alanının çerçevesi).
const ZEMIN = renk("kaynak/oyun.mp4", 3, z.yukseklik - 6, BAS + 0.5);
const GOK = planetById("nova").color;

// ─── patlamanın yeri: oyunun kendi fiziğiyle; kayıttaki vuruşların hedefi tuttu mu (yanlış meteora giden kurguyu durdurur)
// Meteorların saati kalkışta ve her isabette (yanlışta da) sıfırdan başlar.
const saatBasi = [adim("kalkis").t, ...vuruslar.slice(0, -1).map((s) => s.isabet)];
vuruslar.forEach((s, n) => {
  const liste = targets(sorular[s.i].options.length);
  let frame = fire({ ...emptyFrame(), elapsed: s.ates - saatBasi[n] }, s.gemi);
  const hedef = s.dogru ? sorular[s.i].right : tuzak;
  for (let k = 1; k < 240; k++) {
    const r = advance(frame, 1 / 120, liste, RUN.tier);
    frame = r.frame;
    if (r.impact) {
      if (r.impact.value !== hedef) throw new Error(`soru ${s.i}: lazer ${sorular[s.i].options[r.impact.value]} meteoruna gider`);
      return;
    }
  }
  throw new Error(`soru ${s.i}: isabet yok`);
});

// Donan karede üç şık da görünür: izleyen hepsini görmeden "sen söyle" denmez.
{
  const at = BAS + DONUK - vuruslar.at(-1).isabet;
  const ys = targets(sorular[3].options.length).map((t) => position(t, at, RUN.tier).y);
  if (ys.some((y) => y < 0.02 || y > 0.73)) throw new Error(`donuk karede bir meteor ekranda değil (${ys.map(f)})`);
}

// ─── kancalar: her soruda başka bir iş, başka bir giriş ──────────────────────────────────────────────────────────────
// Her kanca öncekinin çıkışı bitince gelir (README → Biçim: önceki çıkmadan gelmez).
const G = 0.12;
const kancalar = [
  kanca("h0", "Çocuğundan <em>hızlı</em> mısın? ⏱", 0, q[1] + G, "yok"),
  kanca("h1", "6 × 9… <em>emin misin?</em> 😏", q[1] + G, yanlis.isabet + G, "kelime"),
  kanca("h2", "<em>56</em> değil! 😬", yanlis.isabet + G, q[2] + G, "renk"),
  kanca("h3", "Şimdi <em>hızlı!</em> ⚡", q[2] + G, q[3] + G, "satir"),
  kanca("h4", "Son soru, <em>dikkat</em> 👀", q[3] + G, DONUK + G, "kelime"),
  kanca("h5", "Bunu <em>sen</em> söyle 👇", DONUK + G, KAPANIS + 0.17, "satir"),
];

// ─── süre: parça ateşte biter, doğruda yeniden dolar; son parça izleyene bırakılır, yarıda kalır ─────────────────────
const sure = cubuk({
  x: X + 6,
  y: 300,
  en: EN - 12,
  parcalar: [
    [q[0], hit(0).ates, hit(0).isabet + 0.02],
    [q[1], hit(1).ates, hit(1).isabet + 0.02],
    [q[2], hit(2).ates, hit(2).isabet + 0.02],
    [q[3], q[3] + (DONUK - q[3]) * 1.8, undefined, DONUK],
  ],
  bit: KAPANIS + 0.2,
});
// Yanlış vuruşta parça mercana döner (son saniyesi de mercan: geri altına dönmez).
// (Son saniyeye denk gelirse parça zaten mercana dönüyor.)
if (yanlis.isabet < hit(1).ates - 1.1) sure.tw.push(`  tl.to("#p1", { backgroundColor: "#ff7a6b", duration: 0.06, ease: "none" }, ${f(yanlis.isabet)});`);
const ustTw = [`  tl.to("#ust", { opacity: 0, filter: "blur(8px)", duration: 0.16, ease: "power2.in" }, ${f(KAPANIS)});`];
sure.tw.push(`  tl.to(".parca", { opacity: 0, duration: 0.16, ease: "power2.in" }, ${f(KAPANIS)});`);

// ─── parmak: gemiyi sürer (kayıttaki gerçek dokunuşlar) ──────────────────────────────────────────────────────────────
const el = parmak();
const nokta = (x) => alanda(x, PARMAK_Y);
plan.forEach((vs, i) =>
  vs.forEach((s, k) => {
    const { iz } = adim(`surus${i}${k}`).deger;
    const t0 = v(adim(`surus${i}${k}`).t);
    if (i === 0 && k === 0) {
      // Parmak, girişine vakit varsa sağ alttan gelir; yoksa ilk karede gemide durur (video hemen başlar).
      if (t0 > 0.6) el.gir(nokta(iz[0][1]), t0 - 0.55, 0.43);
      else el.tw.push(`  tl.set("#el-y", { rotation: -10 }, 0);`), el.git(nokta(iz[0][1]), 0, 0.01);
    }
    el.tut(nokta(iz[0][1]), t0);
    // Kayıttaki her kayış: yumuşak hızlanıp yavaşlayarak (senaryodaki eğri, power1.inOut).
    for (let n = 1; n + 1 < iz.length; n += 2) {
      if (Math.abs(iz[n + 1][1] - iz[n][1]) < 1e-6) continue;
      el.git(nokta(iz[n + 1][1]), t0 + iz[n][0] / 1000, (iz[n + 1][0] - iz[n][0]) / 1000, "power1.inOut");
    }
    if (s.ates) el.birak(nokta(iz.at(-1)[1]), V.find((x) => x.i === i && x.k === k).ates);
  }),
);
el.cik(KAPANIS - 0.1, 0.3);

// ─── telefon: yanlışta sarsılır; ekranın içine kamera girmez ─────────────────────────────────────────────────────────
const kamera = [];
[-14, 14, -10, 8, -4].forEach((x, n) => kamera.push(`  tl.to("#kart", { x: ${x}, duration: ${n ? 0.06 : 0.05}, ease: "power1.inOut" }, ${f(yanlis.isabet + (n ? 0.05 + (n - 1) * 0.06 : 0))});`));
kamera.push(`  tl.to("#kart", { x: 0, duration: 0.06, ease: "power1.out" }, ${f(yanlis.isabet + 0.29)});`);

// ─── kapanış ─────────────────────────────────────────────────────────────────────────────────────────────────────────
const ekranlar = ["daily", "learn"].map((e) => [e, renk(`assets/ekranlar/${e}.png`, 4, 4)]);
const son = kapanis({ t: KAPANIS, bit: TOPLAM, cumle: "Zihinden işlem, <em>oyun gibi.</em>", kart: { y: UST, boy: BOY + D + 2 * KENAR }, ekranlar, zemin: ZEMIN, olcek: 0.42 });

// ─── sesler: oyunun kendi dosyaları ──────────────────────────────────────────────────────────────────────────────────
const sesler = [];
V.forEach((s, n) => {
  sesler.push(ses(`l${n}`, "laser", s.ates + 0.01, 0.35, 0.7, 9));
  sesler.push(s.dogru ? ses(`d${n}`, "correct", s.isabet + 0.01, 0.5, 1, 4) : ses(`y${n}`, "wrong", s.isabet + 0.01, 0.47, 0.9, 4));
});
// Tik tak yalnız düşündüren sorularda: tuzakta ve sonda.
for (let k = 0; k < 6; k++) sesler.push(ses(`t1${k}`, "ui", q[1] + 0.6 + k * ((yanlis.ates - q[1] - 0.7) / 6), 0.15, 0.3 + k * 0.05, 3));
for (let k = 0; k < 5; k++) sesler.push(ses(`t3${k}`, "ui", q[3] + 0.3 + k * ((DONUK - q[3] - 0.3) / 5), 0.15, 0.3 + k * 0.06, 3));
sesler.push(ses("gecis", "whoosh", KAPANIS + 0.04, 0.34, 0.7, 5));
sesler.push(ses("basari", "success", KAPANIS + 0.4, 1.5, 0.75, 6));

const elBas = 0.05;
const govde = [
  `  <div id="ust" class="clip" data-start="0" data-duration="${f(KAPANIS + 0.2)}" data-track-index="1">4. SINIF · DÖRT İŞLEM</div>`,
  ...kancalar.map((k) => k.html),
  sure.html,
  `  <div id="el" class="clip" data-start="${f(elBas)}" data-duration="${f(KAPANIS + 0.3 - elBas)}" data-track-index="8"><span id="el-y" data-layout-ignore>👆</span></div>`,
  son.html,
].join("\n");

writeFileSync(
  "index.html",
  belge({
    baslik: "Uzay Macerası: çocuğundan hızlı mısın?",
    toplam: TOPLAM,
    zemin: ZEMIN,
    parilti: GOK,
    kart: { x: X, y: Y, en: EN, boy: BOY, telefon: { durum: D, kenar: KENAR, renk: DURUM_RENK }, video: "kaynak/kart.mp4", mediaStart: BAS, sure: DONUK, donuk: "kaynak/donuk.jpg" },
    govde,
    tw: [...ustTw, ...kancalar.flatMap((k) => k.tw), ...sure.tw, ...el.tw, ...kamera, ...son.tw],
    css: [sure.css, el.css, son.css, `  /* Telefon büyük: üst yazılar biraz yukarıda. */\n  #ust { top: 150px; }\n  .kanca { top: 186px; }`].join("\n"),
    sesler,
  }),
);
console.log(`kart ${EN}×${BOY} @${f(S)} (${X},${Y}); sorular ${q.map(f).join(", ")}; vuruşlar ${V.map((s) => `${s.i}${s.dogru ? "+" : "−"}${f(s.isabet)}`).join(" ")}; donuk ${f(DONUK)}; kapanış ${f(KAPANIS)}; toplam ${f(TOPLAM)}; zemin ${ZEMIN}, gök ${GOK}`);
