// Matematik Labirenti, Köprüler Vadisi: kayıttaki zamanlardan ve ölçülerden `index.html`'i ve telefonun videosunu
// üretir; görünüş ortak sahneden (`../../araclar/sahne.mjs`). `bun kurgu.mjs && npm run check && npm run render` (önce
// kayıt: ../../README.md).
// Akış: bir yolculuk. Parmak okları basarak labirentte ilerler, her kilitli kapıda bir çarpım (3 × 4, 6 × 5, 9 × 5);
// sonuncusu 8 × 7: önce 63 der, telefon sarsılır, sonra 56; kapı açılır, çıkışa koşar. Zemin gece moru (001 lacivert,
// 005 gökyüzü, 006 krem, 007 orman, 008 şeftali). Parmak kayıttaki dokunuşlarla.
import { readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { belge, cubuk, f, kanca, kapanis, kirp, kur, parmak, renk, ses, tema, telefonYeri } from "../../araclar/sahne.mjs";
import { DURUM, kapilar } from "./senaryo.mjs";

tema({ ust: "#c4b8ff", vurgu: "#ffd36b", soluk: "#6a5ca8", dolu: "#ffd36b", bos: "rgb(255 255 255 / 0.16)", rozet: "rgb(255 255 255 / 0.12)", rozetYazi: "#efeaff" });
kur(".", ["ui", "correct", "wrong", "whoosh", "success"]);
const z = JSON.parse(readFileSync("kaynak/zaman.json", "utf8"));
const oyun = z.adimlar.find((a) => a.etiket === "oyun");
const T = telefonYeri({ z, durum: DURUM });
const { EN, BOY, D, KENAR, X, Y, UST, yer } = T;

// ─── zaman ───────────────────────────────────────────────────────────────────────────────────────────────────────────
const BAS = oyun.t + 0.25;
const v = (t) => t - BAS;
const log = oyun.deger.log.map((l) => ({ ...l, t: v(oyun.t + l.ms / 1000) }));
const acildi = kapilar.map((_, k) => log.find((l) => l.kapi === k && /^[A-ZÇİÖŞÜ]/.test(l.ad)));
const cevap = kapilar.map((g) => log.find((l) => l.ad === g.cevap));
const yanlisL = log.find((l) => l.yanlis);
const bitti = log.find((l) => l.bitti);
if (acildi.some((x) => !x) || cevap.some((x) => !x) || !yanlisL || !bitti || log.filter((l) => l.yanlis).length !== 1) throw new Error("kayıt beklenen gibi değil");
const yanlis = yanlisL.t, BITTI = bitti.t;
const DONUK = BITTI + 0.9; // oyun 1,1 sn sonra sonuç sayfasına geçer
const KAPANIS = BITTI + 1.6;
const TOPLAM = KAPANIS + 3.4;
if (z.sure - BAS < DONUK + 0.1) throw new Error(`kayıt kısa: ${f(z.sure - BAS)}`);
// Kayıt kaymamış olmalı: kapının penceresi açılınca ekranın alt yarısı değişir, görüntüde hemen.
{
  const K = T.K;
  const ds = [...spawnSync("ffmpeg", ["-v", "info", "-i", "kaynak/oyun.mp4", "-vf", `crop=${2 * Math.round((350 * K) / 2)}:${2 * Math.round((200 * K) / 2)}:${Math.round(20 * K)}:${Math.round(520 * K)},select='gt(scene,0.08)',showinfo`, "-f", "null", "-"], { encoding: "utf8" }).stderr.matchAll(/pts_time:([\d.]+)/g)].map((m) => Number(m[1]) - BAS);
  acildi.forEach((a, k) => {
    const d = ds.find((x) => x > a.t - 0.05);
    console.log(`kapı ${k + 1}: görüntü ${f(d - a.t)} sn sonra`);
    if (d === undefined || d - a.t > 0.3) throw new Error(`kapı ${k + 1}: kayıt kaymış (${d && f(d - a.t)} sn), yeniden kaydet`);
  });
}

kirp({ girdi: "kaynak/oyun.mp4", cikti: "kaynak/kart.mp4", x: 0, y: 0, w: z.genislik, h: z.yukseklik, en: EN, boy: BOY, donuk: "kaynak/donuk.jpg", donukT: BAS + DONUK - 0.03 });
const DURUM_RENK = renk("kaynak/oyun.mp4", 200, 3, BAS + 0.5);
const ZEMIN = "#241a4a";
const MOR = "#8f7bff";

// ─── kancalar ────────────────────────────────────────────────────────────────────────────────────────────────────────
const G = 0.12;
const kancalar = [
  kanca("h0", "4 kapı, 4 <em>çarpım</em> 🗝️", 0, acildi[3].t + 0.15 + G, "yok"),
  kanca("h1", "8 × 7… <em>emin misin?</em> 😏", acildi[3].t + 0.15 + G, yanlis + 0.1 + G, "kelime"),
  kanca("h2", "<em>63</em> değil! 😬", yanlis + 0.1 + G, cevap[3].t + 0.1 + G, "renk"),
  kanca("h3", "Çıkışa <em>koş!</em> 🏃", cevap[3].t + 0.1 + G, BITTI + 0.1 + G, "satir"),
  kanca("h4", "<em>Çıktı!</em> 🏁", BITTI + 0.1 + G, KAPANIS + 0.17, "kelime"),
];

// ─── süre: dört kapı ─────────────────────────────────────────────────────────────────────────────────────────────────
const sure = cubuk({ x: X + 6, y: 300, en: EN - 12, parcalar: cevap.map((c, i) => [i ? cevap[i - 1].t + 0.05 : 0, c.t]), bit: KAPANIS + 0.2 });
sure.tw.push(`  tl.to(".parca", { opacity: 0, duration: 0.16, ease: "power2.in" }, ${f(KAPANIS)});`);
const ustTw = [`  tl.to("#ust", { opacity: 0, filter: "blur(8px)", duration: 0.16, ease: "power2.in" }, ${f(KAPANIS)});`];

// ─── parmak: okları basar, kapıda düşünür ────────────────────────────────────────────────────────────────────────────
const el = parmak();
const uc = (b) => yer(b.x + b.w * 0.5, b.y + b.h * 0.62);
let once = 0;
log.forEach((x, n) => {
  const p = uc(x.kutu);
  if (n === 0) el.gir(p, Math.max(0.05, x.t - 0.55), 0.5);
  else {
    const ayni = log[n - 1].ad === x.ad;
    const ok = (l) => /^[A-ZÇİÖŞÜ]/.test(l.ad);
    if (!ok(x) && ok(log[n - 1])) {
      // Kapı açıldı: parmak soruyu kapatmasın, şıkların altında (iki sütunun arasında) bekler; sonra cevaba gider.
      const ac = log[n - 1].t;
      el.git(uc({ x: 160, y: 700, w: 70, h: 60 }), ac + 0.12, 0.4, "power2.out");
      el.git(p, x.t - 0.36, 0.32, "power2.inOut");
    } else if (!ayni) {
      const sure = Math.min(0.34, Math.max(0.12, x.t - once - 0.08));
      el.git(p, x.t - sure - 0.04, sure, "power2.inOut");
    }
  }
  el.bas(x.t);
  once = x.t;
});
el.cik(BITTI + 0.3, 0.35); // oklar kalkar: parmak boş ekranda kalmaz

// ─── telefon: yanlışta sarsılır ──────────────────────────────────────────────────────────────────────────────────────
const kamera = [];
[-14, 14, -10, 8, -4].forEach((x, n) => kamera.push(`  tl.to("#kart", { x: ${x}, duration: ${n ? 0.06 : 0.05}, ease: "power1.inOut" }, ${f(yanlis + 0.04 + (n ? 0.05 + (n - 1) * 0.06 : 0))});`));
kamera.push(`  tl.to("#kart", { x: 0, duration: 0.06, ease: "power1.out" }, ${f(yanlis + 0.33)});`);

// ─── kapanış ─────────────────────────────────────────────────────────────────────────────────────────────────────────
const ekranlar = ["daily", "learn"].map((e) => [e, renk(`assets/ekranlar/${e}.png`, 4, 4)]);
const son = kapanis({ t: KAPANIS, bit: TOPLAM, cumle: "Çarpım tablosu, <em>oyun gibi.</em>", kart: { y: UST, boy: T.DIS }, ekranlar, zemin: ZEMIN, olcek: 0.42 });

// ─── sesler ──────────────────────────────────────────────────────────────────────────────────────────────────────────
const sesler = [];
log.forEach((x, n) => {
  const okMu = /^[A-ZÇİÖŞÜ]/.test(x.ad);
  sesler.push(ses(`u${n}`, "ui", x.t, 0.12, okMu ? 0.22 : 0.4, 12 + (n % 3)));
  if (x.yanlis) sesler.push(ses(`y${n}`, "wrong", x.t + 0.04, 0.47, 0.9, 4));
  else if (!okMu) sesler.push(ses(`d${n}`, "correct", x.t + 0.04, 0.5, 1, 4));
});
sesler.push(ses("zafer", "success", BITTI + 0.05, 1.2, 0.7, 15));
sesler.push(ses("gecis", "whoosh", KAPANIS + 0.04, 0.34, 0.7, 5));
sesler.push(ses("basari", "success", KAPANIS + 0.4, 1.5, 0.75, 6));

const govde = [
  `  <div id="ust" class="clip" data-start="0" data-duration="${f(KAPANIS + 0.2)}" data-track-index="1">3. SINIF · ÇARPMA</div>`,
  ...kancalar.map((k) => k.html),
  sure.html,
  `  <div id="el" class="clip" data-start="0.05" data-duration="${f(KAPANIS + 0.25)}" data-track-index="8"><span id="el-y" data-layout-ignore>👆</span></div>`,
  son.html,
].join("\n");

writeFileSync(
  "index.html",
  belge({
    baslik: "Matematik Labirenti: 4 kapı, 4 çarpım",
    toplam: TOPLAM,
    zemin: ZEMIN,
    parilti: MOR,
    kart: { x: X, y: Y, en: EN, boy: BOY, telefon: { durum: D, kenar: KENAR, renk: DURUM_RENK }, video: "kaynak/kart.mp4", mediaStart: BAS, sure: DONUK, donuk: "kaynak/donuk.jpg" },
    govde,
    tw: [...ustTw, ...kancalar.flatMap((k) => k.tw), ...sure.tw, ...el.tw, ...kamera, ...son.tw],
    css: [sure.css, el.css, son.css, `  #ust { top: 150px; }\n  .kanca { top: 186px; }`].join("\n"),
    sesler,
  }),
);
console.log(`telefon ${EN}×${BOY} (${X},${Y}); kapılar açıldı ${acildi.map((x) => f(x.t)).join(", ")}; cevaplar ${cevap.map((x) => f(x.t)).join(", ")}; yanlış ${f(yanlis)}; bitti ${f(BITTI)}; kapanış ${f(KAPANIS)}; toplam ${f(TOPLAM)}`);
