// Oyunun gerçek ekranını önceden yazılmış hamlelerle oynatıp videoya kaydeder. Oyundaş'ın kayıt aracından
// (`speys-oyundas/docs/sosyal/araclar/kaydet.mjs`); fark: ekran telefon boyunda ve keskin (`ekran`), sabitleme isteğe bağlı.
// Çalıştırma: `bun video/araclar/kaydet.mjs video/videolar/<id>` (`bun run dev` açıkken).
//
// Video klasöründeki `senaryo.mjs` şunları verir:
//   url        oyunun adresi ("/games/space/play")
//   ekran      (isteğe bağlı) { en, boy, olcek }: CSS piksel pencere ve piksel oranı; varsayılan 1080×1920, 1
//   depo       açılmadan önce localStorage'a yazılacaklar ({ anahtar: değer })
//   kutu       kaydedilecek öğenin CSS seçicisi; yerleşim kaymasın diye ekrana sabitlenir
//   sabitle    (isteğe bağlı) kutu yerine sabitlenecek üst öğeyi bulan JS ifadesi; `el` kutudur; false: sabitlenmez,
//              kutu olduğu yerden kırpılır (telefon ekranının tamamı gibi)
//   adimlar    [{ js, bekle, etiket? }]: sayfada çalışacak JS ve sonrasında beklenecek ms; JS'in döndürdüğü zaman.json'a yazılır
//
// Çıktı: <klasör>/kaynak/oyun.mp4 ve kaynak/zaman.json (adımların saniyesi, ses ve kurgu için).
// CHROME ve OYUN_ADRESI ortam değişkenleriyle değiştirilebilir. Bağımlılık yok: Chrome ve ffmpeg yeter.
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const CHROME = process.env.CHROME || [
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
  "/usr/bin/google-chrome",
].find(existsSync);
const ADRES = process.env.OYUN_ADRESI || "http://localhost:5150";
const uyu = (ms) => new Promise((bitti) => setTimeout(bitti, ms));

const klasor = resolve(process.argv[2] || "");
const senaryo = await import(pathToFileURL(join(klasor, "senaryo.mjs")).href);
if (!CHROME) throw new Error("Chrome bulunamadı: CHROME ortam değişkenine yolunu yaz");
const { en: EN, boy: BOY, olcek: OLCEK } = { en: 1080, boy: 1920, olcek: 1, ...senaryo.ekran };

