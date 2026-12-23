// Kayıt senaryosu: Zaman Kulesi'nin gerçek oyun ekranında 2. sınıf, Orta, Gizli Saatler; ilk dört saat çeyrek geçe ve
// çeyrek kala (tohum 25: 6:15, 7:45, 12:15, 12:45). Her soruda parmak önce tuzak şıkların üstünde gezinir ("düşünüyor"),
// sonra doğruya dokunur ve "Kontrol et"e basar; oyun doğru sesini çalar, açıklamayı gösterir, 1,6 sn sonra sonraki saate geçer.
// `bun video/araclar/kaydet.mjs video/videolar/003-zaman-ceyrek` (Matemo dev açıkken, Ayware kökünden).
import { begin, currentTask, check, setPick, advance } from "../../../matemo/frontend/lib/time/engine.ts";
import { say } from "../../../matemo/frontend/lib/time/store.ts";

export const TOHUM = 25;
const run = begin(TOHUM, 2, 1, 1); // 2. sınıf, Orta (çeyrekler), Gizli Saatler
const gorevler = [];
for (let r = run, i = 0; i < 4; i++, r = advance(check(setPick(r, currentTask(r).right)))) gorevler.push(currentTask(r));

/** Dört soru: saatin gösterdiği dakika, şıklar (Türkçe, ekrandaki sırayla), doğrunun sırası. */
export const sorular = gorevler.map((t) => ({ saat: t.show, siklar: t.choices.map(say), dogru: t.right }));

// Parmağın gezdiği tuzaklar, her soruda iki tane, sonra doğru şık: çocuğun (ve büyüğün) karıştırdığı saatler.
const TUZAK = [
  ["Saat yediye çeyrek var", "Saat yediyi çeyrek geçiyor"],
  ["Saat yediye çeyrek var", "Saat yediyi çeyrek geçiyor"],
  ["Saat biri çeyrek geçiyor", "Saat bire çeyrek var"],
  ["Saat on ikiye çeyrek var", "Saat on ikiyi çeyrek geçiyor"],
];
/** Her soruda parmağın durakları: şıkların sırası; sonuncusu doğru şık. */
export const duraklar = sorular.map((q, i) => {
  const yer = TUZAK[i].map((s) => q.siklar.indexOf(s));
  if (yer.some((k) => k < 0 || k === q.dogru)) throw new Error(`soru ${i}: tuzak şık yok (${q.siklar.join(" | ")})`);
  return [...yer, q.dogru];
});

export const url = "/games/time/play";
// Telefon genişliği (390 CSS piksel), keskin kare için 1000 piksele ölçekli; boy açıklama paneline yetsin diye 900.
export const ekran = { en: 390, boy: 900, olcek: 1000 / 390 };
export const depo = { "mm.grade": 2, "mm.time.run": run };
export const kutu = "main";
export const sabitle = false;
export const ilkBekleme = 800;

/** Soru ekrana geldikten sonra: şıkka dokunuş ve "Kontrol et" (kurgudaki altın çubuk bu anda biter), ms. */
export const SEC = 2300, KONTROL = 3000;

// Ekrandaki yerler (CSS piksel, pencereye göre): kurgu parmağı ve kırpmayı bunlardan çizer.
const OLC = `const kutu = (el) => { const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; };
  const bolum = document.querySelector("main section"), siklar = [...bolum.querySelectorAll(".grid button")],
    kontrol = [...bolum.querySelectorAll("button")].find((b) => b.textContent.trim() === "Kontrol et");`;
const uyu = `const uyu = (ms) => new Promise((t) => setTimeout(t, ms));`;

const adimlar = [];
sorular.forEach((q, i) => {
  // Soru ekrana gelene kadar bekler (oyunun kendi 1,6 sn'si); geldiği an `gecti` ms sonra. SEC ms sonra doğru şıkka dokunur.
  adimlar.push({
    etiket: `soru${i}`,
    bekle: KONTROL - SEC,
    js: `(async () => { ${uyu}
      const t0 = performance.now(), dur = () => JSON.parse(localStorage.getItem("mm.time.run"));
      for (let k = 0; k < 400 && !(dur().index === ${i} && !dur().solved && document.querySelector("main section .grid button")); k++) await uyu(8);
      const gecti = performance.now() - t0;
      ${OLC}
      if (siklar.map((b) => b.textContent.trim()).join("|") !== ${JSON.stringify(q.siklar.join("|"))}) throw new Error("şıklar senaryodan farklı");
      const yer = { gecti, bolum: kutu(bolum), saat: kutu(bolum.querySelector("svg")), siklar: siklar.map(kutu), kontrol: kutu(kontrol) };
      await uyu(${SEC});
      siklar[${q.dogru}].click();
      return yer;
    })()`,
  });
  // "Kontrol et": oyun doğru sesini çalar, açıklama paneli çıkar; panelin yeri kırpma için.
  adimlar.push({
    etiket: `kontrol${i}`,
    bekle: i === sorular.length - 1 ? 2600 : 0,
    js: `(async () => { ${uyu}
      [...document.querySelectorAll("main section button")].find((b) => b.textContent.trim() === "Kontrol et").click();
      await uyu(450);
      const panel = [...document.querySelectorAll("main > div > div")].find((d) => d.textContent.includes("Kapı açıldı"));
      if (!panel) throw new Error("doğru paneli çıkmadı");
      const r = panel.getBoundingClientRect(), b = document.querySelector("main section").getBoundingClientRect();
      return { panel: { x: r.x, y: r.y, w: r.width, h: r.height }, bolum: { x: b.x, y: b.y, w: b.width, h: b.height }, yazi: panel.textContent };
    })()`,
  });
});
export { adimlar };
