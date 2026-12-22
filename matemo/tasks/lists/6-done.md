# 6-done

- [x] Premium kodları (8 Aralık 2026). Kotlin'in Cloudflare Worker'ı ve imzalı lisansı aynen (`lib/premium-code.ts`): Premium sayfasında büyüklerin kapısının arkasında "Premium kodum var" (`/v1/activate`), lisansın RSA imzası cihazda açık anahtarla kontrol edilir, 60. günde çevrimiçi yenilenir (`/v1/renew`), çevrimdışı 7 gün daha geçerli, Worker'ın reddettiği lisans hemen düşer. Cihaz kimliği Kotlin'inki (`DeviceIdPlugin`, `device_prefs`), bu yüzden Kotlin'de kodla Premium olanlar güncelleyince hiçbir şey yapmadan Premium kalır (`mm.legacy.code`'daki lisans ya da eski kod bir kez yeniden etkinleştirilir). Worker CORS vermediği için Capacitor'ın yerel HTTP'siyle çağrılır; Worker'a dokunulmadı.

- [x] Kesir Kristalleri dört seviyeye bölündü (Selim, 8 Aralık 2026): her mekanik ayrı tur, 5 görev, sırayla açılır; sonsuz tur dördünü gezer; eski kayıtlar dördüne sayılır.

- [x] Ana sayfa Oyunlar sayfasının kopyası gibi durmasın (Selim, 8 Aralık 2026): Bugünün patikası en üstte büyük kart oldu (günün sahnesi, yol, büyük duraklar, sandık), önünde mağaza görsellerindeki kaşif canlı duruyor ve balonda sıradaki durağı söylüyor; Hızlı Erişim yana kayan şerit.

- [x] Kotlin kullanıcılarının verisi (Selim, 7 Aralık 2026): güncellemeden sonraki ilk açılışta ad, sınıf, avatarlar ve görünüşleri, yıldız bakiyesi, oyunların yıldızları, dersler, Premium, ses ve hatırlatma ayarı yeni sürüme taşınır; Kotlin'in dosyaları silinmez (`lib/legacy.ts`, `LegacyDataPlugin`). Telefonda denemesi İlk APK'da.

- [x] Uygulamanın adresi (Selim, 7 Aralık 2026): `https://app.matematik.macerasi`, ilk APK'dan önce; bir daha değişmez.

- [x] Gizlilik politikası yeni sürüme göre (Selim, 7 Aralık 2026): reklam yok, hesap yok, her şey cihazda; güncelleme isteği ve Play satın alması ne gönderir, web sürümü, veriyi silmek. https://matematik.speys.site/privacy (`/privacy`), Premium'da ve Uygulama hakkında'da bağlantı. Play Console'daki adres buna çevrilir.

- [x] Play Store görselleri (Selim, 7 Aralık 2026: "Speys'e yaptığımız gibi"): `store/store-images.html`, altı kare (günün patikası, Uzay, Zaman Kulesi, ders, oyunlar, avatarlar) + öne çıkan görsel, gerçek ekranlar uydurma bir 3. sınıf çocuğuyla; App Store iPhone / iPad boyları da aynı sayfada.

