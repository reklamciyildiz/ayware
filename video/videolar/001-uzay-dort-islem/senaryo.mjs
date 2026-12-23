// Kayıt senaryosu: Uzay Macerası'nın gerçek oyun ekranında 4. sınıf, Zor, Nova; dört işlem (oyunun eski, Kotlin'den
// gelen soruları: kayıtlı eski bir uçuş bunları sorar). Tohum 5310885 elle seçildi (22 Aralık 2026), her sorunun
// videoda bir görevi var:
//   1. 258 − 150   ısınma: parmak doğrudan 108'e gider, hızlı vuruş
//   2. 6 × 9       tuzak: şıklarda 56 var (54 ile en çok karışan çarpım); parmak önce 56'yı vurur, oyun yanlış der,
//                  sonra 54
//   3. 72 ÷ 9      hız: neredeyse anında 8
//   4. 107 + 235   izleyene: parmak şıklar arasında gezer, ateş etmez; kurgu burada donar, cevap videoda yok
// Gemi parmakla sürülür, oyundaki gibi: basılı tut, kaydır, bırakınca ateş.
// `bun video/araclar/kaydet.mjs video/videolar/001-uzay-dort-islem` (Matemo dev açıkken, Ayware kökünden).
import { begin, currentTask } from "../../../matemo/frontend/lib/space/engine.ts";
import { advance, emptyFrame, fire, position, targets } from "../../../matemo/frontend/lib/space/physics.ts";

export const TOHUM = 5310885;
// Eski uçuş: `v` yok, oyun Kotlin'in sorularını sorar (engine.ts → puzzle); sayfa onu olduğu gibi oynatır.
const { v: _yeni, ...run } = begin(TOHUM, "nova", 2, 4);
export const RUN = run;

/** Dört soru: ekrandaki yazı, meteorlar soldan sağa, doğrunun sırası. */
export const sorular = [0, 1, 2, 3].map((stage) => {
  const t = currentTask({ ...run, stage });
  return { show: t.show, options: t.options, right: t.right };
});
/** Tuzak sorusu ve tuzak şıkkı (meteorun sırası). */
export const TUZAK = { soru: 1, deger: "56" };
export const tuzak = sorular[TUZAK.soru].options.indexOf(TUZAK.deger);

export const url = "/games/space/play";
// Telefonun bütün ekranı (390×844, iPhone oranı) eksi durum çubuğu (47): onu kurgu çizer. Keskin kare için 1000 piksel.
export const DURUM = 47;
export const ekran = { en: 390, boy: 844 - DURUM, olcek: 1000 / 390 };
export const depo = { "mm.grade": 4, "mm.space.run": run };
export const kutu = "main";
export const sabitle = false;
export const ilkBekleme = 600;

/** Meteor `k`'nin yeri, alanın genişliğine oranla (`physics.targets`: her şık kendi sütununda). */
const yer = (q, k) => (k + 0.5) / q.options.length;

/**
 * Lazer, meteorların saati (soru gelince sıfırlanır) kaçta ateşlenirse meteor `k`'yi `y` yüksekliğinde vurur, ms.
 * "Son anda vurmak" için (22 Aralık 2026, Selim: "daha çok oynanması lazım, adamın; son anda vurması falan").
 */
function atesAni(q, k, y) {
  const liste = targets(q.options.length);
  for (let t = 0; t < 7; t += 0.01) {
    let frame = fire({ ...emptyFrame(), elapsed: t }, liste[k].baseX);
    for (let n = 0; n < 240; n++) {
      const r = advance(frame, 1 / 120, liste, RUN.tier);
      frame = r.frame;
      if (r.impact) {
        if (r.impact.value === k && position(r.impact, frame.elapsed, RUN.tier).y >= y) return Math.round(t * 1000);
        break;
      }
    }
  }
  throw new Error(`meteor ${k} ${y} yüksekliğine inmiyor`);
}
/** Meteor `k`'nin `y` yüksekliğine indiği an, ms. */
function inisAni(q, k, y) {
  const liste = targets(q.options.length);
  for (let t = 0; t < 7; t += 0.01) if (position(liste[k], t, RUN.tier).y >= y) return Math.round(t * 1000);
  throw new Error(`meteor ${k} ${y} yüksekliğine inmiyor`);
}

