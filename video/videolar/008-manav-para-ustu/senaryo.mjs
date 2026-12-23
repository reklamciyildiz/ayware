// Kayıt senaryosu: Pazar Simülatörü'nün Güneşli Manav'ı, 2. sınıf, Orta (tohum 1, 22 Aralık 2026 elle seçildi). Bir
// alışverişin üç kararı, veliye tanıdık bir hesap:
//   1. Liste: 1 kg patates, 1 kg limon, 2 kg portakal. Parmak tezgâhtan ekler (portakala iki kez), sayfayı iter,
//      patatesi ekler, "Kasaya git".
//   2. Toplam: 11 + 20 + 2 × 14. Önce 45'e basar (portakalın 2 kilosu unutuldu): yanlış; sonra 59.
//   3. Para üstü: 100 TL verildi; 41.
// Her dokunuşun anı ve yeri yazılır; kurgu parmağı onlarla yürütür.
// `bun video/araclar/kaydet.mjs video/videolar/008-manav-para-ustu` (Matemo dev açıkken, Ayware kökünden).
import { begin, sceneOfRun } from "../../../matemo/frontend/lib/market/engine.ts";

export const TOHUM = 1;
const run = begin(TOHUM, 0, 1, 2);
const sahne = sceneOfRun(run);
const tl = (k) => `${k / 100} TL`;
export const ALISVERIS = {
  liste: sahne.needed.map((l) => ({ urun: sahne.shelf[l.product].item, kg: l.quantity, fiyat: sahne.shelf[l.product].price / 100 })),
  toplam: sahne.total / 100,
  toplamSik: sahne.totalChoices.map((k) => k / 100),
  verilen: sahne.paid / 100,
  ustu: (sahne.paid - sahne.total) / 100,
  ustuSik: sahne.changeChoices.map((k) => k / 100),
};
/** Toplamda önce basılan yanlış: portakalın 2 kilosu unutulunca. */
export const UNUTULAN = 11 + 20 + 14;
if (ALISVERIS.liste.map((l) => `${l.urun}${l.kg}`).join() !== "potato1,lemon1,orange2" || ALISVERIS.toplam !== 59 || ALISVERIS.ustu !== 41 || !ALISVERIS.toplamSik.includes(UNUTULAN)) throw new Error("alışveriş değişmiş");

export const url = "/games/market/play";
export const DURUM = 47;
export const ekran = { en: 390, boy: 844 - DURUM, olcek: 1000 / 390 };
export const depo = { "mm.grade": 2, "mm.market.run": run };
export const kutu = "main";
export const sabitle = false;
export const ilkBekleme = 800;

/**
 * Üç kararın dokunuşları: `dugme` düğmenin adı (aria-label ya da yazısı), `ms` kararın ekrana gelişinden sonra;
 * `kaydir` sayfayı o kadar CSS piksel iter (parmakla, 380 ms).
 */
export const plan = [
  [
    { dugme: "Portakal bir artır", ms: 1500 },
    { dugme: "Portakal bir artır", ms: 1830 },
    { dugme: "Limon bir artır", ms: 2450 },
    { kaydir: 160, ms: 3000 },
    { dugme: "Patates bir artır", ms: 3800 },
    { dugme: "Kasaya git", ms: 4450 },
  ],
  [
    { dugme: tl(UNUTULAN * 100), ms: 2300 },
    { dugme: tl(sahne.total), ms: 3750 },
  ],
  [{ dugme: tl(sahne.paid - sahne.total), ms: 2500 }],
];
const asama = ["shop", "total", "change"];

const yardim = `const uyu = (ms) => new Promise((t) => setTimeout(t, ms));
  const kutu = (el) => { const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; };
  const dur = () => JSON.parse(localStorage.getItem("mm.market.run"));
  const dugme = (ad) => [...document.querySelectorAll("main button")].find((b) => (b.getAttribute("aria-label") || b.textContent).trim() === ad);
  const dugmeler = () => [...document.querySelectorAll("main button")].filter((b) => b.getBoundingClientRect().width > 0).map((b) => [(b.getAttribute("aria-label") || b.textContent).trim(), kutu(b)]);`;

export const adimlar = plan.map((p, i) => ({
  etiket: `karar${i}`,
  bekle: i === plan.length - 1 ? 1600 : 0,
  js: `(async () => { ${yardim}
    const t0 = performance.now();
    for (let k = 0; k < 600 && !(dur().phase === ${JSON.stringify(asama[i])} && dugme(${JSON.stringify(p.find((d) => d.dugme).dugme)})); k++) await uyu(8);
    await uyu(30);
    const geldi = performance.now();
    const ilk = dugmeler(), log = [];
    for (const d of ${JSON.stringify(p)}) {
      for (;;) { if (performance.now() - geldi >= d.ms) break; await uyu(4); }
      if (d.kaydir) {
        const y0 = scrollY, a = performance.now();
        for (;;) { const u = Math.min(1, (performance.now() - a) / 380); scrollTo(0, y0 + d.kaydir * (1 - (1 - u) ** 3)); if (u >= 1) break; await uyu(16); }
        log.push({ ms: a - geldi, kaydir: scrollY - y0 });
        continue;
      }
      const el = dugme(d.dugme), r = kutu(el), once = dur().errors;
      el.click();
      await uyu(40);
      log.push({ ms: performance.now() - geldi - 40, dugme: d.dugme, kutu: r, yanlis: dur().errors > once });
    }
    return { gecti: geldi - t0, ilk, log, y: scrollY };
  })()`,
}));
