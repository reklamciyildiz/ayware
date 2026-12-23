#!/usr/bin/env python3
"""Matemo's store listing page (store-listing.html), laid out like Semt's (apps/speys-semt/magaza/magaza-girisi.py).

The texts live in this file; after a change: python3 store/store-listing.py → store/store-listing.html. Every field
shows its length and limit (red when over) and has a Copy button. The App Review note is read from app-review-notes.md.
The app is Turkish only, so the listing is too.
"""
from html import escape
from pathlib import Path
import re

HERE = Path(__file__).parent

# ---------- Texts ----------

NAME = "Matematik Macerası - Matemo"
SUBTITLE = "1-8. sınıf matematik oyunları"
PROMO = "Matematik artık bir macera! Oyna, keşfet ve sınıfına uygun görevlerle öğren: matematik oyunları, adım adım dersler ve her gün yeni bir patika."
# Words of the name and subtitle are not repeated (Apple searches them already)
KEYWORDS = "toplama,çıkarma,çarpım tablosu,bölme,kesir,geometri,saat,ilkokul,ortaokul,ödev,çocuk,eğitim"
PLAY_SHORT = "1-8. sınıf için matematik oyunları ve adım adım dersler. Reklamsız."

INTRO = (
    "Matematik artık bir macera! Matematik Macerası'nda çocuklar oyun oynayarak, keşfederek ve sınıflarına uygun görevlerle matematik öğrenir. 1. sınıftan 8. sınıfa, yeni öğretim programına göre.\n\n"
    "Toplama ve çıkarmadan kesirlere, saatten geometriye ve problem çözmeye: her konu kendi oyununda. Oyunları bitir, yıldız topla, karakterini seç ve kendi macerana çık."
)
# (heading, text). App Store takes plain text; Play shows the headings bold.
SECTIONS = [
    ("MATEMATİK OYUNLARI",
     "Her oyun başka bir beceriyi çalıştırır:\n"
     "• Dört İşlem: toplama, çıkarma, çarpma ve bölme\n"
     "• Balon Patlatma: doğru cevabın balonunu patlat\n"
     "• Uzay Macerası: soruları çözerek galaksiler arasında uç\n"
     "• Sayı Avı: ipuçlarını izle, sayıların peşine düş\n"
     "• Orman Keşfi: ormanın bulmacalarını çözerek ilerle\n"
     "• Matematik Labirenti: kapılardaki soruları çözüp çıkışı bul\n"
     "• Geometri Kalesi: şekilleri, simetriyi ve ölçmeyi keşfet\n"
     "• Kesir Kristalleri: kesirleri görerek ve dokunarak öğren\n"
     "• Zaman Kulesi: saat, takvim ve zaman hesabı\n"
     "• Örüntü Ormanı: sayı ve şekil örüntülerinin kuralını bul\n"
     "• Pazar Simülatörü: alışveriş, para üstü ve günlük hayat problemleri"),
    ("SINIFINA UYGUN",
     "Her çocuk aynı hızda öğrenmez. Sorular çocuğun sınıfına ve okulda gördüğü konulara göre gelir; her oyunda Temel, Orta ve Zor seviyeler var. İpuçları ve çözümler takılan çocuğa yol gösterir. Seviyeleri bitiren sonsuz turda kendi rekorunu dener."),
    ("ADIM ADIM DERSLER",
     "Öğren bölümünde konular kısa derslerle anlatılır: çözümlü örnek, kavram sorusu ve alıştırma. İpucu ve sesli anlatım yardım eder. Yanlış cevaptan sonra benzer bir soruyla yeniden denenir, öğrenilen konu zamanı gelince tekrar edilir."),
    ("HER GÜN YENİ BİR PATİKA",
     "Bugünün patikası her gün oyunlardan ve derslerden kısa bir yol çizer. Durakları bitir, sandığı aç. Akşam gelen küçük hatırlatma patikayı unutturmaz."),
    ("KENDİ MACERANI OLUŞTUR",
     "• Oyunlardan yıldız topla\n"
     "• Yıldızlarla yeni karakterler ve görünüşler aç\n"
     "• Bütün yıldızlarını topladığın oyunda altın tiki kazan"),
    ("EBEVEYNLER İÇİN",
     "• Reklam yok, sohbet yok\n"
     "• Hesap isteğe bağlı: hesapsız da oynanır, ilerleme cihazda kalır\n"
     "• Hesabı büyük açar; yıldızlar, dersler ve Premium öteki cihazlarda da gelir\n"
     "• Satın alma ekranı büyüklere sorulan bir sorunun arkasında\n"
     "• İnternet olmadan da oynanır"),
    ("PREMIUM",
     "Ücretsiz sürümde bütün oyunların Temel seviyesi, Pazar'ın ilk üç dükkânı ve her sınıfta başlangıç dersleri açıktır. Premium ile:\n"
     "• Orta ve Zor seviyeler\n"
     "• Bütün dersler\n"
     "• Pazar'ın bütün dükkânları, mağaza turu ve Kendi Tezgâhın\n"
     "• Matematik Labirenti'nde günlük tur sınırı yok\n"
     "• Bütün karakterler ve uygulama ikonları\n"
     "• Her gün hediye yıldız"),
]
# Store by store: how the subscription renews and where it is managed (App Store rule 3.1.2 wants it in the description)
SUBSCRIPTION = {
    "apple": "Premium aylık, yıllık ya da tek seferlik ömür boyu alınabilir. Aylık ve yıllık abonelik, dönem bitmeden en az 24 saat önce iptal edilmezse kendiliğinden yenilenir. Ödeme Apple hesabından alınır; abonelik Ayarlar'daki Apple hesabından yönetilir ve iptal edilir.\n\n"
             "Gizlilik politikası: https://speys.app/matemo/privacy\n"
             "Kullanım koşulları: https://www.apple.com/legal/internet-services/itunes/dev/stdeula/",
    "play": "Premium aylık, yıllık ya da tek seferlik ömür boyu alınabilir. Aylık ve yıllık abonelik, dönemi bitmeden iptal edilmezse kendiliğinden yenilenir; Google Play › Abonelikler'den yönetilir ve iptal edilir.",
}


