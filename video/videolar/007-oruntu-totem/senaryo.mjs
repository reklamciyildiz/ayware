// Kayıt senaryosu: Örüntü Ormanı'nın Hareketli Totemler bölümü, 3. sınıf, Orta (tohum 1, 22 Aralık 2026 elle seçildi).
// Oklar her adımda dönüyor, boyutları sırayla değişiyor: yetişkini de bir an düşündürüyor. Beş görev art arda, beşi beş
// ayrı iş (tamamla, boşluğu doldur, üçünü sırala, kuralı seç, bozan taşı bul); her biri hızlı:
//   1. Sıradaki taş: parmak önce Küçük sağ'a uzanır (boyut tuzağı), Büyük sağ'ı seçer.
//   2. Boşluk: Küçük aşağı, hemen.
//   3. Üç taşı sırayla: tık tık tık.
//   4. Kural: "Yönler her adımda sola döner; boyut 2 taşta bir tekrar eder".
//   5. Bozan taş: ikisi de yukarı bakan iki taştan önce yanlışına (Küçük yukarı), sonra doğrusuna (Büyük yukarı).
// Her dokunuşun anı ve yeri yazılır; kurgu parmağı onlarla yürütür.
// `bun video/araclar/kaydet.mjs video/videolar/007-oruntu-totem` (Matemo dev açıkken, Ayware kökünden).
import { advance, begin, choose, currentTask, submit } from "../../../matemo/frontend/lib/pattern/engine.ts";
import { say, tileLabel } from "../../../matemo/frontend/lib/pattern/store.ts";

export const TOHUM = 1;
const run = begin(TOHUM, 3, 1, 3);
const gorevler = [];
for (let r = run, i = 0; i < 5; i++) {
  const t = currentTask(r);
  gorevler.push(t);
  let c = r;
  if (t.mechanic === "order" || t.mechanic === "create") for (const a of t.answer) c = choose(c, t.options.findIndex((o, k) => tileLabel(o) === tileLabel(a) && !c.selected.includes(k)));
  else if (t.mechanic === "spot") c = choose(c, t.corruptIndex);
  else if (t.mechanic === "rule") c = choose(c, t.correctRule);
  else c = choose(c, t.options.findIndex((o) => tileLabel(o) === tileLabel(t.answer[0])));
  r = advance(submit(c));
}
export const sorular = gorevler.map((t) => ({
  is: t.mechanic,
  soru: say(t.ask),
  sira: t.shown.map(tileLabel),
  secenekler: t.mechanic === "rule" ? t.ruleChoices.map(say) : t.options.map(tileLabel),
  cevap: t.mechanic === "spot" ? [t.corruptIndex] : t.mechanic === "rule" ? [t.correctRule] : t.mechanic === "order" || t.mechanic === "create" ? t.answer.map((a) => t.options.findIndex((o) => tileLabel(o) === tileLabel(a))) : [t.options.findIndex((o) => tileLabel(o) === tileLabel(t.answer[0]))],
}));

/**
 * Her görevin dokunuşları, sırayla: `k` dokunulan şey (seçenek, kural ya da sıradaki taş), `ms` görevin gelişinden
 * sonra; `kontrol: true` "Kontrol et". Parmağın düşündüğü duraklar kurguda (`dusun`).
 */
export const plan = [
  [{ k: sorular[0].cevap[0], ms: 1650 }, { kontrol: true, ms: 2150 }],
  [{ k: sorular[1].cevap[0], ms: 1150 }, { kontrol: true, ms: 1600 }],
  [...sorular[2].cevap.map((k, n) => ({ k, ms: 1100 + n * 330 })), { kontrol: true, ms: 2250 }],
  [{ k: sorular[3].cevap[0], ms: 1700 }, { kontrol: true, ms: 2150 }],
  [{ k: 1, ms: 1500 }, { kontrol: true, ms: 1950 }, { k: sorular[4].cevap[0], ms: 3050 }, { kontrol: true, ms: 3500 }],
];
/** Parmağın tereddüt ettiği seçenekler (dokunmadan): [görev, k]. */
export const dusun = [[0, sorular[0].secenekler.indexOf("Küçük sağ")], [3, 2]]; // 4.: "sağa döner" (sağ/sol karışır)
if (sorular.map((s) => s.is).join() !== "complete,place,order,rule,spot" || sorular[4].cevap[0] !== 2 || dusun[0][1] < 0) throw new Error("görevler değişmiş");

export const url = "/games/pattern/play";
export const DURUM = 47;
export const ekran = { en: 390, boy: 844 - DURUM, olcek: 1000 / 390 };
export const depo = { "mm.grade": 3, "mm.pattern.run": run };
export const kutu = "main";
export const sabitle = false;
export const ilkBekleme = 800;

const yardim = `const uyu = (ms) => new Promise((t) => setTimeout(t, ms));
  const kutu = (el) => { const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; };
  const dur = () => JSON.parse(localStorage.getItem("mm.pattern.run"));
  const bolum = () => document.querySelector("main section");
  const kontrol = () => [...bolum().querySelectorAll("button")].find((b) => b.textContent.trim() === "Kontrol et");
  const hedefler = (is) => is === "spot" ? [...bolum().querySelectorAll(".grid.justify-center button")]
    : is === "rule" ? [...bolum().querySelectorAll("button")].filter((b) => /^[ABCD]/.test(b.firstElementChild?.textContent ?? "") && b.firstElementChild.tagName === "SPAN")
    : [...bolum().querySelectorAll(".grid.grid-cols-3 > button")];`;

export const adimlar = sorular.map((q, i) => ({
  etiket: `gorev${i}`,
  bekle: 0,
  js: `(async () => { ${yardim}
    const t0 = performance.now();
    for (let k = 0; k < 600 && !(dur().index === ${i} && !dur().solved && bolum() && hedefler(${JSON.stringify(q.is)}).length === ${q.is === "spot" ? q.sira.length : q.secenekler.length}); k++) await uyu(8);
    await uyu(30);
    const geldi = performance.now();
    const ilk = { hedefler: hedefler(${JSON.stringify(q.is)}).map(kutu), kontrol: kutu(kontrol()) };
    const log = [];
    for (const d of ${JSON.stringify(plan[i])}) {
      for (;;) { if (performance.now() - geldi >= d.ms) break; await uyu(4); }
      const el = d.kontrol ? kontrol() : hedefler(${JSON.stringify(q.is)})[d.k];
      const r = kutu(el);
      el.click();
      await uyu(40);
      log.push({ ms: performance.now() - geldi - 40, kutu: r, ...(d.kontrol ? { dogru: dur().solved } : { k: d.k }) });
    }
    return { gecti: geldi - t0, ilk, log };
  })()`,
}));
// Son görevin doğrusu ekranda kalır (oyun 1,6 sn sonra geçer).
adimlar.at(-1).bekle = 1500;
