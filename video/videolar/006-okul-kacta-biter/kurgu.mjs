// Zaman Kulesi, "okul kaçta biter?": kayıttaki zamanlardan ve ölçülerden `index.html`'i ve telefonun videosunu üretir;
// görünüş ortak sahneden (`../../araclar/sahne.mjs`). `bun kurgu.mjs && npm run check && npm run render` (önce kayıt:
// ../../README.md).
// Akış (README → Zorluk): tek bir tanıdık soru, yanılıp düzelterek: parmak soruyu okur, yelkovanı 13:55'e çevirir
// (teneffüs unutuldu), "Kontrol et": yanlış, telefon sarsılır; yelkovanı 20 dakika daha çevirir, akrep 2'ye kayar,
// doğru. İkinci görev gelir, kare izleyene bırakılır. Süre çubuğu yok: bu oyunda acele yok, düşünme var.
// Zemin krem, kule saatinin kâğıdı gibi (001 koyu uzay, 005 açık gökyüzü). Parmak kayıttaki gerçek dokunuşlarla.
import { readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { belge, f, kanca, kapanis, kirp, kur, parmak, renk, ses, tema, telefonYeri } from "../../araclar/sahne.mjs";
import { DURUM } from "./senaryo.mjs";

tema({ yazi: "#2b2140", ust: "#9a7b4f", vurgu: "#d9622b", soluk: "#d3c4ab", rozet: "rgb(43 33 64 / 0.08)", rozetYazi: "#2b2140" });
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
const hazir = adim("hazir"), s0 = adim("surukle0"), k0 = adim("kontrol0"), s1 = adim("surukle1"), k1 = adim("kontrol1"), ky = adim("kaydir0");
if (k0.deger.dogru || !k1.deger.dogru) throw new Error("kontroller beklenen gibi değil");
// İkinci görevin gelişi görüntüden: sorunun yazısı değişir (oyun 1,6 sn sonra geçer). Kayıt kaymamış mı diye de bakar.
const degisim = (x, y, w, h, esik = 0.02) =>
  [...spawnSync("ffmpeg", ["-v", "info", "-i", "kaynak/oyun.mp4", "-vf", `crop=${2 * Math.round((w * K) / 2)}:${2 * Math.round((h * K) / 2)}:${Math.round(x * K)}:${Math.round(y * K)},select='gt(scene,${esik})',showinfo`, "-f", "null", "-"], { encoding: "utf8" }).stderr.matchAll(/pts_time:([\d.]+)/g)].map((m) => Number(m[1]));
const { soru } = hazir.deger;
const ikinci = degisim(soru.x, soru.y, soru.w, 40).find((t) => t > k1.t + 1);
if (!ikinci || ikinci - k1.t > 2.3) throw new Error(`ikinci görev görüntüde yok ya da geç (${ikinci})`);
{
  // Doğru kontrolde "Kontrol et" düğmesi kaybolur: görüntüde hemen olmalı.
  const k = k1.deger.kontrol, d = degisim(k.x, k.y, k.w, k.h, 0.05).find((t) => t > k1.t - 0.05);
  if (d === undefined || d - k1.t > 0.25) throw new Error(`kayıt kaymış (${d && f(d - k1.t)} sn), yeniden kaydet`);
}

const BAS = hazir.t + 0.45; // soru ekranda, kayma (anim-fade) bitmiş
const v = (t) => t - BAS;
const drag = (a) => ({ bas: v(a.t), iz: a.deger.iz.map(([ms, x, y]) => [v(a.t) + ms / 1000, x, y]) });
const D0 = drag(s0), D1 = drag(s1);
const YANLIS = v(k0.t), DOGRU = v(k1.t), IKINCI = v(ikinci);
const DONUK = IKINCI + 2.5;
const KAPANIS = DONUK + 2.2;
const TOPLAM = KAPANIS + 3.4;
if (v(z.sure) < DONUK + 0.1) throw new Error(`kayıt kısa: ${f(v(z.sure))}`);

kirp({ girdi: "kaynak/oyun.mp4", cikti: "kaynak/kart.mp4", x: 0, y: 0, w: z.genislik, h: z.yukseklik, en: EN, boy: BOY, donuk: "kaynak/donuk.jpg", donukT: BAS + DONUK - 0.03 });
const DURUM_RENK = renk("kaynak/oyun.mp4", 200, 3, BAS + 0.5);
const ZEMIN = "#fbf3e4";
const ALTIN = "#ffcf6b";

// ─── kancalar ────────────────────────────────────────────────────────────────────────────────────────────────────────
const G = 0.12;
const kancalar = [
  kanca("h0", "Okul <em>kaçta</em> biter? 🏫", 0, YANLIS + 0.1 + G, "yok"),
  kanca("h1", "<em>Teneffüs</em> unutuldu 😬", YANLIS + 0.1 + G, DOGRU + 0.1 + G, "kelime"),
  kanca("h2", "Zil <em>14:15</em>'te çalar 🔔", DOGRU + 0.1 + G, IKINCI + G, "kelime"),
  kanca("h3", "Bu sefer <em>sen</em> söyle 👇", IKINCI + G, KAPANIS + 0.17, "satir"),
];
// Özet: telefonun yazısı küçük; sorunun sayıları kancanın altında da durur.
const ozetler = [
  ["o0", "12:30 · 45 dk ders · 20 dk teneffüs · 40 dk ders", 0, IKINCI],
  ["o1", "14:40 · 35 dk ders · 10 dk teneffüs · 30 dk ders", IKINCI + 0.3, KAPANIS + 0.2],
];
const ozetHtml = ozetler.map(([id, yazi, a, b]) => `  <div id="${id}" class="clip ozet" data-start="${f(a)}" data-duration="${f(b - a)}" data-track-index="4">${yazi.replace(/(\d+ dk teneffüs)/, "<b>$1</b>")}</div>`);
const ozetTw = [
  // Yanlışta unutulan teneffüs özette büyür.
  `  tl.fromTo("#o0 b", { scale: 1 }, { scale: 1.18, duration: 0.18, ease: "power2.out", yoyo: true, repeat: 1 }, ${f(YANLIS + 0.15)});`,
  `  tl.to("#o0", { opacity: 0, duration: 0.16, ease: "power2.in" }, ${f(IKINCI - 0.17)});`,
  `  tl.fromTo("#o1", { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.3, ease: "power2.out" }, ${f(IKINCI + 0.3)});`,
  `  tl.to("#o1", { opacity: 0, duration: 0.16, ease: "power2.in" }, ${f(KAPANIS)});`,
];
const ustTw = [`  tl.to("#ust", { opacity: 0, filter: "blur(8px)", duration: 0.16, ease: "power2.in" }, ${f(KAPANIS)});`];

// ─── parmak: okur, yelkovanı çevirir, kaydırır, kontrol eder ────────────────────────────────────────────────────────
const el = parmak();
const { baslangic } = hazir.deger;
const saat0 = yer(baslangic.x + baslangic.w * 0.66, baslangic.y + baslangic.h + 2); // "12:30"'nın altı: soruyu kapatmaz
el.gir(saat0, 0.2, 0.5);
// Düşünür: başlangıç saatinin altında küçük kıpırtılar (45, 20, 40'ı sayar gibi).
[[-14, 6], [10, 2], [-4, 8]].forEach(([dx, dy], n) => el.git([saat0[0] + dx, saat0[1] + dy], 0.85 + n * 0.45, 0.38, "sine.inOut"));
/** Kayıttaki sürükleme: yelkovanın ucuna gider, basar, olayları izler, bırakır. */
const surukle = (Dr, varis) => {
  const [t0, x0, y0] = Dr.iz[0];
  el.git(yer(x0, y0), t0 - varis, varis - 0.1, "power2.inOut");
  el.tut(yer(x0, y0), t0);
  const yol = [];
  for (const [t, x, y] of Dr.iz) if (!yol.length || t - yol.at(-1)[0] >= 0.03) yol.push([t, yer(x, y)]);
  el.izle(yol);
  el.birak(yol.at(-1)[1], yol.at(-1)[0] + 0.02);
};
surukle(D0, 0.6);
// Kaydırma: parmak ekranın altından yukarı iter (sayfayla birlikte KAYDIR kadar).
const kb = v(ky.t), kx = 300, KAYDIR = ky.deger.dy;
el.git(yer(kx, 720), kb - 0.3, 0.27, "power2.inOut");
el.tut(yer(kx, 720), kb);
el.git(yer(kx, 720 - KAYDIR), kb, 0.42, "power3.out");
el.birak(yer(kx, 720 - KAYDIR), kb + 0.44);
const kontrol = k0.deger.kontrol;
const kn = yer(kontrol.x + kontrol.w * 0.5, kontrol.y + kontrol.h * 0.62);
el.git(kn, YANLIS - 0.34, 0.3, "power2.inOut");
el.bas(YANLIS);
// Uyarıyı kapatmasın: parmak hemen saate döner, yavaşça yelkovanın ucuna.
surukle(D1, D1.iz[0][0] - YANLIS - 0.2);
el.git(kn, DOGRU - 0.45, 0.38, "power2.inOut");
el.bas(DOGRU);
// İkinci görev: parmak kenara çekilir, soru gelince altına gelip düşünür.
el.git(yer(350, 470), DOGRU + 0.18, 0.45, "power2.inOut"); // açıklamanın üstünden çekilir
el.git(saat0, IKINCI + 0.4, 0.5, "power2.inOut");
[[-12, 6], [8, 2]].forEach(([dx, dy], n) => el.git([saat0[0] + dx, saat0[1] + dy], IKINCI + 1.1 + n * 0.6, 0.45, "sine.inOut"));
el.cik(KAPANIS - 0.1, 0.3);

// ─── telefon: yanlışta sarsılır ──────────────────────────────────────────────────────────────────────────────────────
const kamera = [];
[-14, 14, -10, 8, -4].forEach((x, n) => kamera.push(`  tl.to("#kart", { x: ${x}, duration: ${n ? 0.06 : 0.05}, ease: "power1.inOut" }, ${f(YANLIS + 0.06 + (n ? 0.05 + (n - 1) * 0.06 : 0))});`));
kamera.push(`  tl.to("#kart", { x: 0, duration: 0.06, ease: "power1.out" }, ${f(YANLIS + 0.35)});`);

// ─── kapanış ─────────────────────────────────────────────────────────────────────────────────────────────────────────
const ekranlar = ["daily", "learn"].map((e) => [e, renk(`assets/ekranlar/${e}.png`, 4, 4)]);
const son = kapanis({ t: KAPANIS, bit: TOPLAM, cumle: "Saat okumak, <em>oyun gibi.</em>", kart: { y: UST, boy: T.DIS }, ekranlar, zemin: ZEMIN, olcek: 0.42 });

// ─── sesler ──────────────────────────────────────────────────────────────────────────────────────────────────────────
const sesler = [];
// Yelkovan her 5 dakika çizgisini geçerken hafif bir tık (kule saatinin dişlisi).
[[D0, 13 * 60 + 5], [D1, 13 * 60 + 55]].forEach(([Dr, bas], n) => {
  const { x: sx, y: sy, w } = (n ? s1 : s0).deger.saat;
  let son = Math.round(bas / 5);
  Dr.iz.forEach(([t, x, y]) => {
    const a = ((Math.atan2(y - (sy + w / 2), x - (sx + w / 2)) * 180) / Math.PI + 90 + 360) % 360;
    const dk = Math.floor(bas / 60) * 60 + a / 6;
    const c = Math.round((dk < bas - 30 ? dk + 60 : dk) / 5);
    if (c !== son) sesler.push(ses(`c${n}${sesler.length}`, "ui", t, 0.12, 0.16, 12 + (sesler.length % 3))), (son = c);
  });
});
sesler.push(ses("k0", "ui", YANLIS, 0.15, 0.45, 3), ses("y0", "wrong", YANLIS + 0.04, 0.47, 0.9, 4));
sesler.push(ses("k1", "ui", DOGRU, 0.15, 0.45, 3), ses("d0", "correct", DOGRU + 0.04, 0.5, 1, 4));
sesler.push(ses("gecis", "whoosh", KAPANIS + 0.04, 0.34, 0.7, 5));
sesler.push(ses("basari", "success", KAPANIS + 0.4, 1.5, 0.75, 6));

const govde = [
  `  <div id="ust" class="clip" data-start="0" data-duration="${f(KAPANIS + 0.2)}" data-track-index="1">4. SINIF · ZAMAN ÖLÇME</div>`,
  ...kancalar.map((k) => k.html),
  ...ozetHtml,
  `  <div id="el" class="clip" data-start="0.05" data-duration="${f(KAPANIS + 0.25)}" data-track-index="8"><span id="el-y" data-layout-ignore>👆</span></div>`,
  son.html,
].join("\n");

writeFileSync(
  "index.html",
  belge({
    baslik: "Zaman Kulesi: okul kaçta biter?",
    toplam: TOPLAM,
    zemin: ZEMIN,
    parilti: ALTIN,
    kart: { x: X, y: Y, en: EN, boy: BOY, telefon: { durum: D, kenar: KENAR, renk: DURUM_RENK }, video: "kaynak/kart.mp4", mediaStart: BAS, sure: DONUK, donuk: "kaynak/donuk.jpg" },
    govde,
    tw: [...ustTw, ...kancalar.flatMap((k) => k.tw), ...ozetTw, ...el.tw, ...kamera, ...son.tw],
    css: [el.css, son.css, `  #ust { top: 128px; }\n  .kanca { top: 166px; }\n  .ozet { position: absolute; left: 0; right: 0; top: 262px; text-align: center; font-size: 34px; font-weight: 800; color: #6b5a44; letter-spacing: -0.2px; }\n  .ozet b { display: inline-block; color: #d9622b; font-weight: 900; }\n  #kart { box-shadow: 0 40px 90px rgb(43 33 64 / 0.3), 0 0 0 2px rgb(43 33 64 / 0.08); }\n  #el-y { filter: drop-shadow(0 16px 24px rgb(43 33 64 / 0.3)); }`].join("\n"),
    sesler,
  }),
);
console.log(`telefon ${EN}×${BOY} (${X},${Y}); sürükleme ${f(D0.bas)}, ${f(D1.bas)}; yanlış ${f(YANLIS)}, doğru ${f(DOGRU)}, ikinci ${f(IKINCI)}; donuk ${f(DONUK)}; kapanış ${f(KAPANIS)}; toplam ${f(TOPLAM)}`);