def description(store: str) -> str:
    parts = [INTRO]
    for head, text in SECTIONS:
        parts.append((f"<b>{head}</b>" if store == "play" else head) + "\n" + text)
    parts.append(SUBSCRIPTION[store])
    return "\n\n".join(parts)


# ---------- Page parts ----------

def copy(v: str) -> str:
    return f'<button class="cp" data-v="{escape(v)}">Kopyala</button>'


def lim(v: str, limit: int) -> str:
    return f'<span class="lim{" over" if len(v) > limit else ""}">{len(v)}/{limit}</span>'


def field(label: str, v: str, limit: int, mono: bool = False) -> str:
    return (f'<div class="row"><div class="lab">{label}{lim(v, limit)}</div>'
            f'<div class="val{" mono" if mono else ""}">{escape(v)}</div>{copy(v)}</div>')


def long(label: str, v: str, limit: int) -> str:
    return f'<div class="long"><div class="lh"><span>{label}</span>{lim(v, limit)}{copy(v)}</div><pre>{escape(v)}</pre></div>'


def table(rows: list) -> str:
    return "<table>" + "".join(f"<tr><th>{a}</th><td>{b}</td></tr>" for a, b in rows) + "</table>"


def review_note() -> str:
    md = (HERE / "app-review-notes.md").read_text(encoding="utf-8")
    m = re.search(r"```\n(.*?)```", md, re.S)
    return m.group(1).strip() if m else ""


# ---------- Sections ----------

