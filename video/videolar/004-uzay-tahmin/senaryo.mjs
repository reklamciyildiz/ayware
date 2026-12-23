// Kayıt senaryosu: Uzay Macerası'nın gerçek oyun ekranında 4. sınıf, Orta, Pyra; "Yaklaşık sonucu vur" (tohum 14:
// 88 × 98, 69 × 38, 68 × 72, 78 × 82 ≈ ?). Hesap yok, tahmin var: sayıları onluğa yuvarla, sıfırları say.
// Gemi parmakla sürülür, oyundaki gibi: basılı tut, kaydır, bırakınca ateş. Her soruda önce yanlış meteorların altında
// gezinir ("düşünüyor"), sonra doğruya geçip ateş eder; doğru isabette oyun sıradaki soruyu hemen getirir.
// `bun video/araclar/kaydet.mjs video/videolar/004-uzay-tahmin` (Matemo dev açıkken, Ayware kökünden).
import { begin, currentTask, shoot } from "../../../matemo/frontend/lib/space/engine.ts";
import { say, sayLabel } from "../../../matemo/frontend/lib/space/text.ts";

export const TOHUM = 14;
const run = begin(TOHUM, "pyra", 1, 4); // 4. sınıf, Orta, Pyra: iki basamaklı çarpmanın tahmini, üç meteor
const gorevler = [];
for (let r = run, i = 0; i < 4; i++) {
  const t = currentTask(r);
  gorevler.push(t);
  r = shoot(r, t.right);
}

/** Dört soru: ekrandaki yazı, meteorlar soldan sağa, doğrunun sırası. */
export const sorular = gorevler.map((t) => ({ ask: say(t.ask), show: t.show, options: t.options.map(sayLabel), right: t.right }));

export const url = "/games/space/play";
// Telefon genişliği (390 CSS piksel), keskin kare için 1000 piksele ölçekli; boy videodaki oyun alanına göre.
export const ekran = { en: 390, boy: 560, olcek: 1000 / 390 };
export const depo = { "mm.grade": 4, "mm.space.run": run };
export const kutu = "main:has(canvas)";
export const sabitle = false;
export const ilkBekleme = 600;

const SAYAC = 3000; // soru ekrana geldikten sonra ateşe kadar (kurgudaki parça)
/** Meteor `k`'nin yeri, alanın genişliğine oranla (`physics.targets`: her şık kendi sütununda). */
const yer = (q, k) => (k + 0.5) / q.options.length;
/** Geminin her ateşteki yeri: doğru meteorun sütunu. */
export const gemiler = sorular.map((q) => yer(q, q.right));

// Parmağın yolu, her soruda: [x, gidiş ms, bekleme ms]. Önce iki yanlış (geminin durduğu yerden uzak olanı önce: her
// durak bir kayış), son durak doğru meteor. İlk soruda parmak videonun ilk karesinden sonra girer: yol kısa.
const yollar = sorular.map((q, i) => {
  const once = i === 0 ? 0.5 : gemiler[i - 1];
  const yanlis = q.options.map((_, k) => k).filter((k) => k !== q.right).map((k) => yer(q, k));
  const sira = [...yanlis].sort((a, b) => Math.abs(b - once) - Math.abs(a - once));
  const h = i === 0 ? [[400, 300], [450, 280], [420, 140]] : [[430, 380], [520, 330], [470, 180]];
  return [[sira[0], ...h[0]], [sira[1], ...h[1]], [yer(q, q.right), ...h[2]]];
});
/** Soru gelince sürüşe kadar, ms: ilkinde parmak önce ekrana girer. */
const ONCE = (i) => (i === 0 ? 700 : 300);

export const PARMAK_Y = 0.95; // parmak geminin altında, gemiyi örtmesin

