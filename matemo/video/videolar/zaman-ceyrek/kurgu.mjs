// Zaman Kulesi reklamı: kayıttaki zamanlardan ve ölçülerden `index.html`'i ve kartın videosunu üretir; görünüş ortak
// sahneden (`../../araclar/sahne.mjs`). `bun kurgu.mjs && npm run check && npm run render` (önce kayıt: ../../README.md).
// Akış: dört saat; her birinde parça 3 saniyede boşalır, parmak tuzak şıklarda gezinir, doğruya ve "Kontrol et"e basar.
// Oyun doğru şıkkı yakar ve açıklamasını yazar; kamera açıklamaya iner, yeni saat gelirken yukarı döner. "Kaçını
// bildin?"; kart kapanışa taşınır. Elle girilen ölçü yok: kırpma, parmak ve renkler kayıttan okunur.
import { readFileSync, writeFileSync } from "node:fs";
import { belge, cubuk, f, kanca, kapanis, kirp, kur, parmak, renk, ses } from "../../araclar/sahne.mjs";
import { duraklar, KONTROL, SEC, sorular } from "./senaryo.mjs";

kur(".", ["ui", "correct", "whoosh", "success"]);
const z = JSON.parse(readFileSync("kaynak/zaman.json", "utf8"));
const adim = (e) => z.adimlar.find((a) => a.etiket === e);

// ─── zaman (kayıt saniyesi) ──────────────────────────────────────────────────────────────────────────────────────────
const geldi = sorular.map((_, i) => adim(`soru${i}`).t + adim(`soru${i}`).deger.gecti / 1000);
const kontrolT = sorular.map((_, i) => adim(`kontrol${i}`).t);
const secT = kontrolT.map((t) => t - (KONTROL - SEC) / 1000);
// Video kaydın bu saniyesinden başlar: ilk saat ekranda, ilk kare kanca.
const BAS = geldi[0] + 0.03;
const v = (t) => t - BAS;
const q = geldi.map((t) => Math.max(0, v(t))), sec = secT.map(v), kon = kontrolT.map(v);
const DONUK = kon.at(-1) + 1.15; // son açıklama ekranda; oyun 1,6 sn sonra yeni saate geçer, kart burada donar
const KAPANIS = kon.at(-1) + 2.4;
const TOPLAM = KAPANIS + 3.4;
if (v(z.sure) < DONUK + 0.1) throw new Error(`kayıt kısa: ${f(v(z.sure))}`);

// ─── kart: saatten açıklamanın altına; pencere saatle şıkları ve düğmeyi gösterir, kamera açıklamaya iner ──────────────
const K = z.genislik / 390; // CSS piksel → kayıt pikseli
const { saat, kontrol } = adim("soru0").deger;
const panelAlt = Math.max(...sorular.map((_, i) => { const p = adim(`kontrol${i}`).deger.panel; return p.y + p.h; }));
const C = { x0: 6, x1: 384, y0: saat.y - 6, y1: panelAlt + 10 };
const PENCERE = kontrol.y + kontrol.h + 8 - C.y0; // CSS: saatin üstünden "Kontrol et"in altına
const Y = 384, BOY = 1330 - Y; // güvenli bandın sonuna kadar
const S = BOY / PENCERE;
const EN = Math.round(S * (C.x1 - C.x0) / 2) * 2, ICERIK = Math.round(S * (C.y1 - C.y0) / 2) * 2;
const X = (1080 - EN) / 2;
const INIS = ICERIK - BOY; // kameranın açıklamaya inişi, video pikseli
kirp({ girdi: "kaynak/oyun.mp4", cikti: "kaynak/kart.mp4", x: C.x0 * K, y: C.y0 * K, w: (C.x1 - C.x0) * K, h: (C.y1 - C.y0) * K, en: EN, boy: ICERIK, donuk: "kaynak/donuk.jpg", donukT: BAS + DONUK - 0.05 });
/** Kayıttaki CSS noktası → videodaki nokta (kamera yukarıdayken). */
const yer = (cx, cy) => [X + (cx - C.x0) * S, Y + (cy - C.y0) * S];

// Renkler kayıttan: oyun sayfasının alt zemini, saat kulesinin mavisi.
const ZEMIN = renk("kaynak/oyun.mp4", 3, z.yukseklik - 6, BAS + 0.3);
const MAVI = renk("kaynak/oyun.mp4", 3, 8, BAS + 0.3);

// ─── kancalar ────────────────────────────────────────────────────────────────────────────────────────────────────────
const KANCA = [
  ["Saat kaç? <em>3 saniyen var</em> ⏱", "yok"],
  ["Çeyrek var mı, <em>geçiyor mu?</em> 😬", "kelime"],
  ["Akrep <em>nerede?</em> 👀", "satir"],
  ["On ikiye mi, <em>bire mi?</em>", "renk"],
];
const SON_SORU = kon[3] + 0.6;
const kancalar = KANCA.map(([yazi, giris], i) => kanca(`h${i}`, yazi, i === 0 ? 0 : q[i] + 0.08, i === 3 ? SON_SORU : q[i + 1] - 0.05 + 0.17, giris));
kancalar.push(kanca("h4", "Kaçını <em>bildin?</em> 👇", SON_SORU, KAPANIS + 0.17, "kelime"));