# Apple's App Privacy list, in its order: (group, [(item, collected, note)])
PRIVACY = [
    ("Contact Info", [("Name", True, "Hesabın adı (Google / Apple / Speys'ten) ve çocuğun profilde yazdığı ad ya da takma ad, hesap açılınca senkronla"),
                      ("Email Address", True, "Hesabın e-postası (giriş). Apple ile girişte gizli e-posta da olabilir"),
                      ("Phone Number", False, ""), ("Physical Address", False, ""), ("Other User Contact Info", False, "")]),
    ("Health & Fitness", [("Health", False, ""), ("Fitness", False, "")]),
    ("Financial Info", [("Payment Info", False, "Ödemeyi Apple işler, kart bilgisi bize gelmez"), ("Credit Info", False, ""), ("Other Financial Info", False, "")]),
    ("Location", [("Precise Location", False, "Konum kullanılmıyor"), ("Coarse Location", False, "")]),
    ("Sensitive Info", [("Sensitive Info", False, "")]),
    ("Contacts", [("Contacts", False, "")]),
    ("User Content", [("Emails or Text Messages", False, "Sohbet yok"), ("Photos or Videos", False, ""), ("Audio Data", False, "Sesli anlatım cihazın sesi, kayıt yok"),
                      ("Gameplay Content", True, "Senkronlanan ilerleme: yıldızlar, oyun kayıtları ve rekorlar, dersler, karakterler, sınıf"),
                      ("Customer Support", False, ""), ("Other User Content", False, "")]),
    ("Browsing History", [("Browsing History", False, "")]),
    ("Search History", [("Search History", False, "Ders araması cihazda, gönderilmez")]),
    ("Identifiers", [("User ID", True, "Speys hesap kimliği"),
                     ("Device ID", False, "Reklam kimliği yok. Premium kodu (cihaz kimliği gönderen tek şey) iOS'ta yok; gelirse ✓")]),
    ("Purchases", [("Purchases", True, "Premium hesaba bağlanır, öteki cihazda da açık olsun diye (ne alındığı ve ne zamana kadar)")]),
    ("Usage Data", [("Product Interaction", False, "Analiz aracı yok"), ("Advertising Data", False, "Reklam yok"), ("Other Usage Data", False, "")]),
    ("Diagnostics", [("Crash Data", False, "Hata raporu servisi yok"), ("Performance Data", False, ""), ("Other Diagnostic Data", False, "")]),
    ("Surroundings", [("Environment Scanning", False, "")]),
    ("Body", [("Hands", False, ""), ("Head", False, "")]),
    ("Other Data", [("Other Data", False, "OTA isteğinde yalnız uygulama adı, platform ve sürüm: kişiyle eşleşmiyor")]),
]


def privacy() -> str:
    rows = []
    for group, items in PRIVACY:
        for name, on, note in items:
            mark = '<b style="color:var(--brand)">✓</b>' if on else '<span style="color:var(--muted)">—</span>'
            rows.append((f"{mark}&nbsp; {escape(name if name == group else f'{group} → {name}')}", escape(note)))
    return table(rows)