- [x] Premium (Selim, 7 Aralık 2026). Kotlin'deki kurallarla (`lib/premium.ts`): ücretsizde her oyun Temel, Pazar'ın ilk 3 dükkânı, Labirent günde 5 tur, ilk 6 karakter, her sınıfta 2 ders; Premium'da hepsi ve her gün 5 yıldız. Başlanmış ders, alınmış karakter, kilitli zorluktaki ilerleme kalır. Satın alma Play'den (`lib/billing.ts`, @capgo/native-purchases; aynı ürünler, Kotlin'de alanlar kendiliğinden geri gelir), doğum yılıyla açılan büyük kapısının arkasında; sayfa `/premium`, profilde satır. Web'de satış yok.

- [x] Zorluk adlarının önünde rütbe işareti (Selim, 7 Aralık 2026): Temel bir, Orta iki, Zor üç şerit; Dört İşlem'in Çok Zor'u çizgili, Uzman'ı yıldız (`components/game/Rank.tsx`).

- [x] Geri tuşu kendi yığınımızla (Selim, 7 Aralık 2026): tarayıcı geçmişi yerine ne neyden sonra geldi tutuluyor; sonuçtan dönülen lobide geri artık bitmiş tura sokmuyor. Telefonun kendi geri tuşu da bağlandı (`@capacitor/app`): önce açık pencereyi kapatır, süren oyunu duraklatır, ana sayfada uygulamayı arka plana alır. Kural rules.speys.site/ui'ye yazıldı.

- [x] Sayı Avı bölümleri ve Zaman Kulesi dünyaları sırayla açılır (Selim, 7 Aralık 2026: "2. bitmeden 3 açılmamalı"); önceki herhangi bir zorlukta bitince sonraki açılır. Dünyaların satırında numara yerine kendi resmi.

- [x] Zaman Kulesi turu dünyalara ayrıldı (Selim, 7 Aralık 2026: "bu da 25 görev bi anda"): bir tur bir dünya, 5 görev; lobide 5 dünya ayrı satır, her birinin yıldızı ayrı; sonsuz tur beşi bitince açılır. Eski 25 görevlik turun yıldızları beş dünyaya sayıldı.

- [x] Zaman Kulesi'nde ibre tutulup çevrilir (Selim, 7 Aralık 2026: "benle birlikte hareket etsin ama doğru yere atsın kendini"): parmağı izler, bırakınca en yakın adıma oturur, yelkovan 12'yi geçince akrebi de götürür; webde imleç tutma eli; tutulan ibre kendiliğinden seçilir.

- [x] Ana ekranda sınıf etiketinin yıldızı kep oldu (yıldız sağdaki sayaçta zaten var).

- [x] Sayı Avı turu bölümlere ayrıldı (Selim, 7 Aralık 2026: "24 görev çok fazla geldi"): bir tur bir bölüm, 6 görev; lobide 4 bölüm ayrı satır, her birinin yıldızı ayrı; sonsuz tur dördü bitince açılır. Eski 24 görevlik turun yıldızları dört bölüme sayıldı.

- [x] Klasik macera lobiye alındı (Selim, 7 Aralık 2026: "temelin içinde olsun, ayrı bir yere gitmem gerekmesin"): Kumsal Koyu, Gizemli Orman ve Antik Tapınak seçili zorlukta bölümlerin altında; ayrı "Klasik macera" sayfası yok.

- [x] Hatırlatma bildirimi (Selim, 7 Aralık 2026): Kotlin'deki gibi her akşam 19.00 (16-20 arası seçilir), günün patikası bitmediyse "{n} durak kaldı"; profilde, yalnız telefonda.

- [x] Uygulama ikonunu değiştirme (Selim, 7 Aralık 2026): Kotlin'in dört ikonu, robot ve uzay Premium; Kotlin'den güncelleyenin seçtiği ikon kalır.

- [x] Uygulama hakkında (Selim, 7 Aralık 2026): profilin sonunda sürüm ve geliştirici.

- [x] Pazar'a Kotlin'in 3/10 mağazalık turu ve Kendi Tezgâhın (Selim, 7 Aralık 2026): tur zorluk sayfasının en üstünde (ücretsizde 3, Premium'da 10 mağaza sırayla), tezgâh `/games/market/stall`, yalnız Premium.

- [x] Öğren'e sesli anlatım, kavram gezginleri, konu arama ve alan süzgeçleri (Selim, 7 Aralık 2026): Kotlin'deki gibi, üçü de ücretsiz; anlatım cihazın Türkçe sesiyle.

- [x] Günün patikası (Selim, 7 Aralık 2026): "herhangi bir oyun" durağı yerine belirli bir oyun daha (4 oyun + 1 ders); sandık dokununca açılıyor, Clash Royale gibi ayrı bir anla (sallanır, kapak patlar, yıldızlar tek tek yuvasına uçar; içindeki baştan belli, rastgele değil); biten günler takvimde ("Biten patikalar"), açılmadan kalan sandık sonradan da açılır.

- [x] Premium sayfası (Selim, 7 Aralık 2026): "Satın alımları geri yükle" ve abonelik koşulları, Everydle'daki gibi satın alma düğmesinin altında küçük.

- [x] Orman Keşfi, Örüntü ve Geometri Kalesi turları bölüm bölüm (Selim, 7 Aralık 2026: "tek tek dedirtiyon"): Orman 4 aşama, Örüntü dünya dünya, Geometri 4 oda, Kumsal Koyu 5 aşama, Antik Tapınak 4 oda; her biri ayrı seviye ve kendi resmiyle, bir önceki bitmeden sonraki açılmaz, sonsuz tur hepsini gezer; eski kayıtlar her bölüme sayılır.

- [x] Üst çubuk ve geri tuşu (Selim, 7 Aralık 2026): oklu geri tuşu, çubuk sayfayla bir, kaydırınca ince çizgi ve gölge; yıldız sayacı zorluk seçicinin etiket satırında, seçici satırı dolduruyor.

- [x] OTA (Selim, 7 Aralık 2026: "Ajanda'da yaptığımız gibi"): `bun run ota` ile mağazaya gitmeden güncelleme; telefonda sessiz iner, sonraki açılışta gelir; Profil → Uygulama hakkında'da durum, "Güncellemeleri denetle" ve ayrıntılar.
