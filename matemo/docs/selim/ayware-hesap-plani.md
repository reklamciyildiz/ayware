# Ayware hesapları, Speys ile giriş ve okul paneli

8 Aralık 2026. Plan. 9 Aralık 2026: 1. adımın iskeleti kuruldu, yalnız yerelde (Ayware backend'inin kendi deposu;
yapı ve çalıştırma oradaki `CLAUDE.md`'de).

## Özet

- Ayware'in kendi backend'i olur. Tek kullanıcı yönetimi, her uygulama kendi şemasında (ilk `matemo`).
- Matemo'da hesap isteğe bağlı ve geri planda. Uygulama hesapsız da bugünkü gibi çalışır.
- Hesap her zaman Ayware'de açılır. Speys hesabı zorunlu değil, çünkü Ayware ayrı bir şirket ve Speys'e tam bağlı olması iki taraf için de kötü olur.
- Girişte en üstte "Speys ile giriş" (Speys logosuyla), altında Google ve Apple.
- Hakkımızda'da Speys bir kart olarak görünür. Başka bağ yok; ileride Speys'in reklam altyapısı olursa o konuşulur (aşağıda, çocuk uygulaması kuralları).
- Ayware paneli: okullara ve kurumlara (B2B) satış için. Panele de Speys ile girilir.

## Hesabın sahibi Ayware

Speys ile giren kişinin hesabı Ayware'de açılır; Speys yalnız kimliğini doğrular.

- Ayarlar'da "giriş yöntemleri" olur: Speys'le giren biri sonradan Google ya da Apple'ı da ekleyebilir. Speys bağlantısı kesilse de kimse hesabını kaybetmez.
- Ayware, kişinin Speys'teki kimliğini bir giriş yöntemi olarak saklar. Speys'ten gelen yalnızca ad ve e-posta, o da kişi izin verince.
- Matemo'daki veri (ilerleme, çocuk profilleri) Speys'e gitmez.

### Speys ile girişte Speys hesabı açılır mı?

| kişi | ne olur |
|---|---|
| Speys hesabı var, Speys ile girer | Yeni Speys hesabı yok. Speys'in izin ekranında "Matemo'ya devam et" der, Ayware hesabı açılır. |
| Speys hesabı yok, Speys ile girer | Speys'in giriş sayfasında Google, Apple ya da e-postayla Speys hesabı açar, izin ekranından Matemo'ya döner. İki hesabı olur: Speys'te ve Ayware'de. |
| Google ya da Apple ile girer | Yalnız Ayware hesabı açılır, Speys hiç devreye girmez. |

Speys'i bilmeyen veli zaten Google ya da Apple'ı seçer; kimse zorla Speys'e sokulmaz. Açılan Speys hesabı velinindir, çocuğun değil: giriş ekranı ebeveyn kapısının arkasında, izin ekranının başlığı "Matemo'ya devam et".

### Speys tarafı

Speys'te MCP için bir OAuth 2.1 sunucusu zaten var (`speys/backend/assistant/oauth.ts`; izin ekranı ve Ayarlar → Bağlantılar onun). "Speys ile giriş" için yeni sistem gerekmiyor, eklenecekler:

- Ayware için elle kaydedilmiş bir istemci,
- kimlik bilgisi (ad, e-posta) veren bir uç ve buna izin veren yeni bir yetki.

Aynı yapı ileride Talents'tan çıkan başka ürünlere de "Speys ile giriş" verir; Ayware ilki olur.

## Speys'e bugünkü bağlar

Bunlar "Speys'e bağlı olmasın" ilkesiyle çelişiyor. Hemen taşınmaları gerekmiyor, ama hangisi "yayıncı hizmeti" olarak kalacak, hangisi Ayware'e geçecek, baştan kararlaştırılmalı:

- Web sitesi bizim Cloudflare hesabımızda (`matematik.speys.site`).
- OTA güncellemeleri Speys'in R2 deposundan ve Speys backend'inin `OTA_APPS` listesinden geçiyor.
- Landing `speys.app/matemo`'da.

Yeni açılacak her şey (backend, veritabanı, Google ve Apple giriş istemcileri, alan adı) ilk günden Ayware adına açılır; Speys tarafı yönetici olarak eklenir. Sonradan devretmek çok zor.

## Çocuk uygulaması kuralları

- **Reklam:** Google Play'in aile programı yalnız onaylı reklam araçlarına izin veriyor; App Store'un çocuk kategorisi üçüncü taraf reklamı neredeyse hiç kabul etmiyor. Speys'in ileride kuracağı reklam altyapısı Matemo'ya bu yüzden kolay girmez. Daha güvenlisi: "Matemo'da reklam yok, olursa yalnız ebeveyne". Gizlilik metninde şu an "reklam yok" yazıyor, bu da bir satış sözü.
- **Ebeveyn kapısı:** uygulamadan dışarı giden her bağlantı ve hesap açma, ebeveyn kapısının arkasında olur (çocuğun kolayca geçemeyeceği küçük bir soru). Hakkımızda'daki Speys kartı ve giriş ekranı da.
- **Apple girişi:** Google girişi olan uygulamada Apple girişi de isteniyor; ikisi de var.
- **Gizlilik metni:** veriyi cihazdan çıkaran ilk özellikten (hesap) önce güncellenir.

## Okul paneli (B2B)

Okul ve öğretmen tarafında çocuk kendi hesabını açmaz; hesapları okul adına öğretmen açar (okul hesabı). Google ve Microsoft'un okul hesapları, Prodigy'nin öğretmenin açtığı öğrenci girişleri bu düzende.

- **Kullanıcı adı, e-posta değil:** `ali.yilmaz` ve okul kodu. Başkasının alan adıyla (ör. `@matematik.com`) e-posta gibi ad üretilmez: "şifremi unuttum" e-postası o alan adının sahibine gidebilir. E-posta biçimi şartsa Ayware'in kendi alan adının altında, posta kutusu olmayan bir adres.
- **Şifreyi öğretmen sıfırlar:** panelde "şifreyi yenile"; "şifremi unuttum" yok.
- **Küçük sınıflar için giriş kartı:** 1. ve 2. sınıf için panelden QR'lı kart basılır, çocuk tabletin kamerasına gösterir. Büyükler kullanıcı adı ve şifreyle girer.
- **Toplu açma:** öğretmen sınıf listesini yapıştırır ya da dosya yükler, hesaplar o sınıfa bağlı açılır. Sınıf koduna gerek kalmaz.
- **Az kişisel veri:** kullanıcı adında ve ekranda ad ve soyadın baş harfi yeter.
- **Ayrı hesap türü:** okul hesabına Google, Apple ya da Speys bağlanmaz; Ayarlar'daki "giriş yöntemleri" onda görünmez. Ayware backend'inde OAuth'un yanında kullanıcı adı ve şifreyle giriş de olur, ama yalnız bu tür için.
- **Sözleşme:** okulla veri işleme sözleşmesi imzalanır; veriden okul sorumlu, Ayware işleyen.
- **Panele giriş:** öğretmen ve okul yöneticisi panele Speys ile de girebilir (Confinaid'in bağlantısı gibi).

İleride çıkacak soru: çocuk evde de oynamak isterse ya da okul aboneliği biterse ilerlemesi ne olur? Veli kendi hesabından "okul hesabını bağla" diyebilir. Şimdi yapılmaz, ama okul hesabının verisi taşınabilir tutulur.

## Yazılı anlaşma

Kodun bir kısmı Speys'ten gelecekse kısa bir yazıyla netleşmeli:

- kodun kime ait olduğu,
- Speys ile girişin şartları,
- yayıncı payı.

Ayrılık olursa en çok bu üçü tartışılır.

## Sıra

1. Ayware backend'inin iskeleti: kullanıcılar, giriş, `matemo` şeması. Yerelde kuruldu (9 Aralık 2026): Google ve
   Apple girişi istemci kimliklerini bekliyor, bulut hesapları açılmadı.
2. Matemo'da isteğe bağlı ebeveyn hesabı. Cihazdaki ilerleme hesaba taşınır, hesapsız kullanım sürer. Önce gizlilik metni güncellenir.
3. Speys tarafında "Speys ile giriş" istemcisi. Kodu yazıldı (10 Aralık 2026): Speys'te elle kayıtlı istemci `matemo`,
   yalnız ad ve e-posta veren `identity` izni, `/oauth/userinfo`, önce Speys'in giriş ekranı ("Speys × Matemo", girişliyse hesabını seç), sonra Google'ınki gibi izin ekranı ("Matemo, Speys hesabına erişmek istiyor": ad, e-posta, gizlilik politikası, İptal / İzin ver);
   kişinin Speys kimliği her uygulamaya ayrı (Speys'in kendi kimliği dışarı çıkmaz), bağlantı satırı açılmaz. Ayware
   kodu Speys'te çevirip Firebase custom token verir (`POST /auth/speys`); aynı doğrulanmış e-postalı hesap varsa ona
   bağlanır. Yayın bekliyor: Ayware'in Firebase servis hesabı secret'ı, migration, Speys'in ve Matemo'nun dağıtımı.
4. Ayware paneli ve okul hesapları.
5. Reklam en sonda, çocuk uygulaması kurallarıyla.