def apple() -> str:
    note = review_note()
    return (
        '<section id="apple" class="on"><h2>App Store Connect</h2><p class="hint">Her alanın yanında karakter sayısı ve sınırı; kırmızıysa sınır aşılmış.</p>'
        + "<h3>App ID (Apple Developer)</h3>"
        + table([("Tür", "Explicit"), ("Bundle ID", "<code>com.yigit033.matematikmacarasi</code> (Android'inkiyle aynı; karar Selim ve Yiğit'te)"),
                 ("Description", "Matemo"), ("Yetkiler (Capabilities)", "<b>In-App Purchase</b>. Başka bir şey işaretlenmez (hatırlatma yerel bildirim, push değil).")])
        + "<h3>Uygulama bilgileri</h3>"
        + field("Ad", NAME, 30) + field("Alt başlık", SUBTITLE, 30)
        + '<p class="hint">Ad mağazada başkasınınsa: “Matemo: Matematik Macerası”. Telefondaki ikonun altında “Matematik Macerası” kalır (<code>CFBundleDisplayName</code>).</p>'
        + "<h3>Kategori</h3>"
        + table([("Primary", "<b>Education</b>"),
                 ("Secondary", "<b>Games › Educational</b>"),
                 ("Kids (Made for Kids)", "Öneri: açık, yaş bandı <b>6-8</b> (bant tek seçilir: 5 ve altı, 6-8, 9-11). Kuralları kalıcı: reklam ve üçüncü taraf analiz yok, dışarı çıkan her bağlantı ve satın alma veli kapısının arkasında. Karar Selim'de."),
                 ("İçerik hakları (Content Rights)", "“Does your app contain, show, or access third-party content?” → <b>No</b> (karakter, ses ve müziklerin lisansı Yiğit'le doğrulanınca; lisanslı varsa Yes + onay).")])
        + "<h3>App Privacy (Gizlilik formu)</h3>"
        + '<p class="hint">App Store Connect → App Privacy → Get Started. “Do you or your third-party partners collect data from this app?” → <b>Yes</b> (isteğe bağlı hesap ve senkron yüzünden). ✓ olanları işaretle, — olanları boş bırak. İşaretlenen her biri için: Purpose → <b>App Functionality</b> · Linked to the user → <b>Yes</b> · Used for tracking → <b>No</b>. Veri yalnız hesap açılınca gider; hesapsız oynayanın hiçbir şeyi gitmez, ama Apple isteğe bağlı toplamayı da toplanıyor sayar. Hesap yayına çıkmadan gönderilirse cevap <b>No</b> (Data Not Collected).</p>'
        + privacy()
        + '<p class="hint">Privacy Policy URL: https://speys.app/matemo/privacy</p>'
        + "<h3>Age Rating (Yaş formu)</h3>"
        + '<p class="hint">App Information → Age Rating → Edit. Listede olmayan her soru: None / No.</p>'
        + table([("Parental Controls / Age Assurance", "No / No (veli kapısı yalnız satın almanın önünde, yaş doğrulaması değil)"),
                 ("Unrestricted Web Access", "No"),
                 ("User-Generated Content", "No"),
                 ("Messaging and Chat", "No"),
                 ("Advertising", "No"),
                 ("Violence, Sexual Content, Profanity, Horror, Mature Themes, Alcohol / Tobacco / Drugs", "None (Uzay'da meteor vurmak çizgi film şiddeti sayılmaz; sayılırsa “Cartoon or Fantasy Violence: Infrequent”, sonuç yine 4+)"),
                 ("Medical / Health or Wellness", "None"),
                 ("Gambling / Simulated Gambling / Contests / Loot Boxes", "None / No (günün patikasındaki sandık parayla açılmıyor, rastgele ödül satılmıyor)"),
                 ("Made for Kids", "Kids kategorisi seçilirse bant burada: 6-8"),
                 ("Beklenen sonuç", "<b>4+</b>")])
        + "<h3>Uygulama içi satın almalar</h3>"
        + '<p class="hint">Kimlikler Play\'dekilerle aynı ad, <code>lib/billing.ts</code> iki mağazada aynı adla sorsun. Fiyatlar Selim girer. İlk gönderimde ürünler sürümle birlikte incelemeye eklenir; her birine inceleme için satın alma ekranının görüntüsü.</p>'
        + table([("Ömür boyu Premium", "Non-Consumable · <code>matematik_macerasi_premium</code> · görünen ad “Matemo Premium”"),
                 ("Aylık Premium", "Auto-Renewable, grup “Premium” · <code>matematik_macerasi_premium_monthly</code> · “Aylık”"),
                 ("Yıllık Premium", "Auto-Renewable, grup “Premium” · <code>matematik_macerasi_premium_yearly</code> · “Yıllık”"),
                 ("Aile Paylaşımı", "Açılabilir: ömür boyu alan velinin öteki çocuğu da açık bulur")])
        + '<h3>Promosyon metni</h3><p class="hint">İncelemeye girmeden değiştirilebilir: kampanya ya da yeni oyun duyurusu.</p>'
        + field("TR", PROMO, 170)
        + '<h3>Anahtar kelimeler</h3><p class="hint">Virgülle, boşluksuz. Ad ve alt başlıktaki kelimeler tekrar yazılmaz.</p>'
        + field("TR", KEYWORDS, 100, mono=True)
        + '<h3>Açıklama</h3><p class="hint">Düz yazı; kalın, bağlantı, HTML yok. İlk üç satır “daha fazla”dan önce görünür.</p>'
        + long("TR", description("apple"), 4000)
        + "<h3>Adresler</h3>"
        + table([("Destek", "https://speys.app/matemo/support (e-posta selim@speys.app ve sık sorulanlar)"), ("Pazarlama", "https://speys.app/matemo"),
                 ("Gizlilik politikası", "https://speys.app/matemo/privacy"), ("Telif", "2026 Ayware Technologies"),
                 ("SKU", "matemo-ios")])
        + "<h3>Görseller</h3>"
        + table([("iPhone", "1206×2622 JPG, 6 adet (<code>app-store-iphone-&lt;n&gt;.jpg</code>); Connect 6,9\" isterse 1320×2868"),
                 ("iPad", "2064×2752 JPG, 6 adet (<code>app-store-ipad-&lt;n&gt;.jpg</code>)"),
                 ("Üretmek", '<code>sh store/store-images.sh</code> → <code>~/Downloads/matematik-store-images/tr/</code>'),
                 ("İkon", "1024×1024, köşesiz, alfasız PNG: <code>store/icon-1024.png</code> (kaşif ve köpeği)")])
        + '<h3>App Review Information</h3><p class="hint">Sign-in required: <b>kapalı</b> (hesap isteğe bağlı, her şey hesapsız açık). Senkronu görmek isterlerse diye inceleme hesabı yine verilir: <code>demo@speys.app</code> ve şifresi (şifre bu sayfaya yazılmaz). Notes aşağıda.</p>'
        + long("Notes", note, 4000)
        + "</section>"
    )


