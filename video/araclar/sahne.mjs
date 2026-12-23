// Reklamların ortak sahnesi: bir videonun `kurgu.mjs`'i kendi zamanlarını ve ölçülerini verir, görünüş buradan gelir.
// Biçim (10 Aralık 2026, HyperFrames'in dikey video ve hareket kurallarıyla):
//   - 1080×1920; her yazı ve oyun 168–1330 px bandında (üstünü uygulamanın çubuğu, altını açıklama ve düğmeler kaplar).
//   - İlk kare kancadır: yazı ve oyun ekranda, siyah ya da logo yok.
//   - Yazı Nunito (Türkçe harfleriyle, `ortak/fonts`), tek vurgu kelimesi altın. Başlık oturunca kıpırdamaz; her soruda
//     başka bir girişle gelir (kelime kelime netleşme, satırın netleşmesi, griden beyaza).
//   - Süre ve ilerleme tek göstergede: soru başına bir parça; etkin parça 3 saniyede boşalır, son saniyede mercana döner,
//     doğru cevapta yeniden dolar.
//   - Oyun gerçek kayıttır, yuvarlak köşeli bir kartta. Kamera kartın içindeki sarmalayıcıdadır (zamanlı videoda değil).
//   - Parmak 👆 dokunulacak şeyin üstüne gider; tıklama halkası yok (oyunun kendi tepkisi yeter).
//   - Kapanış: oyun kartı küçülüp yeni sahneye taşınır (sebepli geçiş), marka, cümle, Google Play çevresinde kurulur.
//   - Zemin düz renk ve yerel parıltı: koyu zeminde tam ekran doğrusal gradyan H.264'te bantlanır.
//   - Sesler oyunun kendi dosyaları (`matemo/frontend/public/sounds`); müzik paylaşırken eklenir.
import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ORTAK = join(dirname(fileURLToPath(import.meta.url)), "ortak");
const KOK = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
export const f = (n) => Number(n).toFixed(3);

/**
 * Videonun renkleri. Varsayılan koyu zemin içindir; açık zeminli bir video (oyunun kendi renginde) `tema()` ile kendi
 * renklerini verir, kanca, süre, kapanış ve belge bunları kullanır (22 Aralık 2026: "arka plan renkleri oyuna göre").
 */
const T = { yazi: "#ffffff", ust: "#a9c6ee", vurgu: "#ffd888", soluk: "#5f7398", dolu: "#ffd888", uyari: "#ff7a6b", bos: "rgb(255 255 255 / 0.18)", rozet: "rgb(255 255 255 / 0.14)", rozetYazi: "#e4f1ff" };
export function tema(t) {
  Object.assign(T, t);
  return T;
}

/** Ortak dosyaları video klasörüne koyar: font, uygulamanın simgesi, oyunun istenen sesleri. */
export function kur(klasor, sesler) {
  mkdirSync(join(klasor, "assets", "fonts"), { recursive: true });
  mkdirSync(join(klasor, "sesler"), { recursive: true });
  for (const ad of ["nunito-latin.woff2", "nunito-latin-ext.woff2"]) copyFileSync(join(ORTAK, "fonts", ad), join(klasor, "assets", "fonts", ad));
  copyFileSync(join(ORTAK, "ikon.webp"), join(klasor, "assets", "ikon.webp"));
  for (const ad of sesler) copyFileSync(join(KOK, "matemo", "frontend", "public", "sounds", `${ad}.wav`), join(klasor, "sesler", `${ad}.wav`));
}