const gecici = mkdtempSync(join(tmpdir(), "speys-kayit-"));
const kareler = join(gecici, "kareler");
mkdirSync(kareler);
const chrome = spawn(CHROME, ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--remote-debugging-port=0", `--user-data-dir=${join(gecici, "profil")}`, "--lang=tr", ...(OLCEK > 1 ? [`--force-device-scale-factor=${OLCEK}`, `--window-size=${EN},${BOY}`] : []), "about:blank"], { stdio: "ignore" });

try {
  const portDosyasi = join(gecici, "profil", "DevToolsActivePort");
  for (let i = 0; i < 100 && !existsSync(portDosyasi); i++) await uyu(100);
  const port = readFileSync(portDosyasi, "utf8").split("\n")[0];
  const sayfa = await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: "PUT" }).then((r) => r.json());
  const ws = new WebSocket(sayfa.webSocketDebuggerUrl);
  await new Promise((acildi) => ws.addEventListener("open", acildi, { once: true }));

  let sayac = 0;
  const bekleyen = new Map();
  const dinleyici = {};
  ws.addEventListener("message", (e) => {
    const m = JSON.parse(e.data);
    if (m.id && bekleyen.has(m.id)) {
      const { tamam, hata } = bekleyen.get(m.id);
      bekleyen.delete(m.id);
      if (m.error) hata(new Error(m.error.message));
      else tamam(m.result);
    } else if (m.method) dinleyici[m.method]?.(m.params);
  });
  const cdp = (method, params = {}) => new Promise((tamam, hata) => {
    const id = ++sayac;
    bekleyen.set(id, { tamam, hata });
    ws.send(JSON.stringify({ id, method, params }));
  });
  const calistir = async (expression) => {
    const r = await cdp("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  };

  await cdp("Page.enable");
  await cdp("Runtime.enable");
  await cdp("Emulation.setDeviceMetricsOverride", { width: EN, height: BOY, deviceScaleFactor: OLCEK, mobile: OLCEK > 1 });
  await cdp("Emulation.setLocaleOverride", { locale: "tr-TR" });
  const depo = Object.entries(senaryo.depo || {}).map(([k, d]) => `localStorage.setItem(${JSON.stringify(k)}, ${JSON.stringify(typeof d === "string" ? d : JSON.stringify(d))});`).join("");
  await cdp("Page.addScriptToEvaluateOnNewDocument", { source: `if (!sessionStorage.getItem("kayit")) { sessionStorage.setItem("kayit", "1"); ${depo} }` });
  // Next'in geliştirme rozeti ("1 Issue") kayda girmesin: yalnız dev sunucusunda var, telefonda yok.
  await cdp("Page.addScriptToEvaluateOnNewDocument", { source: `addEventListener("DOMContentLoaded", () => { const s = document.createElement("style"); s.textContent = "nextjs-portal { display: none !important; }"; document.head.append(s); });` });
  // Kalp atışı: ekran kaydı yalnızca boyanan karelerde gelir; olayla (sürükleme, dokunuş) değişen bir sayfada Chrome
  // kimi kayıtta saniyede birkaç kare boyuyor (22 Aralık 2026: saat ibresinin 2 saniyelik sürüklemesi 4 kare). Köşede
  // görünmez bir nokta her karede değişir, sayfa sürekli boyanır. React body'yi yeniden kurunca nokta geri eklenir.
  await cdp("Page.addScriptToEvaluateOnNewDocument", { source: `addEventListener("DOMContentLoaded", () => { const d = document.createElement("div"); d.setAttribute("aria-hidden", "true"); Object.assign(d.style, { position: "fixed", left: "0", top: "0", width: "1px", height: "1px", zIndex: "2147483647", pointerEvents: "none" }); document.body.append(d); let n = 0; (function at() { if (!d.isConnected) document.body.append(d); n ^= 1; d.style.background = n ? "rgb(0 0 0 / 0.004)" : "rgb(0 0 0 / 0.008)"; requestAnimationFrame(at); })(); });` });
  await cdp("Page.navigate", { url: ADRES + senaryo.url });

  const kutu = JSON.stringify(senaryo.kutu);
  let bulundu = false;
  for (let i = 0; i < 240 && !bulundu; i++) {
    bulundu = await calistir(`!!document.querySelector(${kutu})`).catch(() => false);
    if (!bulundu) await uyu(500); // ilk derleme uzun sürebilir
  }
  if (!bulundu) throw new Error(`${senaryo.kutu} bulunamadı; bun run dev açık mı, oyun girişsiz açılıyor mu?`);

  // Kutu sabit ve opak: düğmeler ve sonuç penceresi kayda girmesin, kırpma hep aynı yerde kalsın.
  const cerceve = await calistir(`(() => {
    const el = document.querySelector(${kutu});
    ${senaryo.sabitle === false ? "if (false)" : ""} Object.assign((${senaryo.sabitle || "el"}).style, { position: "fixed", top: "120px", left: "10px", right: "10px", width: "auto", margin: "0", zIndex: "9999", background: "#18181b" });
    const r = el.getBoundingClientRect();
    return { x: r.x, y: r.y, w: r.width, h: r.height };
  })()`);
  await uyu(600);

  const kayit = [];
  dinleyici["Page.screencastFrame"] = ({ data, metadata, sessionId }) => {
    const ad = `${String(kayit.length).padStart(6, "0")}.jpg`;
    writeFileSync(join(kareler, ad), Buffer.from(data, "base64"));
    kayit.push({ ad, t: metadata.timestamp });
    void cdp("Page.screencastFrameAck", { sessionId });
  };
  await cdp("Page.startScreencast", { format: "jpeg", quality: 95, everyNthFrame: 1, maxWidth: Math.round(EN * OLCEK), maxHeight: Math.round(BOY * OLCEK) });
  await uyu(senaryo.ilkBekleme ?? 300);

  const baslangic = Date.now() / 1000;
  const zaman = [];
  for (const adim of senaryo.adimlar) {
    const t = Number((Date.now() / 1000 - baslangic).toFixed(3));
    const deger = await calistir(adim.js);
    zaman.push({ t, etiket: adim.etiket ?? null, ...(deger === undefined ? {} : { deger }) });
    await uyu(adim.bekle);
  }
  const bitis = Date.now() / 1000;
  await cdp("Page.stopScreencast");
  if (!kayit.length) throw new Error("hiç kare gelmedi");

  // Kareler yalnızca ekran değişince geliyor: her biri bir sonrakine kadar ekranda kalıyor.
  const liste = kayit.map((k, i) => `file '${join(kareler, k.ad).replaceAll("\\", "/")}'\nduration ${Math.max(0.001, (kayit[i + 1]?.t ?? bitis) - k.t).toFixed(4)}`);
  liste.push(`file '${join(kareler, kayit.at(-1).ad).replaceAll("\\", "/")}'`);
  writeFileSync(join(gecici, "liste.txt"), liste.join("\n") + "\n");

  const cikti = join(klasor, "kaynak");
  mkdirSync(cikti, { recursive: true });
  // Kareler çoğu zaman tam ölçekte gelir ama Chrome küçültebiliyor: kırpma gerçek boya göre.
  const [genislik, yukseklik] = spawnSync("ffprobe", ["-v", "error", "-select_streams", "v", "-show_entries", "stream=width,height", "-of", "csv=p=0", join(kareler, kayit[0].ad)], { encoding: "utf8" }).stdout.trim().split(",").map(Number);
  const o = genislik / EN;
  const cift = (n) => 2 * Math.round((n * o) / 2);
  const x = cift(cerceve.x), y = cift(cerceve.y);
  // Ölçekli pencerede yuvarlama bir piksel taşırabiliyor: kırpma karenin içinde kalır.
  const k = { w: Math.min(cift(cerceve.w), 2 * Math.floor((genislik - x) / 2)), h: Math.min(cift(cerceve.h), 2 * Math.floor((yukseklik - y) / 2)), x, y };
  const fark = baslangic - kayit[0].t; // ilk kareden ilk adıma geçen süre
  const ff = spawnSync("ffmpeg", ["-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", join(gecici, "liste.txt"), "-vf", `crop=${k.w}:${k.h}:${k.x}:${k.y},fps=30,format=yuv420p`, "-c:v", "libx264", "-crf", "16", "-preset", "medium", "-t", (bitis - kayit[0].t).toFixed(3), join(cikti, "oyun.mp4")], { stdio: "inherit" });
  if (ff.status !== 0) throw new Error("ffmpeg başarısız");
  writeFileSync(join(cikti, "zaman.json"), JSON.stringify({ sure: Number((bitis - kayit[0].t).toFixed(3)), genislik: k.w, yukseklik: k.h, adimlar: zaman.map((a) => ({ ...a, t: Number((a.t + fark).toFixed(3)) })) }, null, 2) + "\n");
  console.log(`${kayit.length} kare, ${(bitis - kayit[0].t).toFixed(1)} sn, ${k.w}×${k.h} → ${join(cikti, "oyun.mp4")}`);
  ws.close();
} finally {
  chrome.kill();
  await uyu(300);
  rmSync(gecici, { recursive: true, force: true });
}