def play() -> str:
    return (
        '<section id="play"><h2>Google Play Console</h2><p class="hint">Bugünkü Play metninin düzeltilmiş hâli: 11 oyun (Orman Keşfi eksikti), oyunlar uygulamadaki adlarıyla, 1-8. sınıf, uygulamada olmayan istatistik ekranı yok. İki mağaza aynı şeyi söylesin.</p>'
        + "<h3>Mağaza girişi</h3>"
        + field("Ad", "Matematik Macerası", 30) + field("Kısa açıklama", PLAY_SHORT, 80)
        + '<h3>Tam açıklama</h3><p class="hint">Play bölüm başlıklarındaki &lt;b&gt;’yi kalın gösterir.</p>'
        + long("TR", description("play"), 4000)
        + "</section>"
    )


def common() -> str:
    return (
        '<section id="common"><h2>Ortak bilgiler</h2>'
        + table([("Paket kimliği", "<code>com.yigit033.matematikmacarasi</code> (Android'de değişmez; iOS'ta karar)"),
                 ("Sürüm", "2.0.7 (<code>package.json</code>)"),
                 ("Geliştirici", "Ayware Technologies (Play'de). Apple hesabı kimin: karar"),
                 ("Cihazlar", "iPhone ve iPad: iPad ekran görüntüsü de zorunlu"),
                 ("Gizlilik politikası", '<a href="https://speys.app/matemo/privacy">speys.app/matemo/privacy</a> (metni <code>frontend/locales/privacy.ts</code>)'),
                 ("Tanıtım", '<a href="https://speys.app/matemo">speys.app/matemo</a>'),
                 ("Diller", "Türkçe"),
                 ("Fiyat", "Ücretsiz; uygulama içi satın alma var (Premium)"),
                 ("Hesap", "İsteğe bağlı (Google, Apple, Speys ile giriş; arkada Speys hesabı), büyüğün kapısının arkasında; hesapsız oynamak hep açık")])
        + "</section>"
    )