export function ff(args) {
  const r = spawnSync("ffmpeg", ["-v", "error", "-y", ...args], { maxBuffer: 1 << 26 });
  if (r.status !== 0) throw new Error(`ffmpeg: ${r.stderr}`);
  return r.stdout;
}
/** Bir görüntünün (ya da videonun `t` saniyesindeki karenin) bir noktasının rengi, "#rrggbb". */
export function renk(dosya, x, y, t) {
  const b = ff([...(t === undefined ? [] : ["-ss", String(t)]), "-i", dosya, "-frames:v", "1", "-vf", `crop=2:2:${2 * Math.floor(x / 2)}:${2 * Math.floor(y / 2)}`, "-f", "rawvideo", "-pix_fmt", "rgb24", "-"]);
  return `#${[...b.subarray(0, 3)].map((c) => c.toString(16).padStart(2, "0")).join("")}`;
}
/** Koyu mu açık mı: üstündeki yazı beyaz mı koyu mu olmalı (WCAG göreli parlaklığı). */
export function acik(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.18;
}
const cift = (n) => 2 * Math.round(n / 2);
/** Kaydı kırpıp kartın boyuna getirir (lanczos, keskin); kartın son karesini de dondurulmuş görüntü olarak yazar. */
export function kirp({ girdi, cikti, x, y, w, h, en, boy, donuk, donukT }) {
  ff(["-i", girdi, "-vf", `crop=${cift(w)}:${cift(h)}:${Math.round(x)}:${Math.round(y)},scale=${en}:${boy}:flags=lanczos,format=yuv420p`, "-c:v", "libx264", "-crf", "12", "-preset", "slow", "-an", cikti]);
  if (donuk) ff(["-ss", String(donukT), "-i", cikti, "-frames:v", "1", "-q:v", "1", donuk]);
}

// ─── yazı ───────────────────────────────────────────────────────────────────────────────────────────────────────────
const FONT = `
  /* Nunito (Google Fonts, OFL), Türkçe harfleriyle; yuvarlak ve sıcak, uygulamanın simgesindeki yazı gibi. */
  @font-face { font-family: "Marka"; font-weight: 600 1000; src: url("assets/fonts/nunito-latin.woff2") format("woff2");
    unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD; }
  @font-face { font-family: "Marka"; font-weight: 600 1000; src: url("assets/fonts/nunito-latin-ext.woff2") format("woff2");
    unicode-range: U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF; }`;

/** "Sen <em>3 saniyede</em> bulur musun?" → kelime kelime span (vurgu korunur, emoji bir kelime). */
const kelimeler = (yazi) =>
  yazi
    .split(/(<br\s*\/?>)/)
    .map((parca) => {
      if (/^<br/.test(parca)) return "<br />";
      const out = [];
      let em = false;
      for (const k of parca.split(/(<\/?em>|\s+)/).filter(Boolean)) {
        if (k === "<em>") em = true;
        else if (k === "</em>") em = false;
        else if (/^\s+$/.test(k)) out.push(" ");
        else out.push(`<span class="k${em ? " vurgu" : ""}">${k}</span>`);
      }
      return out.join("");
    })
    .join("");

/**
 * Kanca: sorunun üstündeki büyük yazı. `giris`: "kelime" (kelimeler bulanıktan netleşir, 67 ms arayla), "satir" (satır
 * bir kerede netleşir), "renk" (kelimeler griden beyaza), "yok" (ilk kare: zaten ekranda). Çıkışı kısa bir bulanıklaşma.
 */
export function kanca(id, yazi, bas, bit, giris) {
  const html = `  <div id="${id}" class="clip kanca" data-start="${f(bas)}" data-duration="${f(bit - bas)}" data-track-index="2"><div id="${id}-y" class="kanca-y">${kelimeler(yazi)}</div></div>`;
  const tw = [];
  const k = `#${id} .k`;
  if (giris === "kelime") tw.push(`  tl.fromTo("${k}", { opacity: 0, filter: "blur(6px)" }, { opacity: 1, filter: "blur(0px)", duration: 0.14, stagger: 0.067, ease: "power2.out" }, ${f(bas)});`);
  if (giris === "satir") tw.push(`  tl.fromTo("#${id}-y", { opacity: 0, filter: "blur(8px)" }, { opacity: 1, filter: "blur(0px)", duration: 0.2, ease: "power2.out" }, ${f(bas)});`);
  if (giris === "renk") tw.push(`  tl.fromTo("${k}", { color: "${T.soluk}" }, { color: (i, el) => (el.classList.contains("vurgu") ? "${T.vurgu}" : "${T.yazi}"), duration: 0.1, stagger: 0.085, ease: "none" }, ${f(bas)});`);
  tw.push(`  tl.to("#${id}-y", { opacity: 0, filter: "blur(8px)", duration: 0.16, ease: "power2.in" }, ${f(bit - 0.17)});`);
  return { html, tw };
}

