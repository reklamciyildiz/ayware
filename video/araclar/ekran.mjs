// Uygulamanın gerçek ekranlarının görüntüsü, telefon boyunda (390×844 CSS piksel, 3 kat): reklamın kapanışı için.
// `bun video/araclar/ekran.mjs <çıktı klasörü> ana daily learn` (`bun run dev` açıkken; adresler / olmadan, "ana" ana sayfa). localStorage EKRAN_DEPO (JSON) ile;
// EKRAN_BOY: durum çubuğu ayrıca çizilecekse 800 (800 + 44 = 844).
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const CHROME = process.env.CHROME || ["/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "C:/Program Files/Google/Chrome/Application/chrome.exe", "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe", "/usr/bin/google-chrome"].find(existsSync);
const ADRES = process.env.OYUN_ADRESI || "http://localhost:5150";
// Adres başında / olmadan da yazılır ("daily", "games/time/play"); "ana" ana sayfa. Git Bash başında / olan bir argümanı
// Windows yoluna çevirir ("/daily" → "C:/Program Files/Git/daily"): o hâli de tanınır.
const adresOf = (a) => {
  const git = a.replaceAll("\\", "/").match(/^[A-Za-z]:\/.*?\/Git(\/.*)?$/);
  const yol = git ? git[1] || "/" : a;
  return yol === "ana" ? "/" : "/" + yol.replace(/^\/+/, "");
};
const [cikti, ...ham] = process.argv.slice(2);
const adresler = ham.map(adresOf);
if (!cikti || !adresler.length) throw new Error("kullanım: bun video/araclar/ekran.mjs <çıktı klasörü> ana daily learn …");
const depo = JSON.parse(process.env.EKRAN_DEPO || "{}");
const uyu = (ms) => new Promise((t) => setTimeout(t, ms));
mkdirSync(resolve(cikti), { recursive: true });

const gecici = mkdtempSync(join(tmpdir(), "speys-ekran-"));
const chrome = spawn(CHROME, ["--headless=new", "--hide-scrollbars", "--remote-debugging-port=0", `--user-data-dir=${join(gecici, "profil")}`, "--lang=tr", "about:blank"], { stdio: "ignore" });
try {
  const portDosyasi = join(gecici, "profil", "DevToolsActivePort");
  for (let i = 0; i < 100 && !existsSync(portDosyasi); i++) await uyu(100);
  const port = readFileSync(portDosyasi, "utf8").split("\n")[0];
  const sayfa = await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: "PUT" }).then((r) => r.json());
  const ws = new WebSocket(sayfa.webSocketDebuggerUrl);
  await new Promise((a) => ws.addEventListener("open", a, { once: true }));
  let sayac = 0;
  const bekleyen = new Map();
  ws.addEventListener("message", (e) => {
    const m = JSON.parse(e.data);
    if (m.id && bekleyen.has(m.id)) { const { tamam, hata } = bekleyen.get(m.id); bekleyen.delete(m.id); m.error ? hata(new Error(m.error.message)) : tamam(m.result); }
  });
  const cdp = (method, params = {}) => new Promise((tamam, hata) => { const id = ++sayac; bekleyen.set(id, { tamam, hata }); ws.send(JSON.stringify({ id, method, params })); });
  await cdp("Page.enable");
  await cdp("Emulation.setDeviceMetricsOverride", { width: 390, height: Number(process.env.EKRAN_BOY || 844), deviceScaleFactor: 3, mobile: true });
  await cdp("Emulation.setLocaleOverride", { locale: "tr-TR" });
  const yaz = Object.entries(depo).map(([k, d]) => `localStorage.setItem(${JSON.stringify(k)}, ${JSON.stringify(JSON.stringify(d))});`).join("");
  await cdp("Page.addScriptToEvaluateOnNewDocument", { source: `if (!sessionStorage.getItem("kayit")) { sessionStorage.setItem("kayit", "1"); ${yaz} }` });
  await cdp("Page.addScriptToEvaluateOnNewDocument", { source: `addEventListener("DOMContentLoaded", () => { const s = document.createElement("style"); s.textContent = "nextjs-portal { display: none !important; }"; document.head.append(s); });` });
  for (const adres of adresler) {
    await cdp("Page.navigate", { url: ADRES + adres });
    await uyu(3500);
    const { data } = await cdp("Page.captureScreenshot", { format: "png" });
    const ad = (adres.replace(/^\//, "").replace(/[/?=&]+/g, "-") || "ana") + ".png";
    writeFileSync(join(resolve(cikti), ad), Buffer.from(data, "base64"));
    console.log(ad);
  }
  ws.close();
} finally {
  chrome.kill();
  await uyu(300);
  rmSync(gecici, { recursive: true, force: true });
}
