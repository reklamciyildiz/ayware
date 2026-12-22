// Balon Patlatma reklamı: kayıttaki zamanlardan ve ölçülerden `index.html`'i ve kartın videosunu üretir; görünüş ortak
// sahneden (`../../araclar/sahne.mjs`). `bun kurgu.mjs && npm run check && npm run render` (önce kayıt: ../../README.md).
// Akış: dört soru; her birinde parça 3 saniyede boşalır, parmak yükselen yanlış balonları izler, doğruya basar; balon
// patlar, kamera patlamaya yaklaşır, şeritte sonuç ve sayılarla çözümü. "Kaçını patlattın?"; kart kapanışa taşınır.
import { readFileSync, writeFileSync } from "node:fs";
import { belge, cubuk, f, kanca, kapanis, kirp, kur, parmak, renk, ses } from "../../araclar/sahne.mjs";
import { duraklar, sorular } from "./senaryo.mjs";

kur(".", ["ui", "correct", "whoosh", "success"]);
const z = JSON.parse(readFileSync("kaynak/zaman.json", "utf8"));
const adim = (e) => z.adimlar.find((a) => a.etiket === e);

// ─── zaman (kayıt saniyesi) ──────────────────────────────────────────────────────────────────────────────────────────
const geldi = sorular.map((_, i) => adim(`soru${i}`).t + adim(`soru${i}`).deger.gecti / 1000);
const dokunus = sorular.map((_, i) => geldi[i] + adim(`soru${i}`).deger.bastı / 1000);
// Video kaydın bu saniyesinden başlar: oyunun "Hazır mısın?" perdesi kalkmış olsun, ilk kare kanca ve balonlar.
const BAS = geldi[0] + 0.35;
const v = (t) => t - BAS;
const q = geldi.map((t) => Math.max(0, v(t))), tap = dokunus.map(v);
const DONUK = tap.at(-1) + 1.0; // son çözüm ekranda; oyun 1,2 sn sonra yeni soruya geçer, kart burada donar
const KAPANIS = tap.at(-1) + 2.3;
const TOPLAM = KAPANIS + 3.4;
if (v(z.sure) < DONUK + 0.1) throw new Error(`kayıt kısa: ${f(v(z.sure))}`);

// ─── kart: soru şeridi ve gökyüzü, 2 kat ─────────────────────────────────────────────────────────────────────────────
const K = z.genislik / 390; // CSS piksel → kayıt pikseli
const { soru, gok } = adim("soru0").deger;
const C = { x0: 6, x1: 384, y0: soru.y - 6, y1: gok.y + gok.h + 6 };
const S = 2;
const EN = Math.round(S * (C.x1 - C.x0) / 2) * 2, BOY = Math.round(S * (C.y1 - C.y0) / 2) * 2;
const X = (1080 - EN) / 2, Y = 384;
if (Y + BOY > 1330) throw new Error(`kart güvenli bandın dışına taşıyor: ${Y + BOY}`);
kirp({ girdi: "kaynak/oyun.mp4", cikti: "kaynak/kart.mp4", x: C.x0 * K, y: C.y0 * K, w: (C.x1 - C.x0) * K, h: (C.y1 - C.y0) * K, en: EN, boy: BOY, donuk: "kaynak/donuk.jpg", donukT: BAS + DONUK - 0.05 });
/** Kayıttaki CSS noktası → kartın içindeki nokta, → videodaki nokta. */
const icte = (cx, cy) => [(cx - C.x0) * S, (cy - C.y0) * S];
const yer = (cx, cy) => { const [x, y] = icte(cx, cy); return [X + x, Y + y]; };

// Renkler kayıttan: oyun sayfasının zemini, gökkuşağı diyarının gökyüzü.
const ZEMIN = renk("kaynak/oyun.mp4", 3, z.yukseklik - 6, BAS + 0.5);
const GOK = renk("kaynak/oyun.mp4", (gok.x + 40) * K, (gok.y + 30) * K, BAS + 0.5);

// ─── kancalar ────────────────────────────────────────────────────────────────────────────────────────────────────────
const KANCA = [
  ["Balonlar kaçmadan <em>çözebilir misin?</em>", "yok"],
  ["Onluk bozmaca <em>geliyor</em> 😬", "kelime"],
  ["Tabloda yok: <em>4 × 17</em> 🤯", "satir"],
  ["Son balon. <em>Hızlı!</em> ⏱", "renk"],
];
const kancalar = KANCA.map(([yazi, giris], i) => kanca(`h${i}`, yazi, i === 0 ? 0 : q[i] + 0.08, i === 3 ? tap[3] + 0.55 : q[i + 1] - 0.05 + 0.17, giris));
kancalar.push(kanca("h4", "Kaçını <em>patlattın?</em> 👇", tap[3] + 0.55, KAPANIS + 0.17, "kelime"));

// ─── süre ────────────────────────────────────────────────────────────────────────────────────────────────────────────
const sure = cubuk({ x: X + 6, y: 352, en: EN - 12, parcalar: q.map((t, i) => [t, tap[i]]), bit: KAPANIS + 0.2 });
const ustTw = [`  tl.to("#ust", { opacity: 0, filter: "blur(8px)", duration: 0.16, ease: "power2.in" }, ${f(KAPANIS)});`];
sure.tw.push(`  tl.to(".parca", { opacity: 0, duration: 0.16, ease: "power2.in" }, ${f(KAPANIS)});`);