// ─── süre ve ilerleme ────────────────────────────────────────────────────────────────────────────────────────────────
/** Soru başına bir parça; `parcalar[i] = [bas, dokunus, dogru?, durdur?]`: dokunuşta boşalmış olur, doğrunun anında
 * (verilmezse dokunuşta) yeniden dolar; `durdur` verilirse o anda yarı boş kalır. */
export function cubuk({ x, y, en, parcalar, bit }) {
  const ara = 10, w = (en - ara * (parcalar.length - 1)) / parcalar.length;
  const html = `  <div id="cubuk" class="clip" data-start="0" data-duration="${f(bit)}" data-track-index="3">\n${parcalar
    .map((_, i) => `    <div class="parca" style="left:${f(x + i * (w + ara))}px;top:${y}px;width:${f(w)}px"><div id="p${i}" class="parca-ic"></div></div>`)
    .join("\n")}\n  </div>`;
  const tw = parcalar.flatMap(([bas, dokun, dogru = dokun + 0.04, durdur], i) => durdur !== undefined ? [
    // Durdurulan parça (cevabı izleyene bırakılan soru): `durdur`'da boşalırken kalır, yeniden dolmaz.
    `  tl.set("#p${i}", { scaleX: 1, backgroundColor: "${T.dolu}" }, ${f(bas)});`,
    `  tl.to("#p${i}", { scaleX: ${f(1 - (durdur - bas) / (dokun - bas))}, duration: ${f(durdur - bas)}, ease: "none" }, ${f(bas)});`,
    ...(dokun - 1 < durdur ? [`  tl.to("#p${i}", { backgroundColor: "${T.uyari}", duration: 0.25, ease: "power1.inOut" }, ${f(Math.max(bas, dokun - 1))});`] : []),
  ] : [
    `  tl.set("#p${i}", { scaleX: 1, backgroundColor: "${T.dolu}" }, ${f(bas)});`,
    `  tl.to("#p${i}", { scaleX: 0, duration: ${f(dokun - bas)}, ease: "none" }, ${f(bas)});`,
    `  tl.to("#p${i}", { backgroundColor: "${T.uyari}", duration: 0.25, ease: "power1.inOut" }, ${f(Math.max(bas, dokun - 1))});`,
    // Doğru: parça altınla yeniden dolar.
    `  tl.to("#p${i}", { scaleX: 1, backgroundColor: "${T.dolu}", duration: 0.32, ease: "expo.out" }, ${f(dogru)});`,
  ]);
  return { html, tw, css: `  .parca { position: absolute; height: 12px; border-radius: 6px; background: ${T.bos}; overflow: hidden; }
  .parca-ic { width: 100%; height: 100%; border-radius: 6px; background: ${T.dolu}; transform-origin: 0 50%; transform: scaleX(0); }` };
}

