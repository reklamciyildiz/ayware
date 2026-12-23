// Kayıt senaryosu: Zaman Kulesi'nin Saat Atölyesi, 4. sınıf, Orta (tohum 1, 22 Aralık 2026 elle seçildi). İlk görev
// veliye tanıdık: "45 dakika ders, 20 dakika teneffüs, 40 dakika ders; başlangıç 12:30, hepsi bittiğinde saat kaç?"
//   1. Parmak yelkovanı tutup 13:55'e çevirir (teneffüsü unutan cevap), sayfayı kaydırır, "Kontrol et": yanlış.
//   2. Yelkovanı 20 dakika daha çevirir; 12'yi geçerken akrep de 2'ye kayar (14:15), "Kontrol et": doğru, açıklama.
//   3. Oyun ikinci göreve geçer (14:40'ta başlayan 35 + 10 + 30 dakika): kare izleyene bırakılır.
// Sürükleme gerçek: saatin kendi pointer olaylarıyla, yelkovanın ucundan tutup çember boyunca; her olayın yeri ve anı
// yazılır, kurgu parmağı onlarla yürütür.
// `bun video/araclar/kaydet.mjs video/videolar/006-okul-kacta-biter` (Matemo dev açıkken, Ayware kökünden).
import { advance, begin, check, currentTask, explanation, initialMinute, setCursor } from "../../../matemo/frontend/lib/time/engine.ts";
import { say } from "../../../matemo/frontend/lib/time/store.ts";

export const TOHUM = 1;
const run = begin(TOHUM, 4, 1, 0);
const gorevler = [];
for (let r = run, i = 0; i < 2; i++, r = advance(check(setCursor(r, currentTask(r).answer)))) gorevler.push(currentTask(r));
export const sorular = gorevler.map((t) => ({ soru: say(t.ask), baslangic: say(t.target), cevap: t.answer, ilk: initialMinute(t), aciklama: say(explanation(t)) }));
/** Teneffüsü unutan cevap: 12:30 + 45 + 40. */
export const YANLIS = 13 * 60 + 55;
if (sorular[0].cevap !== 14 * 60 + 15 || sorular[0].ilk !== 13 * 60 + 5) throw new Error("ilk görev değişmiş");

export const url = "/games/time/play";
export const DURUM = 47;
export const ekran = { en: 390, boy: 844 - DURUM, olcek: 1000 / 390 };
export const depo = { "mm.grade": 4, "mm.time.run": run };
export const kutu = "main";
export const sabitle = false;
export const ilkBekleme = 800;

/** Kaydırma: sayfanın sonuna kadar (~270 CSS piksel); "Kontrol et" ve altındaki uyarı ekranda, saat de. */
export const KAYDIR = "son";

const yardim = `const uyu = (ms) => new Promise((t) => setTimeout(t, ms));
  const kutu = (el) => { const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; };
  const saat = () => document.querySelector("main svg[role=img]");
  const kontrol = () => [...document.querySelectorAll("main button")].find((b) => b.textContent.trim() === "Kontrol et");
  const ease = (u) => (u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2);`;

/**
 * Yelkovanı `bas` dakikasından `son` dakikasına çevirir, `ms` sürede (yavaş başlar, hızlanır, yavaşlar). Yelkovanın
 * ucundan (yüzün 64 birimi) tutar; parmak çember boyunca biraz içe dışa kayar, insan eli gibi.
 */
const surukle = (bas, son, ms) => `(async () => { ${yardim}
  Element.prototype.setPointerCapture = () => {};
  const s = saat(), b = s.getBoundingClientRect(), cx = b.x + b.width / 2, cy = b.y + b.height / 2, birim = b.width / 200;
  const nokta = (dk, r) => { const a = ((dk * 6 - 90) * Math.PI) / 180; return [cx + Math.cos(a) * r * birim, cy + Math.sin(a) * r * birim]; };
  const olay = (tur, [x, y]) => s.dispatchEvent(new PointerEvent(tur, { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: 7, pointerType: "touch", isPrimary: true, buttons: tur === "pointerup" ? 0 : 1 }));
  const t0 = performance.now(), iz = [];
  let p = nokta(${bas}, 64);
  olay("pointerdown", p); iz.push([0, ...p]);
  for (;;) {
    await uyu(16);
    const u = Math.min(1, (performance.now() - t0) / ${ms});
    p = nokta(${bas} + (${son} - ${bas}) * ease(u), 64 + 4 * Math.sin(u * Math.PI * 1.6));
    olay("pointermove", p); iz.push([performance.now() - t0, ...p]);
    if (u >= 1) break;
  }
  await uyu(90);
  olay("pointerup", p); iz.push([performance.now() - t0, ...p]);
  await uyu(260);
  const yazi = s.getAttribute("aria-label");
  return { iz, saat: { x: b.x, y: b.y, w: b.width, h: b.height }, yazi, imlec: JSON.parse(localStorage.getItem("mm.time.run")).cursor };
})()`;

/** Sayfayı sonuna kadar kaydırır, parmakla iter gibi (`ms`). */
const kaydir = (ms) => `(async () => { ${yardim}
  const y0 = scrollY, dy = document.documentElement.scrollHeight - innerHeight - y0, t0 = performance.now();
  if (dy < 200) throw new Error("sayfa yalnız " + dy + " piksel kayıyor");
  for (;;) { const u = Math.min(1, (performance.now() - t0) / ${ms}); scrollTo(0, y0 + dy * (1 - (1 - u) ** 3)); if (u >= 1) break; await uyu(16); }
  return { y: scrollY, dy, kontrol: kutu(kontrol()) };
})()`;

const bas = `(async () => { ${yardim}
  const k = kontrol(), r = kutu(k); k.click(); await uyu(150);
  const run = JSON.parse(localStorage.getItem("mm.time.run"));
  return { kontrol: r, dogru: run.solved };
})()`;

export const adimlar = [
  {
    etiket: "hazir",
    bekle: 3000, // izleyen soruyu okur; parmak başlangıç saatinde
    js: `(async () => { ${yardim}
      for (let k = 0; k < 400 && !saat(); k++) await uyu(10);
      await uyu(350);
      const h = document.querySelector("main section h2"), p = h.nextElementSibling;
      return { soru: kutu(h), baslangic: kutu(p), saat: kutu(saat()), kontrol: kutu(kontrol()) };
    })()`,
  },
  { etiket: "surukle0", bekle: 250, js: surukle(sorular[0].ilk, YANLIS, 1800) },
  { etiket: "kaydir0", bekle: 350, js: kaydir(420) },
  { etiket: "kontrol0", bekle: 1250, js: bas },
  { etiket: "surukle1", bekle: 350, js: surukle(YANLIS, sorular[0].cevap, 1000) },
  { etiket: "kontrol1", bekle: 0, js: bas },
  {
    // Oyun 1,6 sn sonra ikinci göreve geçer ve sayfayı başa alır.
    etiket: "sonraki",
    bekle: 3200,
    js: `(async () => { ${yardim}
      for (let k = 0; k < 400 && JSON.parse(localStorage.getItem("mm.time.run")).index !== 1; k++) await uyu(10);
      const h = document.querySelector("main section h2");
      return { soru: kutu(h), yazi: h.textContent, y: scrollY };
    })()`,
  },
];
