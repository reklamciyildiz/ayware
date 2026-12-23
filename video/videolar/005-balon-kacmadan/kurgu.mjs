// Balon Patlatma, "kaçmadan yakala": kayıttaki zamanlardan ve ölçülerden `index.html`'i ve telefonun videosunu üretir;
// görünüş ortak sahneden (`../../araclar/sahne.mjs`). `bun kurgu.mjs && npm run check && npm run render` (önce kayıt:
// ../../README.md).
// Akış (README → Zorluk): ısınma (81 + 76: parmak balonları dolaşır, 157'yi tepeden kaçmadan son anda yakalar), tuzak
// (92 − 24: 78'e basılır, balon söner, telefon sarsılır; 68 kaçmak üzereyken yakalanır), hız (10 × 46: hemen), kıl payı
// (36 ÷ 6: 6 gökyüzünün tepesine değmek üzereyken). Oyunun gökyüzü açık: video da açık zeminde (001 koyu uzayda).
// Parmak kayıttaki balonların gerçek yerini izler; dokunuş anları kayıttan.
import { readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { belge, cubuk, f, kanca, kapanis, kirp, kur, parmak, renk, ses, tema, telefonYeri } from "../../araclar/sahne.mjs";
import { DURUM, dokunuslar, sorular, TUZAK } from "./senaryo.mjs";

tema({ yazi: "#0d3352", ust: "#3d7ea6", vurgu: "#e0457b", soluk: "#9cc3da", dolu: "#ff9f43", uyari: "#e0457b", bos: "rgb(13 51 82 / 0.14)", rozet: "rgb(13 51 82 / 0.1)", rozetYazi: "#0d3352" });
kur(".", ["ui", "correct", "wrong", "whoosh", "success"]);
const z = JSON.parse(readFileSync("kaynak/zaman.json", "utf8"));
const adim = (e) => {
  const a = z.adimlar.find((a) => a.etiket === e);
  if (!a) throw new Error(`kayıtta ${e} yok`);
  return a;
};

// ─── zaman (kayıt saniyesi) ──────────────────────────────────────────────────────────────────────────────────────────
const geldi = sorular.map((_, i) => adim(`soru${i}`).t + adim(`soru${i}`).deger.gecti / 1000);
const basis = sorular.map((_, i) => adim(`soru${i}`).deger.basis.map(([ms, k]) => ({ t: geldi[i] + ms / 1000, k })));
basis.forEach((b, i) => {
  if (JSON.stringify(b.map((x) => x.k)) !== JSON.stringify(dokunuslar[i].map((d) => d.k))) throw new Error(`soru ${i}: dokunuşlar senaryoya uymuyor`);
});
// Kayıt kaymamış olmalı: doğru balonun sonucu ("= 157") görüntüde dokunuştan hemen sonra belirir. Bir kayıtta görüntü
// adımların saatinden 1 saniyeye kadar geride kaldı (22 Aralık 2026); öyleyse yeniden kaydedilir.
{
  const { soru } = adim("soru0").deger, K = z.genislik / 390;
  const degisim = [...spawnSync("ffmpeg", ["-v", "info", "-i", "kaynak/oyun.mp4", "-vf", `crop=${2 * Math.round((220 * K) / 2)}:${2 * Math.round((44 * K) / 2)}:${Math.round((soru.x + 8) * K)}:${Math.round((soru.y + 8) * K)},select='gt(scene,0.02)',showinfo`, "-f", "null", "-"], { encoding: "utf8" }).stderr.matchAll(/pts_time:([\d.]+)/g)].map((m) => Number(m[1]));
  basis.forEach((b, i) => {
    const t = b.at(-1).t, d = degisim.find((x) => x > t - 0.05);
    if (d === undefined || d - t > 0.25) throw new Error(`soru ${i + 1}: sonuç görüntüde ${d === undefined ? "yok" : `${f(d - t)} sn geç`}; kayıt kaymış, yeniden kaydet`);
  });
}
// Video, "Hazır mısın?" perdesi kalkıp balonlar belirince başlar: ilk kare kanca ve dört balon.
const BAS = geldi[0] + 0.3;
const v = (t) => t - BAS;
const q = geldi.map((t) => Math.max(0, v(t)));
const tap = basis.map((b) => v(b.at(-1).t)); // doğru balon
const yanlis = v(basis[TUZAK.soru][0].t);
const DONUK = tap.at(-1) + 1.0; // son çözüm ekranda; oyun 1,2 sn sonra yeni soruya geçer
const KAPANIS = tap.at(-1) + 1.7;
const TOPLAM = KAPANIS + 3.4;
if (v(z.sure) < DONUK + 0.1) throw new Error(`kayıt kısa: ${f(v(z.sure))}`);

// ─── telefon: uygulamanın bütün ekranı ───────────────────────────────────────────────────────────────────────────────
const T = telefonYeri({ z, durum: DURUM });
const { EN, BOY, D, KENAR, X, Y, UST, yer } = T;
kirp({ girdi: "kaynak/oyun.mp4", cikti: "kaynak/kart.mp4", x: 0, y: 0, w: z.genislik, h: z.yukseklik, en: EN, boy: BOY, donuk: "kaynak/donuk.jpg", donukT: BAS + DONUK - 0.03 });
const DURUM_RENK = renk("kaynak/oyun.mp4", 200, 3, BAS + 0.5);
// Zemin: oyunun gökyüzünün açık tonu; parıltı gökkuşağı diyarının güneşi.
const ZEMIN = "#d6f0fb";
const GUNES = "#ffc86b";

// ─── kancalar ────────────────────────────────────────────────────────────────────────────────────────────────────────
const G = 0.12;
const kancalar = [
  kanca("h0", "Kaçmadan <em>yakala!</em> 🎈", 0, q[1] + G, "yok"),
  kanca("h1", "Sence <em>78</em> mi? 🤔", q[1] + G, yanlis + 0.1 + G, "kelime"),
  kanca("h2", "Onluk bozma <em>unutuldu</em> 😬", yanlis + 0.1 + G, q[2] + G, "renk"),
  kanca("h3", "Bu <em>kolay</em> ⚡", q[2] + G, q[3] + G, "satir"),
  kanca("h4", "Son balon <em>kaçıyor!</em> 😱", q[3] + G, tap[3] + 0.15 + G, "kelime"),
  kanca("h5", "<em>Kıl payı!</em> 😮‍💨", tap[3] + 0.15 + G, KAPANIS + 0.17, "satir"),
];

// ─── süre: parça balon kaçana dek boşalır, doğruda dolar ────────────────────────────────────────────────────────────
const sure = cubuk({ x: X + 6, y: 300, en: EN - 12, parcalar: q.map((t, i) => [t, tap[i]]), bit: KAPANIS + 0.2 });
const ustTw = [`  tl.to("#ust", { opacity: 0, filter: "blur(8px)", duration: 0.16, ease: "power2.in" }, ${f(KAPANIS)});`];
sure.tw.push(`  tl.to(".parca", { opacity: 0, duration: 0.16, ease: "power2.in" }, ${f(KAPANIS)});`);

// ─── parmak: balonları dolaşır, doğrunun peşine düşer ────────────────────────────────────────────────────────────────
// Her soruda duraklar: [balon, varış (sorunun saniyesi)]; son durak dokunulan balon, ondan dokunuşa kadar izlenir.
const yanlisK = dokunuslar[TUZAK.soru][0].k;
const D_ = (i, s) => sorular[i].balonlar.indexOf(s);
const duraklar = [
  [[D_(0, 167), 0.95], [D_(0, 157), 1.85]],
  [[D_(1, 79), 0.5], [yanlisK, 1.35]],
  [[D_(2, 460), 0.85]],
  [[D_(3, 60), 0.6], [D_(3, 7), 1.75], [D_(3, 6), 3.0]],
];
const el = parmak();
// Parmağın ucu balonun alt kenarında: sayı görünür kalır.
const balonUcu = (r) => [r.x + r.w * 0.5, r.y + 84];
const DINLENME = [X + EN - 150, Y + BOY - 120];
sorular.forEach((_, i) => {
  const { iz } = adim(`soru${i}`).deger;
  const t0 = v(geldi[i]);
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
  // Bir balonu [a, b] aralığında izler.
  const izle = (k, a, b) => {
    const yol = [];
    for (let s = a; s < b - 1e-6; s += 0.1) yol.push([t0 + s, balon(k, s)]);
    yol.push([t0 + b, balon(k, b)]);
    el.izle(yol);
  };
  const ds = duraklar[i];
  const bitis = (d) => (d + 1 < ds.length ? ds[d + 1][1] - 0.38 : null);
  ds.forEach(([k, varis], d) => {
    if (i === 0 && d === 0) el.gir(balon(k, varis), t0 + varis - 0.5, 0.5);
    else el.git(balon(k, varis), t0 + varis - 0.38, 0.38, d === 0 ? "power3.out" : "power2.inOut");
    const son = bitis(d) ?? basis[i][0].t - geldi[i];
    izle(k, varis, son);
  });
  if (i === TUZAK.soru) {
    // 78'e basılır (söner), parmak bir an durur, sonra kaçmak üzere olan 68'e.
    const s0 = basis[i][0].t - geldi[i], s1 = basis[i][1].t - geldi[i];
    el.bas(t0 + s0);
    const k = basis[i][1].k, varis = s0 + 0.75;
    el.git(balon(k, varis), t0 + s0 + 0.35, 0.4, "power2.inOut");
    izle(k, varis, s1);
  }
  el.bas(tap[i]);
  if (i < sorular.length - 1) el.git(DINLENME, tap[i] + 0.2, 0.45, "power2.inOut");
});
el.cik(KAPANIS - 0.1, 0.3);

// ─── telefon: yanlışta sarsılır ──────────────────────────────────────────────────────────────────────────────────────
const kamera = [];
[-14, 14, -10, 8, -4].forEach((x, n) => kamera.push(`  tl.to("#kart", { x: ${x}, duration: ${n ? 0.06 : 0.05}, ease: "power1.inOut" }, ${f(yanlis + 0.03 + (n ? 0.05 + (n - 1) * 0.06 : 0))});`));
kamera.push(`  tl.to("#kart", { x: 0, duration: 0.06, ease: "power1.out" }, ${f(yanlis + 0.32)});`);

// ─── kapanış ─────────────────────────────────────────────────────────────────────────────────────────────────────────
const ekranlar = ["daily", "learn"].map((e) => [e, renk(`assets/ekranlar/${e}.png`, 4, 4)]);
const son = kapanis({ t: KAPANIS, bit: TOPLAM, cumle: "Kafadan hesap, <em>oyun gibi.</em>", kart: { y: UST, boy: T.DIS }, ekranlar, zemin: ZEMIN, olcek: 0.42 });

// ─── sesler: oyunun kendi dosyaları ──────────────────────────────────────────────────────────────────────────────────
const sesler = [];
basis.forEach((b, i) =>
  b.forEach((x, n) => {
    const dogru = n === b.length - 1;
    sesler.push(dogru ? ses(`d${i}`, "correct", v(x.t) + 0.02, 0.5, 1, 4) : ses(`y${i}`, "wrong", v(x.t) + 0.02, 0.47, 0.9, 4));
  }),
);
// Tik tak: balon kaçmak üzereyken hızlanır (ısınmada ve sonda).
const tik = (ad, a, b, n) => {
  for (let k = 0; k < n; k++) {
    const u = 1 - (1 - k / n) ** 1.6;
    sesler.push(ses(`${ad}${k}`, "ui", a + (b - a) * u, 0.15, 0.3 + k * 0.05, 3));
  }
};
tik("ta", q[0] + 1.2, tap[0] - 0.15, 5);
tik("tb", q[3] + 1.0, tap[3] - 0.12, 7);
sesler.push(ses("gecis", "whoosh", KAPANIS + 0.04, 0.34, 0.7, 5));
sesler.push(ses("basari", "success", KAPANIS + 0.4, 1.5, 0.75, 6));

const govde = [
  `  <div id="ust" class="clip" data-start="0" data-duration="${f(KAPANIS + 0.2)}" data-track-index="1">3. SINIF · DÖRT İŞLEM</div>`,
  ...kancalar.map((k) => k.html),
  sure.html,
  `  <div id="el" class="clip" data-start="0.05" data-duration="${f(KAPANIS + 0.25)}" data-track-index="8"><span id="el-y" data-layout-ignore>👆</span></div>`,
  son.html,
].join("\n");

writeFileSync(
  "index.html",
  belge({
    baslik: "Balon Patlatma: kaçmadan yakala",
    toplam: TOPLAM,
    zemin: ZEMIN,
    parilti: GUNES,
    kart: { x: X, y: Y, en: EN, boy: BOY, telefon: { durum: D, kenar: KENAR, renk: DURUM_RENK }, video: "kaynak/kart.mp4", mediaStart: BAS, sure: DONUK, donuk: "kaynak/donuk.jpg" },
    govde,
    tw: [...ustTw, ...kancalar.flatMap((k) => k.tw), ...sure.tw, ...el.tw, ...kamera, ...son.tw],
    css: [sure.css, el.css, son.css, `  #ust { top: 150px; }\n  .kanca { top: 186px; }\n  #kart { box-shadow: 0 40px 90px rgb(13 51 82 / 0.35), 0 0 0 2px rgb(13 51 82 / 0.08); }\n  #el-y { filter: drop-shadow(0 16px 24px rgb(13 51 82 / 0.3)); }`].join("\n"),
    sesler,
  }),
);
console.log(`telefon ${EN}×${BOY} (${X},${Y}); sorular ${q.map(f).join(", ")}; dokunuş ${tap.map(f).join(", ")}, yanlış ${f(yanlis)}; kapanış ${f(KAPANIS)}; toplam ${f(TOPLAM)}`);