// ─── parmak ─────────────────────────────────────────────────────────────────────────────────────────────────────────
/** 👆; `uc` emojinin içinde parmak ucunun yeri. Noktalar videodaki pikseller, parmağın ucu oraya gelir. */
export function parmak({ boy = 190, uc = [0.42, 0.04] } = {}) {
  const tw = [];
  const kutu = ([x, y]) => [x - boy * uc[0], y - boy * uc[1]];
  return {
    tw,
    css: `  #el { position: absolute; inset: 0; z-index: 6; overflow: hidden; }
  #el-y { position: absolute; left: 0; top: 0; display: block; width: ${boy}px; height: ${boy}px; font-size: ${boy}px; line-height: 1; text-align: center; transform-origin: ${uc[0] * 100}% ${uc[1] * 100}%; filter: drop-shadow(0 16px 24px rgb(0 0 0 / 0.35)); }`,
    /** Ekranın dışından (sağ alttan) bir noktaya: uzun kuyruklu varış. */
    gir(nokta, t, sure = 0.5) {
      const [x, y] = kutu(nokta);
      tw.push(`  tl.fromTo("#el-y", { x: 1180, y: 2050, rotation: -24 }, { x: ${f(x)}, y: ${f(y)}, rotation: -10, duration: ${f(sure)}, ease: "expo.out" }, ${f(t)});`);
    },
    git(nokta, t, sure, ease = "power2.inOut") {
      const [x, y] = kutu(nokta);
      tw.push(`  tl.to("#el-y", { x: ${f(x)}, y: ${f(y)}, duration: ${f(sure)}, ease: "${ease}" }, ${f(t)});`);
    },
    /** Hareket eden bir şeyi izler: [[t, nokta], …] sırayla, sabit hızla. */
    izle(yol) {
      for (let k = 1; k < yol.length; k++) {
        const [x, y] = kutu(yol[k][1]);
        tw.push(`  tl.to("#el-y", { x: ${f(x)}, y: ${f(y)}, duration: ${f(yol[k][0] - yol[k - 1][0])}, ease: "none" }, ${f(yol[k - 1][0])});`);
      }
    },
    bas(t) {
      tw.push(`  tl.to("#el-y", { scale: 0.9, duration: 0.07, ease: "power2.out" }, ${f(t - 0.07)});`);
      tw.push(`  tl.to("#el-y", { scale: 1, duration: 0.16, ease: "power2.out" }, ${f(t + 0.02)});`);
    },
    /** Basılı tutulan dokunuş (sürükleme): `t`'de iner, `birak`'a kadar basılı kalır. */
    tut(nokta, t) {
      const [, y] = kutu(nokta);
      tw.push(`  tl.to("#el-y", { y: ${f(y)}, scale: 0.92, rotation: -12, duration: 0.1, ease: "power2.out" }, ${f(t - 0.1)});`);
    },
    /** Parmak kalkar: ekrandan biraz uzaklaşır, büyür. */
    birak(nokta, t) {
      const [, y] = kutu(nokta);
      tw.push(`  tl.to("#el-y", { y: ${f(y + 26)}, scale: 1, rotation: -8, duration: 0.14, ease: "power2.out" }, ${f(t)});`);
    },
    /** Çıkış: girişten kısa, hızlanarak. */
    cik(t, sure = 0.3) {
      tw.push(`  tl.to("#el-y", { x: 1180, y: 2050, rotation: -24, duration: ${f(sure)}, ease: "power3.in" }, ${f(t)});`);
    },
  };
}

// ─── kapanış ─────────────────────────────────────────────────────────────────────────────────────────────────────────
const PLAY = `<svg viewBox="30 336.7 120.9 129.2"><path fill="#FFD400" d="M119.2,421.2c15.3-8.4,27-14.8,28-15.3c3.2-1.7,6.5-6.2,0-9.7c-2.1-1.1-13.4-7.3-28-15.3l-20.1,20.2L119.2,421.2z"/><path fill="#FF3333" d="M99.1,401.1l-64.2,64.7c1.5,0.2,3.2-0.2,5.2-1.3c4.2-2.3,48.8-26.7,79.1-43.3L99.1,401.1L99.1,401.1z"/><path fill="#48FF48" d="M99.1,401.1l20.1-20.2c0,0-74.6-40.7-79.1-43.1c-1.7-1-3.6-1.3-5.3-1L99.1,401.1z"/><path fill="#3BCCFF" d="M99.1,401.1l-64.3-64.3c-2.6,0.6-4.8,2.9-4.8,7.6c0,7.5,0,107.5,0,113.8c0,4.3,1.7,7.4,4.9,7.7L99.1,401.1z"/></svg>`;
const DURUM = `<svg viewBox="0 0 64 12"><rect x="0" y="7" width="3" height="5" rx="1" fill="currentColor"/><rect x="5" y="5" width="3" height="7" rx="1" fill="currentColor"/><rect x="10" y="3" width="3" height="9" rx="1" fill="currentColor"/><rect x="15" y="0" width="3" height="12" rx="1" fill="currentColor"/><path d="M30 3.5a9 9 0 0 1 12 0l-1.6 1.7a6.6 6.6 0 0 0-8.8 0zM32.8 6.6a5 5 0 0 1 6.4 0L36 10z" fill="currentColor"/><rect x="47" y="1" width="14" height="10" rx="3" fill="none" stroke="currentColor" stroke-opacity=".5"/><rect x="49" y="3" width="10" height="6" rx="1.5" fill="currentColor"/><rect x="62" y="4" width="1.5" height="4" rx=".7" fill="currentColor" fill-opacity=".5"/></svg>`;