// Kayıt sırasında: sentetik dokunuşta setPointerCapture hata veriyor (gerçek bir parmak yok); oyuna dokunmadan, yalnız burada.
const HAZIRLIK = `void (Element.prototype.setPointerCapture = () => {}, Element.prototype.releasePointerCapture = () => {})`;
const ALAN = `const PARMAK_Y = ${PARMAK_Y}, w = document.querySelector("canvas[role=img]").parentElement, r = w.getBoundingClientRect(),
  px = (x) => r.left + r.width * x, py = r.top + r.height * PARMAK_Y,
  dok = (tur, x) => w.dispatchEvent(new PointerEvent(tur, { bubbles: true, clientX: px(x), clientY: py, pointerId: 7, pointerType: "touch", isPrimary: true }));`;
const uyu = `const uyu = (ms) => new Promise((t) => setTimeout(t, ms));`;
const etiket = `() => document.querySelector("canvas[role=img]").getAttribute("aria-label")`;
const kutuOf = `const kutu = (el) => { const b = el.getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height }; };`;

let gemi = 0.5;
const adimlar = [
  { js: HAZIRLIK, bekle: 0 },
  { js: `[...document.querySelectorAll("button")].find((b) => b.textContent.trim() === "Kalkış").click()`, etiket: "kalkis", bekle: 400 },
];
yollar.forEach((yol, i) => {
  const q = sorular[i];
  const sure = 250 + yol.reduce((a, [, git, bek]) => a + git + bek, 0);
  if (ONCE(i) + sure + 60 > SAYAC) throw new Error(`soru ${i}: yol ${sure} ms, sayaca sığmıyor`);
  // Soru ekranda mı (yazısı ve meteorları senaryodaki gibi); sorunun ve alanın kutusu kırpma için.
  adimlar.push({
    etiket: `soru${i}`,
    bekle: ONCE(i),
    js: `(() => { ${kutuOf}
      const yazi = (${etiket})();
      if (yazi !== ${JSON.stringify(`${q.ask} ${q.show}: ${q.options.join(", ")}`)}) throw new Error("soru senaryodan farklı: " + yazi);
      return { yazi, soru: kutu(document.querySelector("main section")), alan: kutu(document.querySelector("canvas[role=img]").parentElement) };
    })()`,
  });
  // Parmak basar, durak durak kayar (yumuşak hızlanıp yavaşlayarak), en son durakta bekler.
  adimlar.push({
    etiket: `surus${i}`,
    bekle: Math.max(0, SAYAC - ONCE(i) - sure - 60),
    js: `(async () => { ${ALAN} ${uyu}
      const t0 = performance.now(), iz = [[0, ${gemi}]];
      let x = ${gemi};
      dok("pointerdown", x);
      await uyu(250);
      for (const [hedef, git, bek] of ${JSON.stringify(yol)}) {
        const bas = x, adim = Math.max(1, Math.round(git / 16));
        iz.push([performance.now() - t0, x]);
        for (let k = 1; k <= adim; k++) {
          const u = k / adim, e = u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2;
          x = bas + (hedef - bas) * e;
          dok("pointermove", x);
          await uyu(16);
        }
        iz.push([performance.now() - t0, x]);
        await uyu(bek);
      }
      return { iz, alan: { x: r.left, y: r.top, w: r.width, h: r.height } };
    })()`,
  });
  gemi = yol.at(-1)[0];
  // Bırakınca ateş; lazer meteora varınca oyun sıradaki soruyu getirir: o an `isabet` ms sonra.
  adimlar.push({
    etiket: `ates${i}`,
    bekle: i === sorular.length - 1 ? 2200 : 0,
    js: `(async () => { ${ALAN} ${uyu}
      const t0 = performance.now(), once = (${etiket})();
      dok("pointerup", ${gemi});
      for (let k = 0; k < 300 && (${etiket})() === once; k++) await uyu(4);
      if ((${etiket})() === once) throw new Error("isabet yok");
      return { isabet: performance.now() - t0 };
    })()`,
  });
});
export { adimlar };