// ─── süre: parça "Kontrol et"te biter ve yeniden dolar ───────────────────────────────────────────────────────────────
const sure = cubuk({ x: X + 6, y: 352, en: EN - 12, parcalar: q.map((t, i) => [t, kon[i]]), bit: KAPANIS + 0.2 });
const ustTw = [`  tl.to("#ust", { opacity: 0, filter: "blur(8px)", duration: 0.16, ease: "power2.in" }, ${f(KAPANIS)});`];
sure.tw.push(`  tl.to(".parca", { opacity: 0, duration: 0.16, ease: "power2.in" }, ${f(KAPANIS)});`);

// ─── parmak: iki tuzak şıkta gezinir, doğruya ve "Kontrol et"e basar ─────────────────────────────────────────────────
const el = parmak();
const DINLENME = [990, 1318]; // basışlar arası: kartın sağ altında, açıklamanın önüne geçmez
const sikUcu = (r) => yer(r.x + r.w * 0.66, r.y + r.h * 0.56);
sorular.forEach((soru, i) => {
  const { siklar, kontrol: kd } = adim(`soru${i}`).deger;
  const [a, b, dogru] = duraklar[i].map((k) => sikUcu(siklar[k]));
  const dugme = yer(kd.x + kd.w * 0.62, kd.y + kd.h * 0.56);
  // İlk soruda parmak videonun ilk karesinden sonra girer: ilk kare kancadır.
  if (i === 0) el.gir(a, q[0] + 0.3, 0.5);
  else el.git(a, q[i] + 0.15, 0.42, "power3.out");
  el.git(b, q[i] + 1.0, 0.38);
  el.git(dogru, Math.min(q[i] + 1.65, sec[i] - 0.45), 0.38);
  el.bas(sec[i]);
  el.git(dugme, sec[i] + 0.16, Math.min(0.36, kon[i] - sec[i] - 0.24), "power3.inOut");
  el.bas(kon[i]);
  if (i < sorular.length - 1) el.git(DINLENME, kon[i] + 0.16, 0.42, "power2.inOut");
  else el.cik(kon[i] + 0.25);
});

// ─── kamera: açıklama çıkınca aşağı iner, yeni saat gelirken yukarı döner ─────────────────────────────────────────────
const kamera = [];
sorular.forEach((_, i) => {
  kamera.push(`  tl.to("#kamera", { y: ${-INIS}, duration: 0.55, ease: "power3.inOut" }, ${f(kon[i] + 0.12)});`);
  if (i < sorular.length - 1) kamera.push(`  tl.to("#kamera", { y: 0, duration: 0.45, ease: "power2.inOut" }, ${f(q[i + 1] - 0.32)});`);
});

// ─── kapanış ─────────────────────────────────────────────────────────────────────────────────────────────────────────
const ekranlar = ["daily", "learn"].map((e) => [e, renk(`assets/ekranlar/${e}.png`, 4, 4)]);
const son = kapanis({ t: KAPANIS, bit: TOPLAM, cumle: "Saati <em>oynayarak</em> öğrensin.", kart: { y: Y, boy: BOY }, ekranlar, zemin: ZEMIN });

// ─── sesler: oyunun kendi dosyaları ──────────────────────────────────────────────────────────────────────────────────
const sesler = [];
sorular.forEach((_, i) => {
  for (let k = 0; k < 2; k++) sesler.push(ses(`t${i}${k}`, "ui", q[i] + 0.35 + k * ((sec[i] - q[i] - 0.35) / 2), 0.15, 0.35, 3));
  sesler.push(ses(`s${i}`, "ui", sec[i] + 0.01, 0.15, 0.6, 9));
  sesler.push(ses(`d${i}`, "correct", kon[i] + 0.03, 0.5, 1, 4));
});
sesler.push(ses("gecis", "whoosh", KAPANIS + 0.04, 0.34, 0.7, 5));
sesler.push(ses("basari", "success", KAPANIS + 0.4, 1.5, 0.75, 6));

const govde = [
  `  <div id="ust" class="clip" data-start="0" data-duration="${f(KAPANIS + 0.2)}" data-track-index="1">2. SINIF · SAAT OKUMA</div>`,
  ...kancalar.map((k) => k.html),
  sure.html,
  `  <div id="el" class="clip" data-start="${f(q[0])}" data-duration="${f(kon[3] + 0.6 - q[0])}" data-track-index="8"><span id="el-y" data-layout-ignore>👆</span></div>`,
  son.html,
].join("\n");

writeFileSync(
  "index.html",
  belge({
    baslik: "Zaman Kulesi: çeyrek geçe, çeyrek kala, 3'er saniye",
    toplam: TOPLAM,
    zemin: ZEMIN,
    parilti: MAVI,
    kart: { x: X, y: Y, en: EN, boy: BOY, icerik: ICERIK, video: "kaynak/kart.mp4", mediaStart: BAS, sure: DONUK, donuk: "kaynak/donuk.jpg" },
    govde,
    tw: [...ustTw, ...kancalar.flatMap((k) => k.tw), ...sure.tw, ...el.tw, ...kamera, ...son.tw],
    css: [sure.css, el.css, son.css].join("\n"),
    sesler,
  }),
);
console.log(`kart ${EN}×${BOY} (içerik ${ICERIK}, iniş ${INIS}) @${f(S)} (${X},${Y}); sorular ${q.map(f).join(", ")}; kontrol ${kon.map(f).join(", ")}; kapanış ${f(KAPANIS)}; toplam ${f(TOPLAM)}; zemin ${ZEMIN}, mavi ${MAVI}`);