/**
 * Kapanış: `t`'de oyun kartı küçülüp aşağı iner (bulanıklık hareketin ortasında 6 px), yanlarından uygulamanın iki
 * gerçek ekranı açılır; üstte simge ve ad, cümle, Google Play. `kart`: kartın yeri ve boyu; `ekranlar`: [[ekran, renk], …].
 */
export function kapanis({ t, bit, cumle, kart, ekranlar, zemin, olcek = 0.56 }) {
  const hedefY = 1050; // kartın yeni merkezi
  const dy = hedefY - (kart.y + kart.boy / 2);
  const tel = (yan, [ekran, renk], i) =>
    `    <div id="tel-${yan}" class="tel" style="left:${yan === "sol" ? 92 : 1080 - 92 - 300}px"><div class="tel-ekran"><div class="durum" data-layout-ignore style="background:${renk};color:${acik(renk) ? "#111" : "#fff"}"><span>9:41</span>${DURUM}</div><img src="assets/ekranlar/${ekran}.png" alt="" /></div></div>`;
  const html = `  <div id="son" class="clip" data-start="${f(t)}" data-duration="${f(bit - t)}" data-track-index="7">
${ekranlar.map((e, i) => tel(i === 0 ? "sol" : "sag", e, i)).join("\n")}
    <div id="marka"><div id="ikon"><img src="assets/ikon.webp" alt="" /></div><div><div id="ad">${kelimeler("Matematik Macerası")}</div><div id="rozetler"><span class="rozet">Reklamsız</span><span class="rozet">1-8. sınıf</span></div></div></div>
    <div id="cumle">${kelimeler(cumle)}</div>
    <div id="play-k"><div id="play">${PLAY}<div><small>Hemen indir</small><b>Google Play</b></div></div></div>
  </div>`;
  const tw = [
    // Kart taşınır: küçülür ve iner; hareketin en hızlı yerinde bulanık.
    `  tl.to("#kart", { scale: ${olcek}, y: ${f(dy)}, duration: 0.6, ease: "power3.inOut" }, ${f(t)});`,
    `  tl.to("#kart", { filter: "blur(6px)", duration: 0.3, ease: "power2.in" }, ${f(t)});`,
    `  tl.to("#kart", { filter: "blur(0px)", duration: 0.3, ease: "power2.out" }, ${f(t + 0.3)});`,
    `  tl.to("#parilti", { opacity: 0.55, duration: 0.6, ease: "power2.inOut" }, ${f(t)});`,
    `  tl.fromTo("#tel-sol", { x: 210, y: 70, rotation: 0, opacity: 0 }, { x: 0, y: 0, rotation: -8, opacity: 1, duration: 0.7, ease: "expo.out" }, ${f(t + 0.38)});`,
    `  tl.fromTo("#tel-sag", { x: -210, y: 70, rotation: 0, opacity: 0 }, { x: 0, y: 0, rotation: 8, opacity: 1, duration: 0.7, ease: "expo.out" }, ${f(t + 0.38)});`,
    `  tl.fromTo("#ikon", { scale: 0.6, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.5, ease: "back.out(1.4)" }, ${f(t + 0.3)});`,
    `  tl.fromTo("#ad .k", { opacity: 0, filter: "blur(6px)" }, { opacity: 1, filter: "blur(0px)", duration: 0.14, stagger: 0.08, ease: "power2.out" }, ${f(t + 0.38)});`,
    `  tl.fromTo(".rozet", { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.3, stagger: 0.07, ease: "expo.out" }, ${f(t + 0.55)});`,
    `  tl.fromTo("#cumle .k", { opacity: 0, filter: "blur(6px)" }, { opacity: 1, filter: "blur(0px)", duration: 0.15, stagger: 0.075, ease: "power2.out" }, ${f(t + 0.6)});`,
    `  tl.fromTo("#play", { scale: 0.86, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.45, ease: "back.out(1.4)" }, ${f(t + 1.05)});`,
  ];
  const css = `
  #son { position: absolute; inset: 0; z-index: 4; color: ${T.yazi}; }
  #marka { position: absolute; left: 0; right: 0; top: 196px; display: flex; align-items: center; justify-content: center; gap: 26px; }
  #ikon { width: 120px; height: 120px; border-radius: 28px; overflow: hidden; flex: none; box-shadow: 0 12px 40px rgb(0 0 0 / 0.4); }
  #ikon img { width: 100%; height: 100%; object-fit: cover; display: block; }
  #ad { font-size: 56px; font-weight: 1000; letter-spacing: -0.5px; line-height: 1.05; }
  #rozetler { display: flex; gap: 10px; margin-top: 10px; }
  .rozet { font-size: 28px; font-weight: 800; padding: 4px 16px; border-radius: 999px; background: ${T.rozet}; color: ${T.rozetYazi}; }
  #cumle { position: absolute; left: 70px; right: 70px; top: 372px; text-align: center; font-size: 86px; font-weight: 1000; line-height: 1.02; letter-spacing: -1.5px; text-wrap: balance; }
  #play-k { position: absolute; left: 0; right: 0; top: 590px; display: flex; justify-content: center; }
  #play { color: #fff; height: 118px; display: flex; white-space: nowrap; align-items: center; gap: 22px; padding: 0 40px; border-radius: 30px; background: #111114; border: 2px solid #2a2a30; box-shadow: 0 16px 44px rgb(0 0 0 / 0.45); }
  #play svg { width: 54px; height: 58px; flex: none; }
  #play small { display: block; font-size: 28px; font-weight: 700; color: rgb(255 255 255 / 0.6); line-height: 1.1; }
  #play b { display: block; font-size: 44px; font-weight: 900; line-height: 1.1; }
  /* Uygulamanın gerçek ekranları, telefon oranında (390×844), kartın iki yanında; alt kenarları dekor bandına iner. */
  .tel { position: absolute; top: 790px; width: 300px; height: 650px; padding: 8px; border-radius: 46px; background: #0a0d16; box-shadow: 0 30px 70px rgb(0 0 0 / 0.55), 0 0 0 2px rgb(255 255 255 / 0.08); }
  .tel-ekran { width: 100%; height: 100%; border-radius: 39px; overflow: hidden; display: flex; flex-direction: column; background: ${zemin}; }
  .durum { height: 33px; flex: none; display: flex; align-items: center; justify-content: space-between; padding: 5px 26px 0 30px; font-size: 14px; font-weight: 800; }
  .durum svg { height: 11px; }
  .tel-ekran img { width: 100%; flex: 1; min-height: 0; object-fit: cover; object-position: top; display: block; }`;
  return { html, tw, css };
}

