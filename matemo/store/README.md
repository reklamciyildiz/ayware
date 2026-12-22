# Matemo: App Store girişi

App Store Connect'e girilecek her şey; yazılar konsola olduğu gibi kopyalanır. İlk taslak 8 Aralık 2026, Semt'in
girişinin düzeniyle (`apps/speys-semt/magaza`). Kaynak Play'deki giriş (Selim'in verdiği metin, aşağıda "Play'deki
giriş"): aynı söz, ama uygulamanın bugünkü hâline göre düzeltildi (11 oyun, oyunların uygulamadaki adları, 1-8. sınıf,
Premium'un gerçekten açtıkları). Fiyat sözü yazılmaz. Uygulama yalnız Türkçe olduğu için giriş de yalnız Türkçe.

Uygulama bugün yalnız Android'de: iOS kurulmadı (`tasks/lists/4-todo.md` → App Store'a çıkarmak). Bu dosya o iş
başlayınca hazır olsun diye.

**Konsola kopyalanacak yazıların güncel hâli `store-listing.html`'de** (tarayıcıda aç; her alanın sayacı ve Kopyala
düğmesi var, Play'in düzeltilmiş metni de orada). Yazılar `store-listing.py`'de; değişince `python3 store/store-listing.py`.
Aşağıdaki açıklama ilk taslak ve gerekçeler.

## Göndermeden önce

Uygulamada iOS için değişmesi gerekenler (App Store kuralları; bunlar yapılmadan gönderilmez):

- **Premium kodu iOS'ta gizlenir** (kural 3.1.1: uygulama dışı kod ya da lisansla özellik açılamaz). Profil'deki
  "Premium kodum var" yalnız Android'de; Kotlin'den gelen kod lisansı da iOS'ta yok zaten. Okul ve hediye için Apple'ın
  kendi teklif kodları (Offer Codes) kullanılır.
- **Satın alma Apple'dan** (`lib/billing.ts`): Play'in tek abonelik + iki plan düzeni Apple'da iki ayrı ürün (aşağıda,
  "Uygulama içi satın almalar"). Premium sayfasının alt yazısı (`premium.terms`) Google Play diyor; iOS'ta Apple hesabı
  ve Ayarlar › Apple Hesabı › Abonelikler. Kural 3.1.2: satın alma ekranında planın adı, süresi, fiyatı, gizlilik
  politikası ve kullanım koşulları (Apple'ın standart EULA'sı) bağlantısı görünür; "Satın alımları geri yükle" var.