// ─── parmak: yükselen balonları izler ────────────────────────────────────────────────────────────────────────────────
const el = parmak();
const DINLENME = [990, 1318]; // dokunuşlar arası: kartın sağ alt köşesinde, ucu görünür
const balonUcu = (r) => [r.x + r.w * 0.5, r.y + 46];
sorular.forEach((_, i) => {
  const { iz } = adim(`soru${i}`).deger;
  const t0 = v(geldi[i]); // sorunun gerçek gelişi (ilkinde videonun başından biraz önce)
  /** k numaralı balonun ucu, sorunun `s` saniyesinde (ölçümler arası doğrusal). */
  const balon = (k, s) => {
    const ms = s * 1000;
    let j = iz.findIndex(([t]) => t >= ms);
    if (j <= 0) j = j === 0 ? 1 : iz.length - 1;
    const [ta, ra] = iz[j - 1], [tb, rb] = iz[j];
    const u = Math.min(1, Math.max(0, (ms - ta) / Math.max(1, tb - ta)));
    const [xa, ya] = yer(...balonUcu(ra[k])), [xb, yb] = yer(...balonUcu(rb[k]));
    return [xa + (xb - xa) * u, ya + (yb - ya) * u];
  };
  const son = tap[i] - t0;
  // Duraklar: [varış, ayrılış] sorunun saniyesi; geçişler 0,36–0,42 sn.
  // İlk soruda parmak videonun ilk karesinden sonra girer: ilk kare kancadır.
  const plan = i === 0 ? [[0.95, 1.5], [1.86, 2.3], [2.66, son]] : [[0.55, 1.2], [1.58, 2.1], [2.46, son]];
  duraklar[i].forEach((k, d) => {
    const [varis, ayrilis] = plan[d];
    if (d === 0) {
      if (i === 0) el.gir(balon(k, varis), t0 + varis - 0.5, 0.5);
      else el.git(balon(k, varis), t0 + varis - 0.42, 0.42, "power3.out");
    } else el.git(balon(k, varis), t0 + varis - 0.36, 0.36);
    const yol = [];
    for (let s = varis; s < ayrilis - 1e-6; s += 0.12) yol.push([t0 + s, balon(k, s)]);
    yol.push([t0 + ayrilis, balon(k, ayrilis)]);
    el.izle(yol);
  });
  el.bas(tap[i]);
  if (i < sorular.length - 1) el.git(DINLENME, tap[i] + 0.18, 0.42, "power2.inOut");
  else el.cik(tap[i] + 0.25);
});

// ─── kamera: cevap anında şeride yaklaşır (sonuç ve çözüm büyür, balon kadrajda kalır), sonra geri çekilir ───────────
// Odak şeridin üst kenarının ortası: şerit kadrajdan çıkmaz; yanlarından yalnızca kenar boşluğu kesilir.
const kamera = [`  tl.set("#kamera", { transformOrigin: "${f(EN / 2)}px ${f(icte(0, soru.y)[1])}px" }, 0);`];
sorular.forEach((_, i) => {
  kamera.push(`  tl.to("#kamera", { scale: 1.08, duration: 0.34, ease: "power3.out" }, ${f(tap[i] + 0.04)});`);
  kamera.push(`  tl.to("#kamera", { scale: 1, duration: 0.42, ease: "power2.inOut" }, ${f(Math.min(tap[i] + 0.95, (q[i + 1] ?? KAPANIS) - 0.45))});`);
});

// ─── kapanış ─────────────────────────────────────────────────────────────────────────────────────────────────────────
const ekranlar = ["daily", "learn"].map((e) => [e, renk(`assets/ekranlar/${e}.png`, 4, 4)]);
const son = kapanis({ t: KAPANIS, bit: TOPLAM, cumle: "Zihinden işlem, <em>oyun gibi.</em>", kart: { y: Y, boy: BOY }, ekranlar, zemin: ZEMIN });

// ─── sesler: oyunun kendi dosyaları ──────────────────────────────────────────────────────────────────────────────────
const sesler = [];
sorular.forEach((_, i) => {
  for (let k = 0; k < 3; k++) sesler.push(ses(`t${i}${k}`, "ui", q[i] + 0.3 + k * ((tap[i] - q[i] - 0.3) / 3), 0.15, k === 2 ? 0.55 : 0.4, 3));
  sesler.push(ses(`d${i}`, "correct", tap[i] + 0.03, 0.5, 1, 4));
});
sesler.push(ses("gecis", "whoosh", KAPANIS + 0.04, 0.34, 0.7, 5));
sesler.push(ses("basari", "success", KAPANIS + 0.4, 1.5, 0.75, 6));

const govde = [
  `  <div id="ust" class="clip" data-start="0" data-duration="${f(KAPANIS + 0.2)}" data-track-index="1">3. SINIF · DÖRT İŞLEM</div>`,
  ...kancalar.map((k) => k.html),
  sure.html,
  `  <div id="el" class="clip" data-start="${f(q[0])}" data-duration="${f(tap[3] + 0.6 - q[0])}" data-track-index="8"><span id="el-y" data-layout-ignore>👆</span></div>`,
  son.html,
].join("\n");

writeFileSync(
  "index.html",
  belge({
    baslik: "Balon Patlatma: dört işlem, 3'er saniye",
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
console.log(`kart ${EN}×${BOY} @${S} (${X},${Y}); sorular ${q.map(f).join(", ")}; dokunuş ${tap.map(f).join(", ")}; kapanış ${f(KAPANIS)}; toplam ${f(TOPLAM)}; zemin ${ZEMIN}, gök ${GOK}`);