/** Telefonun çerçevesi, durum çubuğu ve ev çizgisi (`belge` → `kart.telefon`). */
function telefonCss(kart) {
  const { durum, kenar, renk } = kart.telefon;
  const en = kart.en + 2 * kenar, boy = kart.boy + durum + 2 * kenar;
  const r = Math.round(kart.en * 0.135); // iPhone'un köşesi, ekran genişliğine oranla
  return `  /* Oyun: gerçek oranlı bir telefonun ekranında. Kamera ekranın içinde, video kameranın içinde. */
  #kart { position: absolute; left: ${kart.x - kenar}px; top: ${kart.y - durum - kenar}px; width: ${en}px; height: ${boy}px; z-index: 5; transform-origin: 50% 50%;
    border-radius: ${r + kenar}px; background: #0a0d16; box-shadow: 0 40px 100px rgb(0 0 0 / 0.55), 0 0 0 2px rgb(255 255 255 / 0.1); }
  #maske { position: absolute; inset: ${kenar}px; border-radius: ${r}px; overflow: hidden; background: ${renk}; }
  #durum { position: absolute; left: 0; right: 0; top: 0; height: ${durum}px; z-index: 2; display: flex; align-items: center; justify-content: space-between;
    padding: ${Math.round(durum * 0.12)}px ${Math.round(r * 0.75)}px 0 ${Math.round(r * 0.85)}px; background: ${renk}; color: ${acik(renk) ? "#111" : "#fff"};
    font-size: ${Math.round(durum * 0.36)}px; font-weight: 800; }
  #durum svg { height: ${Math.round(durum * 0.27)}px; }
  #ada { position: absolute; left: 50%; top: ${Math.round(durum * 0.2)}px; width: ${Math.round(kart.en * 0.32)}px; height: ${Math.round(durum * 0.6)}px; margin-left: ${-Math.round(kart.en * 0.16)}px; border-radius: 999px; background: #000; }
  #ev { position: absolute; left: 50%; bottom: ${Math.round(durum * 0.14)}px; width: ${Math.round(kart.en * 0.34)}px; height: ${Math.max(5, Math.round(durum * 0.09))}px; margin-left: ${-Math.round(kart.en * 0.17)}px; border-radius: 999px; background: rgb(255 255 255 / 0.85); z-index: 2; }
  #kamera { position: absolute; left: 0; right: 0; top: ${durum}px; height: ${kart.boy}px; overflow: hidden; }`;
}