/**
 * Her sorunun vuruşları: `once` soru gelince (ya da önceki vuruştan sonra) parmağın beklediği ms, `yol`
 * [[x, gidiş ms, bekleme ms]], `ates` bırakınca ateş mi, `an` parmağın son durakta beklediği an (meteorların saatiyle,
 * ms): ateş ya da donuk kare o anda. Oynayan biri gibi: şıklar arasında gezer, seçtiğinin altına geçip onu izler
 * (küçük düzeltmeler), meteor aşağı inince son anda vurur. Tempo sorudan soruya değişir.
 */
export const plan = sorular.map((q, i) => {
  const R = yer(q, q.right);
  const at = (k) => yer(q, k);
  const izle = (x) => [[x + 0.03, 220, 380], [x - 0.02, 260, 320], [x, 200, 0]]; // seçtiğinin altında küçük düzeltmeler
  // 1. ısınma: 101 → 110 → 108; 108 dağlara yaklaşınca vurur.
  if (i === 0) return [{ once: 600, yol: [[at(2), 500, 600], [R, 650, 300], ...izle(R)], an: atesAni(q, q.right, 0.45), ates: true }];
  // 2. tuzak: 54'e gider, vazgeçer, 56'nın altına geçer; 56 iyice inince son anda vurur. Yanlış: hemen 54.
  if (i === 1)
    return [
      { once: 300, yol: [[R, 500, 900], [at(tuzak), 500, 500], ...izle(at(tuzak))], an: atesAni(q, tuzak, 0.6), ates: true },
      { once: 250, yol: [[R, 350, 100]], ates: true },
    ];
  // 3. hız: 8 görünür görünmez.
  if (i === 2) return [{ once: 150, yol: [[R, 350, 50]], an: atesAni(q, q.right, 0.06), ates: true }];
  // 4. izleyene: 346'ya, 342'ye gider, ikisinin arasında kalır; 342 yere inmek üzereyken kare donar.
  const m = (R + at(1)) / 2;
  return [{ once: 300, yol: [[at(1), 450, 450], [R, 450, 400], [m + 0.03, 220, 250], [m, 200, 0]], an: inisAni(q, q.right, 0.64), ates: false }];
});
/** Her vuruşta geminin bırakıldığı yer (kurgu patlamayı buradan hesaplar). */
export const gemiler = plan.map((vs) => vs.map((s) => s.yol.at(-1)[0]));

export const PARMAK_Y = 0.95; // parmak geminin altında, gemiyi örtmesin

// Kayıt sırasında: sentetik dokunuşta setPointerCapture hata veriyor (gerçek bir parmak yok); oyuna dokunmadan, yalnız burada.
const HAZIRLIK = `void (Element.prototype.setPointerCapture = () => {}, Element.prototype.releasePointerCapture = () => {})`;
const ALAN = `const PARMAK_Y = ${PARMAK_Y}, w = document.querySelector("canvas[role=img]").parentElement, r = w.getBoundingClientRect(),
  px = (x) => r.left + r.width * x, py = r.top + r.height * PARMAK_Y,
  dok = (tur, x) => w.dispatchEvent(new PointerEvent(tur, { bubbles: true, clientX: px(x), clientY: py, pointerId: 7, pointerType: "touch", isPrimary: true }));`;
