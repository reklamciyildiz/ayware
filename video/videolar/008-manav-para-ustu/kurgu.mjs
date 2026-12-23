// Güneşli Manav, "100 TL ile manava": kayıttaki zamanlardan ve ölçülerden `index.html`'i ve telefonun videosunu üretir;
// görünüş ortak sahneden (`../../araclar/sahne.mjs`). `bun kurgu.mjs && npm run check && npm run render` (önce kayıt:
// ../../README.md).
// Akış: bir alışverişin üç kararı. Sepet (portakala iki kez, sayfayı iter, patates, kasa), toplam (önce 45: portakalın
// 2 kilosu unutuldu, telefon sarsılır; sonra 59), para üstü (100 − 59 = 41, para sesi). Sonda "Bunu 2. sınıf yapıyor".
// Zemin şeftali, manavın sıcak rengi (001 lacivert, 005 gökyüzü, 006 krem, 007 orman).
import { readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { belge, cubuk, f, kanca, kapanis, kirp, kur, parmak, renk, ses, tema, telefonYeri } from "../../araclar/sahne.mjs";
import { DURUM, plan } from "./senaryo.mjs";

tema({ yazi: "#3a2412", ust: "#a0643a", vurgu: "#d9480f", soluk: "#e9b994", dolu: "#f08a24", uyari: "#d9480f", bos: "rgb(58 36 18 / 0.13)", rozet: "rgb(58 36 18 / 0.08)", rozetYazi: "#3a2412" });
kur(".", ["ui", "correct", "wrong", "coin", "whoosh", "success"]);
const z = JSON.parse(readFileSync("kaynak/zaman.json", "utf8"));
const adim = (e) => {
  const a = z.adimlar.find((a) => a.etiket === e);
  if (!a) throw new Error(`kayıtta ${e} yok`);
  return a;
};
const T = telefonYeri({ z, durum: DURUM });
const { K, EN, BOY, D, KENAR, X, Y, UST, yer } = T;

// ─── zaman (kayıt saniyesi) ──────────────────────────────────────────────────────────────────────────────────────────
const karar = plan.map((_, i) => adim(`karar${i}`));
const geldi = karar.map((a) => a.t + a.deger.gecti / 1000);
const log = karar.map((a, i) => a.deger.log.map((l) => ({ ...l, t: geldi[i] + l.ms / 1000 })));
if (log.flat().filter((l) => l.yanlis).map((l) => l.dugme).join() !== "45 TL") throw new Error("yanlışlar beklenen gibi değil");
// Kayıt kaymamış olmalı: kasaya gidince sayfa toplamın sorusuna geçer; görüntüde hemen.
{
  const k = log[0].at(-1);
  const ds = [...spawnSync("ffmpeg", ["-v", "info", "-i", "kaynak/oyun.mp4", "-vf", `crop=${2 * Math.round((300 * K) / 2)}:${2 * Math.round((100 * K) / 2)}:${Math.round(40 * K)}:${Math.round(210 * K)},select='gt(scene,0.05)',showinfo`, "-f", "null", "-"], { encoding: "utf8" }).stderr.matchAll(/pts_time:([\d.]+)/g)].map((m) => Number(m[1]));
  const d = ds.find((x) => x > k.t - 0.05);
  if (d === undefined || d - k.t > 0.25) throw new Error(`kayıt kaymış (${d && f(d - k.t)} sn), yeniden kaydet`);
}

const BAS = geldi[0] + 0.1;
const v = (t) => t - BAS;
const q = geldi.map((t) => Math.max(0, v(t)));
const son = log.map((l) => v(l.at(-1).t)); // her kararın doğrusu
const yanlis = v(log[1].find((l) => l.yanlis).t);
const DONUK = son.at(-1) + 1.0;
const KAPANIS = son.at(-1) + 1.9;
const TOPLAM = KAPANIS + 3.4;
if (v(z.sure) < DONUK + 0.1) throw new Error(`kayıt kısa: ${f(v(z.sure))}`);

kirp({ girdi: "kaynak/oyun.mp4", cikti: "kaynak/kart.mp4", x: 0, y: 0, w: z.genislik, h: z.yukseklik, en: EN, boy: BOY, donuk: "kaynak/donuk.jpg", donukT: BAS + DONUK - 0.03 });
const DURUM_RENK = renk("kaynak/oyun.mp4", 200, 3, BAS + 0.5);
const ZEMIN = "#ffe3c8";
const GUNES = "#ffb36b";

// ─── kancalar ────────────────────────────────────────────────────────────────────────────────────────────────────────
const G = 0.12;
const kancalar = [
  kanca("h0", "100 TL ile <em>manava</em> 🛒", 0, q[1] + G, "yok"),
  kanca("h1", "Toplam <em>kaç TL?</em> 🤔", q[1] + G, yanlis + 0.1 + G, "kelime"),
  kanca("h2", "Portakal <em>2 kilo</em>ydu 😬", yanlis + 0.1 + G, q[2] + G, "renk"),
  kanca("h3", "Para üstü <em>kaç?</em> 💰", q[2] + G, son[2] + 0.15 + G, "satir"),
  kanca("h4", "Bunu <em>2. sınıf</em> yapıyor 😎", son[2] + 0.15 + G, KAPANIS + 0.17, "kelime"),
];

// ─── süre: üç karar ──────────────────────────────────────────────────────────────────────────────────────────────────
const sure = cubuk({ x: X + 6, y: 300, en: EN - 12, parcalar: q.map((t, i) => [t, son[i]]), bit: KAPANIS + 0.2 });
sure.tw.push(`  tl.to(".parca", { opacity: 0, duration: 0.16, ease: "power2.in" }, ${f(KAPANIS)});`);
// Özet: oyun doğru cevaptan sonra hemen sıradaki karara geçiyor, sonucu yazmıyor; hesabı kancanın altında yazarız.
const ozetler = [
  ["o0", "11 + 20 + <b>2 × 14</b> = 59 TL", son[1] + 0.05, son[2] + 0.05],
  ["o1", "100 − 59 = <b>41 TL</b>", son[2] + 0.1, KAPANIS + 0.2],
];
const ozetHtml = ozetler.map(([id, yazi, a, b]) => `  <div id="${id}" class="clip ozet" data-start="${f(a)}" data-duration="${f(b - a)}" data-track-index="4">${yazi}</div>`);
const ozetTw = ozetler.flatMap(([id, , a, b], n) => [
  `  tl.fromTo("#${id}", { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.25, ease: "power2.out" }, ${f(a)});`,
  `  tl.to("#${id}", { opacity: 0, duration: ${n ? 0.16 : 0.05}, ease: "power2.in" }, ${f(n ? KAPANIS : b - 0.05)});`,
]);
const ustTw = [`  tl.to("#ust", { opacity: 0, filter: "blur(8px)", duration: 0.16, ease: "power2.in" }, ${f(KAPANIS)});`];

// ─── parmak ──────────────────────────────────────────────────────────────────────────────────────────────────────────
const el = parmak();
const uc = (b) => yer(b.x + b.w * 0.5, b.y + b.h * 0.6);
const DINLENME = [X + EN + 70, Y + 560];
/** Tereddüt: dokunmadan önce üstüne gidilen şık, [karar, düğme, varış (kararın saniyesi)]. */
const TEREDDUT = [[1, "57 TL", 0.7], [2, "42 TL", 0.75]];
plan.forEach((_, i) => {
  const t0 = v(geldi[i]);
  const ilk = new Map(karar[i].deger.ilk);
  const td = TEREDDUT.find(([k]) => k === i);
  if (td) el.git(uc(ilk.get(td[1])), t0 + td[2] - 0.36, 0.36, "power2.out");
  let once = td ? t0 + td[2] + 0.4 : i === 0 ? 0.5 : t0 + 0.2;
  log[i].forEach((x) => {
    const t = v(x.t);
    if (x.kaydir) {
      // Parmak ekranın altına iner, sayfayla birlikte yukarı iter.
      const a = yer(300, 640), b = yer(300, 640 - x.kaydir);
      el.git(a, t - 0.32, 0.28, "power2.inOut");
      el.tut(a, t);
      el.git(b, t, 0.38, "power3.out");
      el.birak(b, t + 0.4);
      once = t + 0.55;
      return;
    }
    const p = uc(x.kutu);
    if (i === 0 && x === log[0][0]) el.gir(p, t - 0.5, 0.46);
    else {
      const sure = Math.min(0.36, Math.max(0.16, t - once - 0.06));
      el.git(p, t - sure - 0.04, sure, "power2.inOut");
    }
    el.bas(t);
    once = t;
  });
  if (i < plan.length - 1) el.git(DINLENME, son[i] + 0.16, 0.4, "power2.inOut");
  else el.git(DINLENME, son[i] + 0.3, 0.45, "power2.inOut");
});
el.cik(KAPANIS - 0.1, 0.3);

// ─── telefon: yanlışta sarsılır ──────────────────────────────────────────────────────────────────────────────────────
const kamera = [];
[-14, 14, -10, 8, -4].forEach((x, n) => kamera.push(`  tl.to("#kart", { x: ${x}, duration: ${n ? 0.06 : 0.05}, ease: "power1.inOut" }, ${f(yanlis + 0.04 + (n ? 0.05 + (n - 1) * 0.06 : 0))});`));
kamera.push(`  tl.to("#kart", { x: 0, duration: 0.06, ease: "power1.out" }, ${f(yanlis + 0.33)});`);

// ─── kapanış ─────────────────────────────────────────────────────────────────────────────────────────────────────────
const ekranlar = ["daily", "learn"].map((e) => [e, renk(`assets/ekranlar/${e}.png`, 4, 4)]);
const kapan = kapanis({ t: KAPANIS, bit: TOPLAM, cumle: "Hesap kitap, <em>oyun gibi.</em>", kart: { y: UST, boy: T.DIS }, ekranlar, zemin: ZEMIN, olcek: 0.42 });

// ─── sesler ──────────────────────────────────────────────────────────────────────────────────────────────────────────
const sesler = [];
log.forEach((l, i) =>
  l.forEach((x, n) => {
    if (x.kaydir) return;
    const t = v(x.t);
    sesler.push(ses(`u${i}${n}`, "ui", t, 0.13, 0.4, 12 + (n % 2)));
    if (n === l.length - 1) sesler.push(ses(`d${i}`, "correct", t + 0.04, 0.5, 1, 4));
    if (x.yanlis) sesler.push(ses(`y${i}${n}`, "wrong", t + 0.04, 0.47, 0.9, 4));
  }),
);
sesler.push(ses("para", "coin", son[2] + 0.12, 0.6, 0.8, 14));
sesler.push(ses("gecis", "whoosh", KAPANIS + 0.04, 0.34, 0.7, 5));
sesler.push(ses("basari", "success", KAPANIS + 0.4, 1.5, 0.75, 6));

const govde = [
  `  <div id="ust" class="clip" data-start="0" data-duration="${f(KAPANIS + 0.2)}" data-track-index="1">2. SINIF · PARALARIMIZ</div>`,
  ...kancalar.map((k) => k.html),
  ...ozetHtml,
  sure.html,
  `  <div id="el" class="clip" data-start="0.05" data-duration="${f(KAPANIS + 0.25)}" data-track-index="8"><span id="el-y" data-layout-ignore>👆</span></div>`,
  kapan.html,
].join("\n");

writeFileSync(
  "index.html",
  belge({
    baslik: "Güneşli Manav: 100 TL ile manava",
    toplam: TOPLAM,
    zemin: ZEMIN,
    parilti: GUNES,
    kart: { x: X, y: Y, en: EN, boy: BOY, telefon: { durum: D, kenar: KENAR, renk: DURUM_RENK }, video: "kaynak/kart.mp4", mediaStart: BAS, sure: DONUK, donuk: "kaynak/donuk.jpg" },
    govde,
    tw: [...ustTw, ...kancalar.flatMap((k) => k.tw), ...ozetTw, ...sure.tw, ...el.tw, ...kamera, ...kapan.tw],
    css: [sure.css, el.css, kapan.css, `  #ust { top: 138px; }\n  .kanca { top: 168px; }\n  .ozet { position: absolute; left: 0; right: 0; top: 250px; text-align: center; font-size: 36px; font-weight: 800; color: #7a4b26; }\n  .ozet b { color: #d9480f; font-weight: 900; }\n  #kart { box-shadow: 0 40px 90px rgb(58 36 18 / 0.3), 0 0 0 2px rgb(58 36 18 / 0.08); }\n  #el-y { filter: drop-shadow(0 16px 24px rgb(58 36 18 / 0.3)); }`].join("\n"),
    sesler,
  }),
);
console.log(`telefon ${EN}×${BOY} (${X},${Y}); kararlar ${q.map(f).join(", ")}; doğrular ${son.map(f).join(", ")}, yanlış ${f(yanlis)}; kapanış ${f(KAPANIS)}; toplam ${f(TOPLAM)}`);