/**
 * Telefonun videodaki yeri: uygulamanın kaydı (`z`, bütün ekran, durum çubuğu hariç) `en` piksel genişlikte, dış üst
 * kenarı `ust`'te. `yer(cx, cy)`: kayıttaki CSS noktası → videodaki nokta.
 */
export function telefonYeri({ z, durum = 47, en = 700, ust = 322, kenar = 12 }) {
  const K = z.genislik / 390, S = en / 390;
  const BOY = 2 * Math.round((S * z.yukseklik) / K / 2), D = Math.round(S * durum);
  const X = (1080 - en) / 2, Y = ust + kenar + D;
  return { K, S, EN: en, BOY, D, KENAR: kenar, X, Y, UST: ust, DIS: BOY + D + 2 * kenar, yer: (cx, cy) => [X + cx * S, Y + cy * S] };
}

// ─── belge ───────────────────────────────────────────────────────────────────────────────────────────────────────────
/**
 * Bütün sayfa. `kart`: { x, y, en, boy, icerik?, video, mediaStart, sure, donuk }; kamera `#kamera`'yı, kapanış `#kart`'ı
 * oynatır. `icerik`: videonun boyu, kartın penceresinden uzunsa (kamera aşağı kayarak gösterir); verilmezse `boy`.
 * `zemin`: düz renk; `parilti`: kartın arkasındaki yerel ışığın rengi.
 * `kart.telefon`: { durum, kenar, renk }: oyun kart değil, gerçek oranlı bir telefonun ekranı (22 Aralık 2026, Selim:
 * "telefon şeklinde bir şeyde olmalıydı"). `x, y, en, boy` uygulamanın kayıttaki alanı; üstünde `durum` piksel durum
 * çubuğu (saat, Dynamic Island, pil; zemini `renk`), çevresinde `kenar` piksel çerçeve, altta ev çizgisi.
 */