- **Gizlilik metni** (`frontend/locales/privacy.ts`) yalnız Android ve Google Play'i anlatıyor: iOS satırları eklenir
  (satın alma Apple'dan, abonelik yönetimi, verileri silmek = uygulamayı silmek), "Android" geçen yerler genelleşir.
- **Veli kapısı** (`components/ParentGate.tsx`, doğum yılı): Çocuklar kategorisinde satın almadan ve uygulamadan dışarı
  çıkan her bağlantıdan önce şart (kural 1.3). Bugün yalnız satın almanın önünde; iOS'ta dışarı açılan bir bağlantı
  varsa (abonelik yönetimi, gizlilik sayfası tarayıcıda açılırsa) o da kapının arkasına. Apple doğum yılını yetersiz
  bulursa ret gelir; o zaman kapı "büyüğün bileceği" bir soruya döner (yazıyla yazılmış sayıyı rakamla girmek gibi).
- **Şifreleme beyanı**: yalnız HTTPS, `Info.plist`'te `ITSAppUsesNonExemptEncryption = NO`.
- **Hatırlatma izni**: `Info.plist`'e gerek yok (yerel bildirim), izin ilk kurulumda soruluyor, Android'deki gibi.
- **OTA** (Capgo, Speys'in sunucusu) iOS'ta da çalışır; kural 3.3.1/2.5.2 yalnız web içeriğini güncellemeye izin
  verir, uygulamanın ne olduğunu değiştiren güncelleme mağazadan gider.
- İkon: kaşif ve köpeği (Selim, 9 Aralık 2026; `docs/selim/logo-taslak/kasif-kopek.jpeg`), 1024×1024, köşesiz, alfasız PNG.
  Mağazaya yüklenecek hali burada: `icon-1024.png` (App Store) ve `icon-512.png` (Play'in 512×512 simgesi).

Kararlar (Selim'in, Yiğit'le):

- **Geliştirici hesabı**: Play'deki gibi Ayware Technologies mi, Speys mi. Mağazada geliştirici adı olarak görünür;
  tüzel kişi hesabı D-U-N-S numarası ister.
- **Paket kimliği**: Android'inkiyle aynı `com.yigit033.matematikmacarasi` önerilir (Capacitor tek `appId` tutuyor,
  kimse görmez); Apple'da yeni kayıt olduğu için istenirse temiz bir ad da olur.
- **Çocuklar kategorisi ve yaş bandı**: aşağıda.

## Ortak bilgiler

| alan | değer |
|---|---|
| Paket kimliği | `com.yigit033.matematikmacarasi` (yukarıda karar) |
| SKU | `matemo-ios` |
| Cihazlar | iPhone ve iPad (iPad açıksa **iPad ekran görüntüsü de zorunlu**; görseller hazır) |
| Telif | `2026 Ayware Technologies` |
| Gizlilik politikası | https://speys.app/matemo/privacy |
| Destek | https://speys.app/matemo/support (8 Aralık 2026: e-posta, sık sorulanlar, verileri silmek; iPhone satırları iOS'la, hesabınkiler hesapla eklenir) |
| Pazarlama adresi | https://speys.app/matemo |
| Diller | Türkçe |
| Fiyat | Ücretsiz; uygulama içi satın alma var (Premium) |
| Hesap | İsteğe bağlı (Google, Apple, Speys ile giriş; arkada Speys hesabı), büyüğün kapısının arkasında; hesapsız oynamak hep açık. App Review → Sign-in required: kapalı, inceleme hesabı yine verilir (`demo@speys.app`) |

## App Store Connect

| alan (sınır) | değer |
|---|---|
| Ad (30) | Matematik Macerası - Matemo (27) |
| Alt başlık (30) | 1-8. sınıf matematik oyunları (29) |
| Birincil kategori | Eğitim (Education) |
| İkincil kategori | Oyunlar › Eğitici (Games › Educational) |
| Çocuklar kategorisi | Açık, yaş bandı **6-8** önerisi (aşağıda) |
| Yaş sınırı | 4+ (formun cevapları aşağıda) |

Ad: Selim'in "Matematik Macerası - Matemo"su. Play'de ve uygulamanın içinde ad hâlâ Matematik Macerası; telefondaki ikon
altı da öyle kalır (`CFBundleDisplayName`). App Store'da bu ad başkasınınsa (adlar mağazada tek), "Matemo: Matematik
Macerası" olur. Alt başlık adla aynı kelimeyi tekrar etmez, aranan kelimeleri taşır: "sınıf", "oyunları".

**Çocuklar kategorisi**: girmek isteğe bağlı. Girerse ana sayfada çocuk uygulamalarının arasında görünür (Play'deki
Öğretmen Onaylı'nın karşılığı), ama kuralları kalıcı: reklam ve üçüncü taraf analiz yok (bizde zaten yok), dışarı çıkan
her bağlantı ve satın alma veli kapısının arkasında, sonradan çıkmak zor. Uygulama bugün bu kurallara uyuyor; ileride
hesap ve senkron gelince (`4-todo`) giriş büyüğün kapısının arkasında olmalı, öyle planlandı. Bant tek seçilir:
5 yaş altı, 6-8, 9-11. Oyunlar 1-8. sınıfa ama en çok oynayan ve velisi satın alan ilkokul; 6-8 önerisi bundan.

### Promosyon metni (170)

```
Matematik artık bir macera! Oyna, keşfet ve sınıfına uygun görevlerle öğren: 11 oyun, adım adım dersler ve her gün yeni bir patika.
```

(131; promosyon metni incelemesiz değişir, kampanya ya da yeni oyun duyurusu buraya.)

### Açıklama (4000)

```
Matematik artık bir macera! Matematik Macerası'nda çocuklar oyun oynayarak, keşfederek ve sınıflarına uygun görevlerle matematik öğrenir. 1. sınıftan 8. sınıfa.

Toplama ve çıkarmadan kesirlere, saatten geometriye ve problem çözmeye: her konu kendi oyununda. Oyunları bitir, yıldız topla, karakterini seç ve kendi macerana çık.

11 MATEMATİK OYUNU
Her oyun başka bir beceriyi çalıştırır:
• Dört İşlem: toplama, çıkarma, çarpma ve bölme
• Balon Patlatma: doğru cevabın balonunu patlat
• Uzay Macerası: soruları çözerek galaksiler arasında uç
• Sayı Avı: ipuçlarını izle, sayıların peşine düş
• Orman Keşfi: ormanın bulmacalarını çözerek ilerle
• Matematik Labirenti: kapılardaki soruları çözüp çıkışı bul
• Geometri Kalesi: şekilleri, simetriyi ve ölçmeyi keşfet
• Kesir Kristalleri: kesirleri görerek ve dokunarak öğren
• Zaman Kulesi: saat, takvim ve zaman hesabı
• Örüntü Ormanı: sayı ve şekil örüntülerinin kuralını bul
• Pazar Simülatörü: alışveriş, para üstü ve günlük hayat problemleri

SINIFINA UYGUN
Her çocuk aynı hızda öğrenmez. Sorular çocuğun sınıfına göre gelir, her oyunda Temel, Orta ve Zor seviyeler var. Seviyeleri bitiren sonsuz turda kendi rekorunu dener.

ADIM ADIM DERSLER
Öğren bölümünde konular kısa derslerle anlatılır: çözümlü örnek, kavram sorusu ve alıştırma. İpucu ve sesli anlatım yardım eder. Yanlış cevaptan sonra benzer bir soruyla yeniden denenir, öğrenilen konu zamanı gelince tekrar edilir.

HER GÜN YENİ BİR PATİKA
Bugünün patikası her gün oyunlardan ve derslerden kısa bir yol çizer. Durakları bitir, sandığı aç. Akşam gelen küçük hatırlatma patikayı unutturmaz.

KENDİ MACERANI OLUŞTUR
• Oyunlardan yıldız topla
• Yıldızlarla yeni karakterler ve görünüşler aç
• Bütün yıldızlarını topladığın oyunda altın tiki kazan

EBEVEYNLER İÇİN
• Reklam yok, sohbet yok
• Hesap isteğe bağlı: hesapsız da oynanır, ilerleme cihazda kalır
• Hesabı büyük açar; yıldızlar, dersler ve Premium öteki cihazlarda da gelir
• Satın alma ekranı büyüklere sorulan bir sorunun arkasında
• İnternet olmadan da oynanır

PREMIUM
Ücretsiz sürümde bütün oyunların Temel seviyesi, Pazar'ın ilk üç dükkânı ve her sınıfta başlangıç dersleri açıktır. Premium ile:
• Orta ve Zor seviyeler
• Bütün dersler
• Pazar'ın bütün dükkânları, mağaza turu ve Kendi Tezgâhın
• Matematik Labirenti'nde günlük tur sınırı yok
• Bütün karakterler ve uygulama ikonları
• Her gün hediye yıldız

Premium aylık, yıllık ya da tek seferlik ömür boyu alınabilir. Aylık ve yıllık abonelik, dönem bitmeden en az 24 saat önce iptal edilmezse kendiliğinden yenilenir. Ödeme Apple hesabından alınır; abonelik Ayarlar'daki Apple hesabından yönetilir ve iptal edilir.

Gizlilik politikası: https://speys.app/matemo/privacy
Kullanım koşulları: https://www.apple.com/legal/internet-services/itunes/dev/stdeula/
```

(2.713 karakter.) Play'dekinden bilerek farklı olanlar: oyunlar uygulamadaki adlarıyla ("Uzay Matematik" değil Uzay
Macerası, "Pazar Macerası" değil Pazar Simülatörü) ve Orman Keşfi eklendi (11 oyun); "ana sınıfından" yok, uygulama
1-8. sınıf; "Premium kullanıcılar için oyun bazlı ayrıntılı analizler" ve "ayrıntılı macera istatistikleri" yok,
uygulamada böyle bir ekran yok; emoji başlıklar yerine Apple'ın düz yazısına uyan büyük harfli bölüm adları; sonda
abonelik için Apple'ın istediği yenileme cümlesi ve iki bağlantı (kural 3.1.2).

### Anahtar kelimeler (100)

```
toplama,çıkarma,çarpım tablosu,bölme,kesir,geometri,saat,ilkokul,ortaokul,ödev,çocuk,eğitim
```

(91 karakter; Türkçe harfler iki bayt sayılırsa 99.) Ad ve alt başlıktaki kelimeler (matematik, macera, Matemo, sınıf,
oyun) tekrar yazılmaz, Apple onları zaten arar. Boşluk yok, virgülle.

### Yaş sınırı formu

Her soruya **Yok / Hayır**: şiddet, korku, cinsellik, küfür, kumar, alkol-sigara, tıbbi bilgi, kullanıcı paylaşımı,
mesajlaşma, reklam, sınırsız web erişimi. Çıkan sonuç 4+. Çocuklar kategorisi seçilince yaş bandı ayrıca sorulur.

## Uygulama içi satın almalar

Play'deki ürünlerin karşılığı; Apple'da ürün kimliği uygulamaya özel, adlar aynı kalır ki `lib/billing.ts` iki
mağazada aynı adla sorsun. Fiyatlar Play'dekilerle aynı basamakta, Selim girer.

| ürün | tür | kimlik |
|---|---|---|
| Ömür boyu Premium | Tüketilmeyen (Non-Consumable) | `matematik_macerasi_premium` |
| Aylık Premium | Otomatik yenilenen abonelik, grup "Premium" | `matematik_macerasi_premium_monthly` |
| Yıllık Premium | Otomatik yenilenen abonelik, grup "Premium" | `matematik_macerasi_premium_yearly` |

Her ürüne Türkçe görünen ad ("Matemo Premium", "Aylık", "Yıllık"), kısa açıklama ve inceleme için satın alma ekranının
görüntüsü konur. Aile Paylaşımı açılabilir (ömür boyu alan velinin öteki çocuğu da açık bulur). İlk gönderimde ürünler
sürümle birlikte incelemeye eklenir, yoksa ürünler ayrı reddedilir.

## Uygulama gizliliği (App Privacy)

**Veri toplanıyor** (Selim, 8 Aralık 2026: isteğe bağlı hesap gelecek, ilerleme oraya gidecek). Hesapsız oynayanın
hiçbir şeyi gitmez, ama Apple isteğe bağlı toplamayı da toplanıyor sayar. İşaretlenenler, hepsi App Functionality,
kişiye bağlı, izleme yok:

- Contact Info › Name: hesabın adı ve çocuğun profildeki adı / takma adı
- Contact Info › Email Address: giriş
- User Content › Gameplay Content: yıldızlar, oyun kayıtları, dersler, karakterler, sınıf
- Identifiers › User ID: Speys hesap kimliği
- Purchases: Premium hesaba bağlanır

Gerisi boş (satır satır gerekçe `store-listing.html`'de). Hesap yayına çıkmadan iOS gönderilirse cevap "Data Not
Collected". Hesaptan önce gizlilik metni (`locales/privacy.ts`, bugün "hesap yok, hiçbir şey cihazdan çıkmaz" diyor) ve
Play'in Veri güvenliği formu güncellenir. Hesap için App Store kuralları: Google varsa Apple ile giriş de (4.8), hesap
uygulamanın içinden silinir (5.1.1(v)), giriş veli kapısının arkasında (Kids). Premium kodu iOS'ta yok; gelirse Device
ID de işaretlenir.

## Görseller

Hazır: `store-images.html`, hepsini `sh store/store-images.sh` yazar (`~/Downloads/matematik-store-images/tr/`).
Düzeni ve gerekçeleri `CLAUDE.md` → "Gizlilik ve mağaza görselleri".

| boyut | dosya | adet |
|---|---|---|
| iPhone 1206×2622, JPG (alfa kanallı PNG reddediliyor) | `app-store-iphone-<n>.jpg` | 6 |
| iPad 13" 2064×2752, JPG | `app-store-ipad-<n>.jpg` | 6 |

Speys ve Business'ta 1206×2622 kabul edildi; Connect 6,9" isterse 1320×2868 (`store-images.sh`'te `ios` çekiminin
pencere boyutu 440×956 olur).

| # | ekran (`screens/`) | başlık |
|---|---|---|
| 1 | `space` (Uzay Macerası) | Oyunlarla matematik · 1. sınıftan 8. sınıfa |
| 2 | `daily` (Bugünün patikası) | Her gün yeni bir patika |
| 3 | `time` (Zaman Kulesi) | Matematiği oynayarak öğren |
| 4 | `lesson` (ders) | Konuyu adım adım öğren |
| 5 | `games` (Oyunlar) | 11 oyun, her sınıfa |
| 6 | `avatars` (karakterler) | Yıldız topla, karakter aç |

Önizleme videosu isteğe bağlı (15-30 sn, yalnız uygulamanın kendi ekranı); ilk gönderim videosuz olur.

App Review notu: `app-review-notes.md` (ilk gönderimde Notes alanına).

## Play'deki giriş

Selim'in verdiği, Play Console'daki bugünkü metin (8 Aralık 2026). Kısa açıklama:
"Matematik artık bir macera! Oyna, keşfet ve sınıfına uygun görevlerle öğren." Uzun açıklama Play Console'da; yukarıdaki
düzeltmeler (11 oyun, adlar, 1-8. sınıf, olmayan istatistik ekranı) Play'e de geçirilmeli, yoksa iki mağaza farklı
söyler.