def todo() -> str:
    items = [
        "<b>Premium kodu iOS'ta gizlenir</b> (kural 3.1.1): uygulama dışı kodla özellik açılamaz. Okul ve hediye için Apple'ın Offer Codes'u.",
        "<b>Satın alma Apple'dan</b> (<code>lib/billing.ts</code>): Play'in tek abonelik + iki plan düzeni Apple'da iki ayrı ürün. <code>premium.terms</code> Google Play diyor; iOS'ta Apple hesabı. Satın alma ekranında planın adı, süresi, fiyatı, gizlilik ve kullanım koşulları bağlantısı (kural 3.1.2).",
        "<b>Gizlilik metni</b> (<code>locales/privacy.ts</code>) “hesap yok, hiçbir şey cihazdan çıkmaz” diyor: hesap gelmeden önce güncellenir (neler senkronlanır, nerede durur, nasıl silinir) ve iOS satırları eklenir. Play'in Veri güvenliği formu da aynı cevaplara geçer.",
        "<b>Hesap için App Store kuralları</b>: Google ile giriş varsa Apple ile giriş de (4.8); hesap uygulamanın içinden silinebilmeli (5.1.1(v); Semt'teki gibi Speys'in silme sayfası uygulama içi tarayıcıda olur); hesabı büyük açar, giriş veli kapısının arkasında (Kids, 1.3 ve 5.1.4).",
        "<b>Veli kapısı</b> (doğum yılı): Kids'te dışarı açılan her bağlantıdan önce de şart (kural 1.3). Apple yetersiz bulursa büyüğün bileceği bir soruya döner.",
        "<b>Şifreleme beyanı</b>: <code>ITSAppUsesNonExemptEncryption = NO</code> (<code>Info.plist</code>).",
        "<b>Lisans</b>: Kotlin'den gelen karakter, ses ve müziklerin kaynağı Yiğit'le doğrulanır (inceleme notunun 5. maddesi ve İçerik hakları).",
        "<b>Kararlar</b>: Apple geliştirici hesabı, paket kimliği, Kids kategorisi ve yaş bandı.",
        "<b>Play metni</b>: “Google Play” sekmesindeki düzeltilmiş hâli Play Console'a da konur.",
    ]
    return '<section id="todo"><h2>Göndermeden önce</h2><div class="todo"><ul>' + "".join(f"<li>{m}</li>" for m in items) + "</ul></div></section>"