export function belge({ baslik, toplam, zemin, parilti, kart, govde, tw, css, sesler }) {
  return `<!doctype html>
<html lang="tr" data-resolution="portrait">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=1080, height=1920" />
<title>${baslik}</title>
<script src="https://cdn.jsdelivr.net/npm/gsap@3.14.2/dist/gsap.min.js"></script>
<style>${FONT}
  * { margin: 0; padding: 0; box-sizing: border-box; }
  html, body { width: 1080px; height: 1920px; overflow: hidden; background: ${zemin}; }
  #root { position: relative; width: 1080px; height: 1920px; overflow: hidden; font-family: "Marka", sans-serif; color: ${T.yazi}; }
  #zemin { position: absolute; inset: 0; background: ${zemin}; }
  /* Kartın arkasında oyunun renginde yumuşak bir ışık; film boyunca çok yavaş kayar. */
  #parilti { position: absolute; left: -240px; top: 240px; width: 1560px; height: 1400px; opacity: 0.38;
    background: radial-gradient(closest-side, ${parilti} 0%, transparent 100%); }
  #ust { position: absolute; left: 70px; right: 70px; top: 190px; text-align: center; font-size: 30px; font-weight: 900; letter-spacing: 3px; color: ${T.ust}; z-index: 3; }
  .kanca { position: absolute; left: 60px; right: 60px; top: 232px; height: 100px; display: flex; align-items: center; justify-content: center; z-index: 3; }
  .kanca-y { text-align: center; font-size: 58px; font-weight: 1000; line-height: 1.04; letter-spacing: -0.8px; text-wrap: balance; }
  .k { display: inline-block; }
  .vurgu { color: ${T.vurgu}; }
${kart.telefon ? telefonCss(kart) : `  /* Oyun: telefon ekranı gibi bir kart. Kamera kartın içinde, video kameranın içinde. */
  #kart { position: absolute; left: ${kart.x}px; top: ${kart.y}px; width: ${kart.en}px; height: ${kart.boy}px; z-index: 5; transform-origin: 50% 50%; }
  #maske { position: absolute; inset: 0; border-radius: 44px; overflow: hidden; background: #000;
    box-shadow: 0 40px 100px rgb(0 0 0 / 0.5), 0 0 0 2px rgb(255 255 255 / 0.12); }
  #kamera { position: absolute; inset: 0; transform-origin: 50% 50%; }`}
  #kamera img, #kamera video { position: absolute; left: 0; top: 0; width: ${kart.en}px; height: ${kart.icerik ?? kart.boy}px; display: block; }
${css}
</style>
</head>
<body>
<div id="root" data-composition-id="main" data-start="0" data-duration="${f(toplam)}" data-width="1080" data-height="1920">
  <div id="zemin"></div>
  <div id="parilti"></div>
  <div id="kart"><div id="maske">${kart.telefon ? `<div id="durum" data-layout-ignore><span>9:41</span><i id="ada"></i>${DURUM}</div><i id="ev" data-layout-ignore></i>` : ""}<div id="kamera">
    <img id="donuk" src="${kart.donuk}" alt="" />
    <video id="oyun" class="clip" src="${kart.video}" muted playsinline data-start="0" data-media-start="${f(kart.mediaStart)}" data-duration="${f(kart.sure)}" data-track-index="0"></video>
  </div></div></div>
${govde}
${sesler.join("\n")}
</div>
<script>
  window.__timelines = window.__timelines || {};
  const tl = gsap.timeline({ paused: true });
  tl.fromTo("#parilti", { x: -60 }, { x: 60, duration: ${f(toplam)}, ease: "none" }, 0);
${tw.join("\n")}
  window.__timelines["main"] = tl;
</script>
</body>
</html>
`;
}

/** Bir ses: her tür kendi izinde. */
export const ses = (id, ad, t, sure, hacim = 1, iz = 10) =>
  `  <audio id="${id}" src="sesler/${ad}.wav" data-start="${f(t)}" data-duration="${sure}" data-volume="${hacim}" data-track-index="${iz}"></audio>`;