const uyu = `const uyu = (ms) => new Promise((t) => setTimeout(t, ms));`;
const etiket = `() => document.querySelector("canvas[role=img]").getAttribute("aria-label")`;
// Soru ya da kalkan değişince vuruş oldu: doğruda yeni soru gelir, yanlışta bir kalkan gider.
const iz = `() => (${etiket})() + "|" + [...document.querySelectorAll("[aria-label]")].map((e) => e.getAttribute("aria-label")).filter((a) => /^\\d\\/3$/.test(a)).join()`;
const kutuOf = `const kutu = (el) => { const b = el.getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height }; };`;

let gemi = 0.5;
const adimlar = [
  { js: HAZIRLIK, bekle: 0 },
  // Meteorların saati kalkışta başlar, her isabette sıfırlanır (Arena.tsx): `__saat` o an.
  { js: `[...document.querySelectorAll("button")].find((b) => b.textContent.trim() === "Kalkış").click(), (window.__saat = performance.now()), 0`, etiket: "kalkis", bekle: 400 },
];
plan.forEach((vuruslar, i) => {
  const q = sorular[i];
  vuruslar.forEach((s, k) => {
    // Soru ekranda mı (yazısı ve meteorları senaryodaki gibi); sorunun ve alanın kutusu kırpma için.
    if (k === 0)
      adimlar.push({
        etiket: `soru${i}`,
        bekle: s.once,
        js: `(() => { ${kutuOf}
          const yazi = (${etiket})();
          if (yazi !== ${JSON.stringify(`${q.show}: ${q.options.join(", ")}`)}) throw new Error("soru senaryodan farklı: " + yazi);
          return { yazi, soru: kutu(document.querySelector("main section")), alan: kutu(document.querySelector("canvas[role=img]").parentElement) };
        })()`,
      });
    else adimlar.push({ etiket: `ara${i}${k}`, bekle: s.once, js: `0` });
    // Parmak basar, durak durak kayar (yumuşak hızlanıp yavaşlayarak), en son durakta bekler.
    adimlar.push({
      etiket: `surus${i}${k}`,
      bekle: s.ates ? 0 : 1200,
      js: `(async () => { ${ALAN} ${uyu}
        const t0 = performance.now(), iz = [[0, ${gemi}]];
        let x = ${gemi};
        dok("pointerdown", x);
        await uyu(200);
        for (const [hedef, git, bek] of ${JSON.stringify(s.yol)}) {
          // Süre saatle ölçülür (adım sayısıyla değil): kayıt yavaşlasa da kayış senaryodaki kadar sürer.
          const bas = x, g0 = performance.now();
          iz.push([g0 - t0, x]);
          for (let u = 0; u < 1; ) {
            await uyu(16);
            u = Math.min(1, (performance.now() - g0) / git);
            const e = u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2;
            x = bas + (hedef - bas) * e;
            dok("pointermove", x);
          }
          iz.push([performance.now() - t0, x]);
          await uyu(bek);
        }
        ${s.an ? `const kalan = ${s.an} - (performance.now() - window.__saat); if (kalan > 0) await uyu(kalan);` : ""}
        return { iz, son: performance.now() - t0, saat: performance.now() - window.__saat, alan: { x: r.left, y: r.top, w: r.width, h: r.height } };
      })()`,
    });
    gemi = s.yol.at(-1)[0];
    if (!s.ates) return;
    // Bırakınca ateş; lazer meteora varınca oyun karar verir: o an `isabet` ms sonra; `dogru` yeni soru geldi mi.
    adimlar.push({
      etiket: `ates${i}${k}`,
      bekle: 0,
      js: `(async () => { ${ALAN} ${uyu}
        const t0 = performance.now(), once = (${iz})();
        dok("pointerup", ${gemi});
        for (let n = 0; n < 400 && (${iz})() === once; n++) await uyu(4);
        const sonra = (${iz})();
        window.__saat = performance.now(); // isabette meteorlar yukarıdan yeniden başlar
        if (sonra === once) throw new Error("isabet yok");
        return { isabet: performance.now() - t0, dogru: sonra.split("|")[0] !== once.split("|")[0] };
      })()`,
    });
  });
});
export { adimlar };
