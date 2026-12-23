// Kayıt senaryosu: Balon Patlatma'nın gerçek oyun ekranında 3. sınıf, Gökkuşağı Zirvesi (dört işlem), Orta, Keşif
// temposu (dalga 23 saniyede çıkar; Rüzgâr Yarışı'nda üstteki balon 2 sn'de tepeye varıyor, son an diye bir şey kalmıyor). Tohum 51 elle seçildi (22 Aralık 2026), her sorunun bir işi var:
//   1. 81 + 76    doğru balon (157) üstte: yükselir, tepeden çıkmadan son anda patlatılır
//   2. 92 − 24    tuzak: 78 (onluk bozup azaltmayı unutmak) önce vurulur, söner; sonra 68, o da üstte, son anda
//   3. 10 × 46    kolay: doğru balon (460) altta, hemen
//   4. 36 ÷ 6     son balon (6) üstte ve en geç: tepeden çıkmak üzereyken, kıl payı
// Parmak oynayan biri gibi: balonları izler, doğrunun peşine düşer, son anda basar. Balonların yeri soru boyunca
// ölçülür (kurgu parmağı onlarla yürütür); "son an" da canlı ölçülür: doğru balonun ortası gökyüzünün tepesine yaklaşınca.
// `bun video/araclar/kaydet.mjs video/videolar/005-balon-kacmadan` (Matemo dev açıkken, Ayware kökünden).
import { begin, choose, next, question } from "../../../matemo/frontend/lib/balloon/engine.ts";

export const TOHUM = 51;
const run = begin(TOHUM, "rainbow", 1, "relaxed", 3);
const sorular = [];
for (let r = run, i = 0; i < 4; i++, r = next(choose(r, question(r).answer))) {
  const q = question(r);
  sorular.push({ a: q.a, b: q.b, islem: q.operation, cevap: q.answer, balonlar: q.choices });
}
export { sorular };
/** Tuzak: 2. soruda önce vurulan yanlış balon. */
export const TUZAK = { soru: 1, deger: 78 };

/**
 * Her sorunun dokunuşları, sırayla: `k` balonun sırası, `an` ne zaman basılır: `{ ms }` sorunun gelişinden sonra, ya da
 * `{ tepe }` balonun ortası gökyüzünün tepesinden bu kadar CSS piksel aşağıdayken (son an).
 */
export const dokunuslar = sorular.map((q, i) => {
  const dogru = q.balonlar.indexOf(q.cevap);
  if (i === 0) return [{ k: dogru, an: { tepe: 62 } }];
  if (i === 1) return [{ k: q.balonlar.indexOf(TUZAK.deger), an: { ms: 2300 } }, { k: dogru, an: { tepe: 58 } }];
  if (i === 2) return [{ k: dogru, an: { ms: 1500 } }];
  return [{ k: dogru, an: { tepe: 34 } }];
});

export const url = "/games/balloon/play";
// Telefonun bütün ekranı (390×844) eksi durum çubuğu (47): onu kurgu çizer. Keskin kare için 1000 piksel.
export const DURUM = 47;
export const ekran = { en: 390, boy: 844 - DURUM, olcek: 1000 / 390 };
export const depo = { "mm.grade": 3, "mm.balloon.run": run };
export const kutu = "main";
export const sabitle = false;
export const ilkBekleme = 800;

const uyu = `const uyu = (ms) => new Promise((t) => setTimeout(t, ms));`;
const kutuOf = `const kutu = (el) => { const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; };`;
const bas = (el) => `(() => { const r = ${el}.getBoundingClientRect(); ${el}.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, cancelable: true, clientX: r.x + r.width / 2, clientY: r.y + 48, pointerId: 7, pointerType: "touch", isPrimary: true })); })()`;

const adimlar = [
  { etiket: "hazir", bekle: 300, js: `0` },
  { etiket: "kalkis", bekle: 0, js: `[...document.querySelectorAll("button")].find((b) => b.textContent.trim() === "Uçuşa başla").click()` },
];
sorular.forEach((q, i) => {
  // Soru gelene kadar bekler; geldiği andan son dokunuşa kadar balonların yerini 40 ms'de bir yazar; dokunuşları sırayla yapar.
  adimlar.push({
    etiket: `soru${i}`,
    bekle: 0,
    js: `(async () => { ${uyu} ${kutuOf}
      const t0 = performance.now(), dur = () => JSON.parse(localStorage.getItem("mm.balloon.run"));
      const balonlar = () => [...document.querySelectorAll("main button[aria-label^='Balon']")];
      for (let k = 0; k < 600 && !(dur().index === ${i} && !dur().resolved && balonlar().length === 4 && ![...document.querySelectorAll("main p")].some((p) => p.textContent === "Hazır mısın?")); k++) await uyu(8);
      const geldi = performance.now();
      const etiketler = balonlar().map((b) => b.getAttribute("aria-label"));
      const soru = document.querySelector("main section"), gok = soru.nextElementSibling, tepe = gok.getBoundingClientRect().y;
      const iz = [], basis = [];
      for (const { k, an } of ${JSON.stringify(dokunuslar[i])}) {
        for (;;) {
          const s = performance.now() - geldi;
          iz.push([s, balonlar().map(kutu)]);
          const r = balonlar()[k].getBoundingClientRect();
          if (an.ms !== undefined ? s >= an.ms : r.y + 48 - tepe <= an.tepe) break;
          if (s > 11000) throw new Error("balon ${i}/" + k + " zamanında gelmedi");
          await uyu(16);
        }
        const b = balonlar()[k];
        ${bas("b")};
        basis.push([performance.now() - geldi, k]);
        await uyu(60);
      }
      iz.push([performance.now() - geldi, balonlar().map(kutu)]);
      return { gecti: geldi - t0, basis, etiketler, soru: kutu(soru), gok: kutu(gok), iz };
    })()`,
  });
  // Doğru balon patladı mı; son soruda ekranda kalır (oyun 1,2 sn sonra sıradakine geçer).
  adimlar.push({
    etiket: `patla${i}`,
    bekle: i === sorular.length - 1 ? 1500 : 0,
    js: `(async () => { ${uyu}
      await uyu(200);
      if (!JSON.parse(localStorage.getItem("mm.balloon.run")).resolved) throw new Error("doğru balon patlamadı");
      return document.querySelector("main section").textContent;
    })()`,
  });
});
export { adimlar };