# Semt's page, in Matemo's colours (the icon's night blue and brass)
CSS = """:root{--bg:#070e2e;--surface:#10235c;--line:#22397a;--text:#f5f5f4;--muted:#a9b4d0;--brand:#e2ae48}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--text);font:15px/1.55 -apple-system,BlinkMacSystemFont,"Segoe UI",Inter,sans-serif}
header{position:sticky;top:0;background:rgba(7,14,46,.92);backdrop-filter:blur(8px);border-bottom:1px solid var(--line);z-index:2}
.wrap{max-width:1080px;margin:0 auto;padding:0 20px}
.top{display:flex;align-items:center;gap:12px;padding:14px 0}.top svg{width:30px;height:30px;flex:none;border-radius:8px}
h1{font-size:18px;margin:0;font-weight:800}h1 span{color:var(--muted);font-weight:500}
nav{display:flex;gap:4px;margin-left:auto}nav button{background:none;border:0;color:var(--muted);font:600 14px inherit;padding:8px 12px;border-radius:8px;cursor:pointer}
nav button.on{background:var(--surface);color:var(--text)}
section{display:none;padding:24px 0 80px}section.on{display:block}
h2{font-size:22px;margin:0 0 4px}h3{font-size:15px;margin:32px 0 10px}
.hint{color:var(--muted);font-size:13px;margin:-4px 0 10px}
.row{display:flex;align-items:flex-start;gap:12px;background:var(--surface);border:1px solid var(--line);border-radius:12px;padding:10px 12px;margin:6px 0}
.lab{flex:0 0 auto;min-width:90px;font-size:12px;color:var(--muted);padding-top:2px}
.val{flex:1;min-width:0;white-space:pre-wrap;word-break:break-word}.mono,code,pre{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:13px}
.lim{display:block;font-size:11px;color:var(--muted)}.lim.over{color:#ff6b6b}
.cp{flex:0 0 auto;background:none;border:1px solid var(--line);color:var(--text);border-radius:8px;padding:5px 10px;font:600 12px inherit;cursor:pointer}
.cp.ok{border-color:var(--brand);color:var(--brand)}
.long{background:var(--surface);border:1px solid var(--line);border-radius:12px;overflow:hidden}
.lh{display:flex;align-items:center;gap:10px;padding:10px 12px;border-bottom:1px solid var(--line);font-size:13px}.lh span:first-child{font-weight:700}.lh .lim{display:inline;margin-right:auto}
.long pre{margin:0;padding:12px;white-space:pre-wrap;max-height:480px;overflow:auto}
table{width:100%;border-collapse:collapse;background:var(--surface);border:1px solid var(--line);border-radius:12px;overflow:hidden}
th,td{text-align:left;vertical-align:top;padding:9px 12px;border-bottom:1px solid var(--line);font-size:14px}tr:last-child th,tr:last-child td{border-bottom:0}
th{width:30%;color:var(--muted);font-weight:600}
ul{background:var(--surface);border:1px solid var(--line);border-radius:12px;padding:10px 12px 10px 30px;margin:0}li{margin:6px 0}
a{color:var(--text)}code{background:#050a22;padding:1px 5px;border-radius:5px}
.todo{border-left:3px solid var(--brand)}"""

LOGO = (HERE.parent / "frontend/app/icon.svg").read_text(encoding="utf-8").strip()

JS = """document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>{document.querySelectorAll('nav button,section').forEach(x=>x.classList.remove('on'));b.classList.add('on');document.getElementById(b.dataset.t).classList.add('on');scrollTo(0,0)});
document.querySelectorAll('.cp').forEach(b=>b.onclick=async()=>{await navigator.clipboard.writeText(b.dataset.v);b.textContent='Kopyalandı';b.classList.add('ok');setTimeout(()=>{b.textContent='Kopyala';b.classList.remove('ok')},1400)});"""

page = (
    '<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">\n'
    f"<title>Matemo · mağaza girişi</title>\n<style>\n{CSS}\n</style></head><body>\n"
    f'<header><div class="wrap top">{LOGO}<h1>Matemo <span>· mağaza girişi</span></h1>\n'
    '<nav><button data-t="apple" class="on">App Store</button><button data-t="play">Google Play</button><button data-t="common">Ortak</button><button data-t="todo">Eksikler</button></nav></div></header>\n'
    f'<main class="wrap">\n{apple()}\n{play()}\n{common()}\n{todo()}\n'
    '<p class="hint" style="padding-bottom:40px">Kaynak: <code>store/store-listing.py</code> (yazılar orada), inceleme notu <code>store/app-review-notes.md</code>. Değişince: <code>python3 store/store-listing.py</code>.</p>\n'
    f"</main>\n<script>\n{JS}\n</script></body></html>\n"
)
(HERE / "store-listing.html").write_text(page, encoding="utf-8")

# Say limit overruns in the terminal too
for label, v, limit in [("Ad", NAME, 30), ("Alt başlık", SUBTITLE, 30), ("Promosyon", PROMO, 170), ("Anahtar", KEYWORDS, 100),
                        ("Play kısa", PLAY_SHORT, 80), ("Açıklama", description("apple"), 4000), ("Play açıklama", description("play"), 4000)]:
    if len(v) > limit:
        print(f"SINIR AŞILDI: {label} {len(v)}/{limit}")
print(HERE / "store-listing.html")
