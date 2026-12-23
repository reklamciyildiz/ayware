// Kayıt senaryosu: Balon Patlatma'nın gerçek oyun ekranında 3. sınıf, Gökkuşağı Zirvesi (dört işlem karışık), Orta,
// Keşif temposu (Rüzgâr Yarışı'nda üstteki balonlar 3 saniyede gökyüzünden taşıyor); ilk dört soru (tohum 3: 651 + 80, 77 − 19, 4 × 17, 48 ÷ 8). Her soruda parmak önce
// yükselen yanlış balonları izler ("düşünüyor"), sonra doğru balona dokunur; oyun balonu patlatır, sonucu ve yolunu yazar,
// 1,2 sn sonra yeni dalga aşağıdan gelir. Balonlar yükseldiği için yerleri soru boyunca ölçülür (kurgu parmağı onlarla yürütür).
// `bun video/araclar/kaydet.mjs video/videolar/002-balon-dort-islem` (Matemo dev açıkken, Ayware kökünden).
import { begin, choose, next, question } from "../../../matemo/frontend/lib/balloon/engine.ts";

export const TOHUM = 3;
const run = begin(TOHUM, "rainbow", 1, "relaxed", 3);
const sorular = [];
for (let r = run, i = 0; i < 4; i++, r = next(choose(r, question(r).answer))) {
  const q = question(r);
  sorular.push({ a: q.a, b: q.b, islem: q.operation, cevap: q.answer, balonlar: q.choices });
}
export { sorular };

/** Her soruda parmağın izlediği balonlar (sırası): iki yanlış, sonra doğru. En yakın yanlışlar: çocuğun kaydığı yer. */
export const duraklar = sorular.map((q) => {
  const dogru = q.balonlar.indexOf(q.cevap);
  const yanlis = q.balonlar.map((_, k) => k).filter((k) => k !== dogru).sort((x, y) => Math.abs(q.balonlar[x] - q.cevap) - Math.abs(q.balonlar[y] - q.cevap));
  return [yanlis[0], yanlis[1], dogru];
});

export const url = "/games/balloon/play";
// Telefon genişliği, 3 kat keskin. Boy: başlık, soru şeridi ve gökyüzü; kurgu başlığı dışarıda bırakır ve şerit ile
// gökyüzünü 2 katla gösterir (oyunun 14 px'lik açıklaması videoda 28 px: telefonda okunan en küçük yazı).
export const ekran = { en: 390, boy: 528, olcek: 3 };
export const depo = { "mm.grade": 3, "mm.balloon.run": run };
export const kutu = "main";
export const sabitle = false;
export const ilkBekleme = 800;

/** Soru ekrana geldikten sonra doğru balona dokunuş (kurgudaki altın çubuk bu anda biter), ms. */
export const DOKUN = 3000;

const uyu = `const uyu = (ms) => new Promise((t) => setTimeout(t, ms));`;
const kutuOf = `const kutu = (el) => { const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; };`;

const adimlar = [
  { etiket: "hazir", bekle: 300, js: `0` },
  { etiket: "kalkis", bekle: 0, js: `[...document.querySelectorAll("button")].find((b) => b.textContent.trim() === "Uçuşa başla").click()` },
];
sorular.forEach((q, i) => {
  // Soru gelene kadar bekler; geldiği andan dokunuşa kadar balonların yerini 40 ms'de bir yazar; sonra doğru balona basar.
  adimlar.push({
    etiket: `soru${i}`,
    bekle: 0,
    js: `(async () => { ${uyu} ${kutuOf}
      const t0 = performance.now(), dur = () => JSON.parse(localStorage.getItem("mm.balloon.run"));
      const balonlar = () => [...document.querySelectorAll("main button[aria-label^='Balon']")];
      for (let k = 0; k < 500 && !(dur().index === ${i} && !dur().resolved && balonlar().length === 4 && ![...document.querySelectorAll("main p")].some((p) => p.textContent === "Hazır mısın?")); k++) await uyu(8);
      const geldi = performance.now();
      const etiketler = balonlar().map((b) => b.getAttribute("aria-label"));
      const soru = document.querySelector("main section"), gok = soru.nextElementSibling;
      const iz = [];
      while (performance.now() - geldi < ${DOKUN}) { iz.push([performance.now() - geldi, balonlar().map(kutu)]); await uyu(40); }
      const hedef = balonlar()[${q.balonlar.indexOf(q.cevap)}], r = hedef.getBoundingClientRect();
      iz.push([performance.now() - geldi, balonlar().map(kutu)]);
      hedef.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, cancelable: true, clientX: r.x + r.width / 2, clientY: r.y + 48, pointerId: 7, pointerType: "touch", isPrimary: true }));
      return { gecti: geldi - t0, bastı: performance.now() - geldi, etiketler, soru: kutu(soru), gok: kutu(gok), iz };
    })()`,
  });
  // Balon patlar, sonuç ve yolu yazılır; yazının yeri kırpma için. Son soruda ekranda kalır.
  adimlar.push({
    etiket: `patla${i}`,
    bekle: i === sorular.length - 1 ? 2300 : 0,
    js: `(async () => { ${uyu}
      await uyu(250);
      const s = document.querySelector("main section");
      if (!JSON.parse(localStorage.getItem("mm.balloon.run")).resolved) throw new Error("doğru balon patlamadı");
      const r = s.getBoundingClientRect();
      return { yazi: s.textContent, soru: { x: r.x, y: r.y, w: r.width, h: r.height } };
    })()`,
  });
});
export { adimlar };
