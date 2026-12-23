// Kayıt senaryosu: Matematik Labirenti'nin Köprüler Vadisi (çarpma), Orta, kapıları eski kısa sorularla (tohum 25,
// 22 Aralık 2026 elle seçildi): yol 31 adım, dört kilitli kapı: 3 × 4, 6 × 5, 9 × 5 ve 8 × 7. Parmak okları bir insan
// gibi basar (adım başına ~0,24 sn, dönüşte biraz daha), kapıda düşünür; son kapıda 8 × 7'ye önce 63 der (9 × 7),
// sonra 56; çıkışa koşar.
// `bun video/araclar/kaydet.mjs video/videolar/009-labirent-carpim` (Matemo dev açıkken, Ayware kökünden).
import { begin, mazeOf, WIDTH } from "../../../matemo/frontend/lib/maze/engine.ts";

export const TOHUM = 25;
const run = begin(TOHUM, 3, 1);
const maze = mazeOf(run);
export const kapilar = maze.gates.map((g) => ({ soru: g.prompt.vars?.e, secenekler: g.choices, cevap: g.answer, adim: maze.route.indexOf(g.cell) }));
export const YOL = maze.route.length;
/** Son kapıda önce verilen yanlış: 9 × 7. */
export const YANLIS = "63";
if (YOL !== 31 || kapilar.map((k) => k.cevap).join() !== "12,30,45,56" || !kapilar[3].secenekler.includes(YANLIS)) throw new Error("labirent değişmiş");

const YON = { [-WIDTH]: "Yukarı", [WIDTH]: "Aşağı", [-1]: "Sol", [1]: "Sağ" };
/** Dokunuşlar, ms (oyunun başından): oklar ve kapıların cevapları. */
export const plan = [];
{
  let t = 1300, son = null;
  const dusun = [1150, 950, 1050, 1500];
  for (let i = 1; i < maze.route.length; i++) {
    const yon = YON[maze.route[i] - maze.route[i - 1]];
    t += son && son !== yon ? 330 : 235;
    plan.push({ ok: yon, ms: t });
    son = yon;
    const k = kapilar.findIndex((g) => g.adim === i);
    if (k >= 0) {
      t += dusun[k];
      if (k === 3) plan.push({ cevap: YANLIS, kapi: k, ms: t }), (t += 1050);
      plan.push({ cevap: kapilar[k].cevap, kapi: k, ms: t });
      t += 520; // pencere kapanır
      son = null;
    }
  }
}

export const url = "/games/maze/play";
export const DURUM = 47;
// Ölçek 2 (780 piksel): telefon videoda 700 piksel, fazlası gereksiz; labirent ağır boyanıyor, küçük kare kaymayı azaltır.
export const ekran = { en: 390, boy: 844 - DURUM, olcek: 2 };
export const depo = { "mm.grade": 3, "mm.maze.run": run };
export const kutu = "main";
export const sabitle = false;
export const ilkBekleme = 800;

export const adimlar = [
  {
    etiket: "oyun",
    bekle: 2200,
    js: `(async () => {
      const uyu = (ms) => new Promise((t) => setTimeout(t, ms));
      const kutu = (el) => { const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; };
      const dur = () => JSON.parse(localStorage.getItem("mm.maze.run"));
      const dugme = (ad) => [...document.querySelectorAll("button")].find((b) => (b.getAttribute("aria-label") || b.textContent).trim() === ad);
      for (let k = 0; k < 600 && !dugme("Sağ"); k++) await uyu(8);
      await uyu(30);
      const t0 = performance.now();
      const harita = document.querySelector("main [role=img], main svg, main .grid");
      const log = [];
      // Sayfa geç boyarsa (makine yüklü) sıradaki dokunuşlar da o kadar kayar: aralar korunur, parmak ekranın önüne geçmez.
      const boya = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      let kayma = 0;
      for (const d of ${JSON.stringify(plan)}) {
        for (;;) { if (performance.now() - t0 >= d.ms + kayma) break; await uyu(3); }
        const ad = d.ok ?? d.cevap;
        let el = dugme(ad);
        for (let k = 0; !el && k < 200; k++) { await uyu(5); el = dugme(ad); }
        if (!el) throw new Error("düğme yok: " + ad);
        const r = kutu(el), once = dur(), basildi = performance.now() - t0;
        el.click();
        await boya();
        const boyandi = performance.now() - t0;
        kayma = Math.max(kayma, boyandi - d.ms - 60);
        const sonra = dur() ?? { ...once, completed: true }; // bitince oyun kaydı siler
        log.push({ ms: basildi, boyandi, ad, kutu: r, hucre: sonra.cell, kapi: sonra.pending, yanlis: sonra.errors > once.errors, bitti: sonra.completed });
      }
      return { log, harita: harita && kutu(harita) };
    })()`,
  },
];
