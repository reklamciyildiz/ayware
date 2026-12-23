# Matematik Macerası

1-8. sınıflar için matematik oyunları. Yiğitcan Tilaver'in yerel Android uygulamasının (Kotlin + Jetpack Compose,
`../matematik-macerasi-android`, depo `reklamciyildiz/Matematik-Macerasi`) baştan yazımı: Next.js + Capacitor.
Ortak çalışma; ayrıntılar netleşecek. Depo `speys-app/matematik-macerasi` (özel).

Genel kurallar: arayüz https://rules.speys.site/ui.md, teknik https://rules.speys.site/system.md. İşten önce oku.

Belgeler `docs/` (7 Aralık 2026): `docs/yigit/` Yiğit'in Kotlin için yazdığı tasarım belgeleri (oyun GDD'leri, müfredat,
ders motoru, uyarlamalı öğrenme, avatar, ana sayfa, ses; dizin yeni uygulamadaki karşılıklarıyla), `docs/selim/`
kullanıcının herkesin göreceği notları. Bir oyunu ya da Öğren'i değiştirmeden önce ilgili belgeye bak. Para, ortaklık ve
satış notları bu depoda değil, kullanıcının özel notlarında.

Görev listeleri `tasks/lists/`: `1-ideas`, `2-discussions` (karar bekleyen sorular, seçenekleriyle), `3-requests`, `4-todo`, `5-bugs`, `6-done` (fikirler başta, Selim istedi). İki kişi çalıştığı için her madde kimin eklediğini
taşır: `(Selim, 7 Aralık 2026)`, `(Yiğit, …)`. Maddelerin arasında boş satır olur, göz ayırsın. Kullanıcının söylediğini yazarken "Selim" yazılır, "kullanıcı" değil.

## Yapı

- Kök: `package.json` (bütün bağımlılıklar), `capacitor.config.ts`, `scripts/dev.ts` (`bun run dev`, ilk boş port).
- `frontend/`: Next uygulaması. `app/` sayfalar, `components/`, `lib/` (saf mantık ve kayıt), `locales/tr.ts` (ekrandaki
  her metin; kodda metin yok, `t("key")`).
- Hesap yok, sunucu yok: her şey cihazda, `localStorage`'da `mm.*` (`lib/storage.ts`). Çocuk açar, oynar.
- Telefon: `MM_MOBILE=1` ile statik çıktı `frontend/out` (Capacitor `webDir`, `.next`'e dokunmaz). `android/` kuruldu
  (6 Aralık 2026, `cap add android`): appId Kotlin'in Play kaydı, sürüm 2.0.1 / versionCode 26 (Kotlin'in sonu 25,
  "1.3.6"), ikon ve açılış Kotlin'in `ic_launcher_brand`'i, min SDK 26 / hedef 37 (Capacitor 9). `bun run apk` (test) ve
  `bun run mobile` (AAB; `android/keystore.properties` + Kotlin'in yükleme anahtarı, Yiğit'te) `scripts/phone.ts`'te,
  sürüm `scripts/version.ts` (Semt'inki). Adres `https://app.matematik.macerasi` (Selim, 7 Aralık 2026, ilk APK'dan önce), değişmez. OTA Ajanda'nınki gibi (Selim, 7 Aralık 2026):
  `bun run ota` (`scripts/ota.ts`; sürüm artırır, derler, Speys'in R2'sine `matematik/` altına yükler, Speys backend'ine
  `app: "matematik"` ile kaydeder; `--critical`, `--publish-only`), telefonda `components/OtaUpdater.tsx` (Speys'in
  `/ota/check?app=matematik`'i, sessiz indirir, sonraki açılışta gelir), durumu Profil → Uygulama hakkında, kaydı
  `/profile/updates`. Speys backend'inin `OTA_APPS`'inde `matematik` olmadan betik durur. Eklenti Play'deki derlemede
  olmalı: ilk OTA ancak onu taşıyan mağaza sürümünden sonra gelir.
- iOS `ios/` (Selim, 8 Aralık 2026: `cap add ios`, @capacitor/ios 9.1.0, Swift Package Manager, CocoaPods yok): `bun run ios`
  (`scripts/phone.ts`: sürüm sorar, `MM_MOBILE=1` web derlemesi, `cap sync ios`, Xcode açılır; telefonda çalıştırmak ya da
  Archive → App Store Connect Xcode'dan). Paket kimliği Android'inkiyle aynı, WebView adresi `capacitor://app.matematik.macerasi`
  (değişmez). İkon kaşif ve köpeği (Selim, 9 Aralık 2026; `docs/selim/logo-taslak/kasif-kopek.jpeg` → 1024 px alfasız PNG; Android'de de aynısı),
  açılış ekranı düz lacivert `#072447` (Android'in `mm_splash_navy`'si; ardından webin `LaunchSplash`'i), `Info.plist`'te
  `ITSAppUsesNonExemptEncryption = NO`. Android'e özel eklentiler (LegacyData, DeviceId, AppIcon) iOS'ta yok; satın alma, Premium
  kodu ve ikon seçimi `getPlatform() === "android"` ile kapalı, Kotlin taşıması eklentiyi bulamayınca yeni kurulum gibi başlar.
  Mağaza girişi `store/`.
- `appId` Kotlin uygulamasının Play kaydı (`com.yigit033.matematikmacarasi`): yeni sürüm aynı kayda güncelleme olarak
  gider, yorumlar ve Öğretmen Onaylı rozeti kalır. Değişmez. `server.hostname` ilk APK'dan önce bir kez seçilir.
- Geri tuşu kendi yığınımız (Selim, 7 Aralık 2026: "sadece navigate back yapmasın, ne neyden sonra geldi takip edelim"; Speys'in `lib/back-nav.ts`'i gibi, kural rules.speys.site/ui): `lib/nav.ts`, her sayfa `components/BackTracker.tsx`'le yazılır, `goBack(router, üst)` yığından alır ve düşürür; tur sayfaları (`play`, `result`, `review`) yazılmaz, alttaki sayfaya geri gidilmez, yığın boşsa üst sayfa. `router.back()` kullanılmaz. Telefonun kendi geri tuşu (`@capacitor/app`, `BackTracker`'daki `PhoneBack`) önce en üstteki katmana sorar (`lib/back-layers.ts` `useBackLayer`: açık Sheet/Dialog/Popup kapanır, süreli oyun (Uzay, Balon, İşlemler) duraklar, sandık açılışı kapanır, yoksa sayfanın TopBar'ı ya da ResultView'u kendi geri düğmesi gibi), katman yoksa yığına (`phoneBackTarget`: yığın, yoksa sayfanın sekmesi, yoksa ana sayfa); ana sayfada uygulama arka plana gider. Ders sayfaları da gelip geçen sayılır (`lesson`). Yeni bir pencere ya da tam ekran katman `useBackLayer` ile bağlanır.
- Test: `bun run test` (saf oyun mantığı). Production build çalıştırılmaz.
- Web: https://matematik.speys.site (kullanıcı, 7 Aralık 2026: bizim Cloudflare hesabımızda, `speys.site` bölgesi). Cloudflare
  Workers, yalnız statik dosya (`wrangler.jsonc`): telefonun taşıdığı `frontend/out` çıktısının aynısı. Yayın `bun run deploy`
  (`scripts/deploy.ts`: `MM_MOBILE=1` ile build, sonra `wrangler deploy`); build'i kullanıcı çalıştırır.

## Kotlin'den güncelleyenin verisi (7 Aralık 2026)

Yeni sürüm aynı Play kaydına güncelleme olarak gidiyor; ilk açılışta Kotlin'in kayıtları bir kez `mm.*`'a taşınır (Selim:
"güncelleyen her çocuk sıfırdan başlamasın"). `android/.../LegacyDataPlugin.java` Kotlin'in SharedPreferences dosyalarını
(yalnız bilinen adlar, giriş jetonları hariç) okur, hiçbir şeyi silmez; `lib/legacy.ts` `fromKotlin` saf eşleme (testi
`legacy.test.ts`), `components/LegacyImport.tsx` çalıştırır, bitince `mm.legacy` yazar ve bir daha çalışmaz; o sırada ekran
mavi örtülü, ana sayfa sınıf sormaz (`useLegacyPending`). Taşınanlar: ad, sınıf ("Ana Sınıfı" → 1), avatar, alınan avatarlar
ve görünüşleri, yıldız bakiyesi Kotlin'de görüldüğü gibi (`display_stars`; cüzdanın `spent` / `bonus`'u buna göre), her
oyunun en iyi yıldızı Temel zorluğa (Kotlin zorluk tutmuyordu; bütün oyunu tek tur olanlar eski `level-0` / `beach-0` /
`temple-0` anahtarıyla, store'un `upgrade`'i yerlere yayar), dersler (bitti, en iyi, tekrar günü, başlanmışlar ve paywall
öncesi bitenler açık kalır), Play Premium'u, günün Premium bonusu, ses ve hatırlatma ayarı. Kalanlar: yarım turlar, günlük
görevler, oynama süreleri. Premium kodunun lisansı `mm.legacy.code`'dan `lib/premium-code.ts`'e geçer (aynı cihaz kimliği: `DeviceIdPlugin`). Anahtar envanteri Kotlin
kodundan; yeni bir oyun ya da kayıt anahtarı değişince `legacy.ts` ve testine bakılır.

## Matemo landing (8 Aralık 2026)

Uygulamanın yeni adı Matemo (Selim, 8 Aralık 2026; Play'de hâlâ Matematik Macerası, uygulamanın içindeki ad değişmedi).
Uygulama Ayware Technologies'in (Play'deki geliştirici); landing'de ve alt bilgide yazar. Landing `landing/`: ayrı Next
uygulaması, `basePath: /matemo`, Khipu gibi Speys'in `next.config.ts` rewrite'ıyla speys.app/matemo (köken
matemo.speys.site, Cloudflare, `landing/wrangler.jsonc`). Yerelde `bun run landing` (Speys'te
`MATEMO_ORIGIN=http://localhost:<port>`), yayın `bun run landing:deploy` (build'i Selim çalıştırır). Sayfa uygulamanın
görünümünde: gerçek ekranlar `store/screens/`'ten webp (`landing/public/screens/`), kaşif `store/art/`'tan, Speys'in
iPhone çerçevesi; metinler `landing/copy.ts`. Destek sayfası speys.app/matemo/support (App Store'un destek adresi, 8 Aralık 2026): e-posta `lib/site.ts` `SUPPORT_EMAIL` (şimdilik selim@speys.app), sık sorulanlar `copy.ts`, verileri silmek gizlilik metninin 8. bölümünden. Gizlilik sayfası (speys.app/matemo/privacy) metni kopyalamaz,
`frontend/locales/privacy.ts`'i içe aktarır: uygulamadaki metin değişince site de değişir.

## Gizlilik ve mağaza görselleri (7 Aralık 2026)

- Gizlilik politikası `/privacy` (https://matematik.speys.site/privacy, Play Console'a bu adres), metni `locales/privacy.ts`;
  Premium'da ve Profil → Uygulama hakkında'da bağlantı. Reklam yok, hesap yok, her şey cihazda; veriyi cihazdan çıkaran bir
  özellik (hesap, öğretmen paneli) gelmeden önce bu metin güncellenir. Eski metin `docs/yigit/gizlilik_politikasi.txt`.
- Mağaza görselleri `store/`, iyi çocuk uygulamalarına bakılarak (Prodigy, Khan Academy Kids, Duolingo ABC; araştırma speys-local `data/research/tasarim/magaza-gorselleri-cocuk-uygulamalari.md`; krem zeminli hali beğenilmedi): her karenin kendi canlı rengi (düz değil: üstten ışık, altta gölge, soluk + − × ÷ = işaretleri), 2-4 kelimelik başlık, logodaki yazı gibi Titan One, beyaz, lacivert kenar ve derinlik (düz beyaz beğenilmedi, sarı renkli zeminlerde okunmadı; öne çıkan görselin mavisinde sarı; ne kazandırdığı, nasıl dokunulduğu değil: Zaman Kulesi'nde "ibreyi çevir" saçma bulundu, saat okumak da asıl şey değil, başlığı "Matematiği oynayarak öğren"), ekran Speys landing'inin iPhone çerçevesinde, alttan taşar, hepsi aynı hizada; uygulamanın karakterleri (kaşifin üç kostümü `frontend/public/avatars/explorer-*.webp`'den, bacak arasında kalan açık zemin `explorers.mjs` ile temizlenip `store/art/`'a; robot ve Dahi Kız `art.mjs` ile animasyondan) büyük, telefonun önünde. Uzay 390×620 çekilir ki gemi görünsün. İlk kare Uzay, başlığı "Oyunlarla matematik, 1. sınıftan 8. sınıfa" (ana sayfa ilk kare olarak beğenilmedi). Öne çıkan görselde telefon yok (Google Play önermiyor): ad ve söz ortada, kaşifler iki yanda (Selim, 7 Aralık 2026): `store-images.html` (tarayıcıda aç, indir), `store-images.sh`
  (bütün dosyalar: Play 1080×1920 + öne çıkan 1024×500, App Store iPhone ve iPad), ekranlar `capture.mjs` ile dev
  sunucusundan, `seed.ts`'in uydurma çocuğuyla (3. sınıf "Deniz"; yalnız başsız tarayıcıya yazılır). Ekranlar değişince:
  `bun store/seed.ts > /tmp/s.json`, `PW_DIR=… node store/capture.mjs /tmp/s.json`, `sh store/store-images.sh screens`.
- Mağaza girişi `store/store-listing.html` (8 Aralık 2026, Semt'in `magaza-girisi` düzeniyle; kopyala düğmeli, App Store
  + Play'in düzeltilmiş metni): yazılar `store/store-listing.py`'de, değişince `python3 store/store-listing.py`.
  Gerekçeler ve iOS'tan önce uygulamada değişecekler `store/README.md`, App Review notu `store/app-review-notes.md`.

## Yıldız tablosu ve sonsuz tur (bütün oyunlar, 6-7 Aralık 2026)

Kullanıcı: "sanki 6'sını yapınca bitecek gibi", "bu sistemi tüm oyunlarda", "kolayın 5 leveli bitince kolayın sonsuzu açılsın".
- **Tablo** (`lib/board.ts` `makeBoard`): yer × zorluk, her biri 3 yıldız; hedef sonlu, oyun sonsuz. Yer seçilen oyunlarda kayıt `yer.zorluk` (eski yer kayıtları `upgradePlaces` ile Temel'e), tek turlu oyunlarda `level-<d>` (`makeBoard(["round"], …)`), İşlemler'de `mode-level` ve sınıfa göre (`opsBoard(grade)`). Yıldız anahtarı Temel'de Kotlin'inki (`tieredStarKey`).
- **Hikâyeli yerler sırayla açılır** (Selim, 7 Aralık 2026: "2. bitmeden 3 açılmamalı"): Sayı Avı'nın bölümleri ve Zaman Kulesi'nin dünyaları; bir yer, öncekisi herhangi bir zorlukta en az 1 yıldızla bitince açılır (`Board.reached`, kapalı satır `RoundRow lockedText`). Gezegen, dükkân, bölge gibi sırası olmayan yerler hep açık.
- **Sonsuz tur** her zorluğun kendi turu: o zorluğun bütün yerleri en az 1 yıldızla bitince açılır; sorular bitmez, 3 yanlışla biter (`ENDLESS_LIVES`, ipucu bedava), yıldız vermez, kayıt `endless.<d>`, rekor en çok doğru. Uzay'da adı "Sonsuz uçuş", hak yerine kalkan. Bitmeyen içerik oyunun kendi birimini tekrarlar (yeni labirent ve sıradaki bölge, sıradaki dükkân, aynı bölgenin yeni turu, 5 soruda bir diyar/galaksi), tohum `seed + sayaç` (`lib/endless.ts` `lapSeed`).
- **Ekran** (`components/game/Board.tsx`, tek turlular `RoundBoard.tsx`): zorluk yanında `TierCount`, altında `LobbyNote` (zorluk doldu → sıradaki, hepsi doldu), liste `TierPager` içinde (zorluklar yan yana sayfa, seçince eski sola kayar yenisi sağdan gelir, parmakla da çevrilir; kullanıcı: "en azından farklı şeye baktığımızı bilelim"), son satır `EndlessRow` (önce kilitli, ne kaldığını söyler). Oyunda sonsuz turda sayaç + `Lives`; sonuçta `BoardNote`: yeni açılan sonsuz tur ya da sıradaki hedef, lobi o hedefe kurulur. Bütün yıldızları toplanan oyunun kartında altın tik.

## Taşıma

Kotlin'deki her oyun saf motoru (`*Engine.kt`, soru üretimi, yıldız, puan) aynen taşınır, ekran baştan yazılır.
**Görünüm Kotlin uygulamasının kendisi** (kullanıcı, 6 Aralık 2026: kendi uydurduğum defter/kara tahta görünümü
"alakasız" diye reddedildi). Renkler `HomeThemeColors.kt`, `GalaxyPaint`, `BalloonPalette`'ten (`app/globals.css`, oyun
başına `.space`, `.balloon` sınıfı); görseller oradan kopyalanır (`public/space/` sahne ve sprite'lar); canvas çizimleri (`SkyIllustration`, `BalloonSkyArena`) SVG'ye birebir aktarılır
(`components/balloon/BalloonArt.tsx`). Yazı tipi sistemin (Android'de Roboto). Düzeltmek = kalabalığı atmak; renk,
görsel, kimlik aynı kalır. İstisna: ana sayfadaki oyun kartlarının resmi Kotlin'in üretilmiş
kapakları (parlak, yüzlü maskotlu) değil, bizim düz çizimlerimiz (`SpaceTile`, `BalloonTile`: düz renk, koyu kontur, oyunun
kendi renkleri); kullanıcı, 6 Aralık 2026. Yeni oyun kartı da böyle çizilir.

Ortak oyun kaydı `lib/game-store.ts` (tur, son sonuç, seviye rekoru, seçim, yıldız; yıldız anahtarı Kotlin'inki), ortak
parçalar `components/game/GameParts.tsx` (`TopBar`, `Segmented`, `ResultView`). Her oyun: `/games/<id>` harita,
`/play`, `/result`, ayrı adresler.

Kotlin'den bilerek alınmayanlar: ekrana yazılmış açıklama paragrafları, büyük harfli başlıklar, emoji ikonlar,
"Temel Free · Orta/Zor Premium" satırları, oyuna girmeden önce ayrı "Başlat" düğmeli duraklatma.

| oyun | Kotlin | durum |
|---|---|---|
| Uzay Macerası | `games/interactive/SpaceExpedition*`, `SpaceCombat*` | taşındı (`/games/space`); yıldız galaksi × zorluk (45, `lib/space/board.ts`, kullanıcı 6 Aralık 2026: "6'sını yapınca bitecek gibi"): lobide zorluğun sayısı ve "tamam / sıradaki", sonuçta sıradaki hedef, dolunca kartta altın tik ; her zorluğun kendi **Sonsuz uçuşu** var (kullanıcı: "kolayın 5 leveli bitince kolayın sonsuzu açılsa"): galaksi listesinin son satırı, o zorlukta 5 galaksi bitince (en az 1 yıldız) açılır, önce kilitli ve "3/5"; 5 meteorda bir galaksi, zorluk sabit, son kalkanla biter, yıldız vermez, rekor zorluk başına en uzak uçuş. Öteki oyunlara aynı düzen bekliyor |
| Balon Patlatma | `games/interactive/Balloon*` | taşındı (`/games/balloon`) |
| Dört İşlem (Toplama, Çıkarma, Çarpma, Bölme, Karışık Macera) | `games/basic/` | taşındı (`/games/operations`); Kotlin'in işlem başına ayrı seviye ekranı merkezdeki tek zorluk seçimine katıldı |
| Sayı Avı, Orman Keşfi | `games/sayiavi2/` | Sayı Avı 3.1 taşındı (`/games/hunt`: sınıfa göre dünya, 4 bölüm × 6 mekanik, içerik sürümü 2; sınıf profilden, atlastaki sınıf satırı yok); bir tur tek bölüm, 6 görev (Selim, 7 Aralık 2026: 24 görev bitmiyordu); tahtanın yerleri 4 bölüm (`chapter1`–`chapter4`), sonsuz tur dördü bitince açılır ve 24 görevi döner; yıldız bölüm ve zorluk başına en iyi (6 görevin kaymadan ve ipuçsuz çözülenleri: 5+ → 3, 4 → 2; Kotlin sınıf başına bir kez 1 yıldız veriyordu); eski 24 görevlik turun kaydı dört bölüme sayılır (`upgradeRecords`). Klasik macera da taşındı ve ayrı sayfası yok (Selim, 7 Aralık 2026: "temelin içinde olsun"): lobide bölümlerin altında, seçili zorlukta Kumsal Koyu ve Antik Tapınak (pencere: tur, sonsuz tur, başla) ve Gizemli Orman (kendi oyununa o zorlukla gider); Premium kilidi bunlara değmez; eski `/games/hunt/classic` lobiye yönlenir. Kumsal Koyu `/games/hunt/beach` (`lib/hunt/beach.ts`: kabuk kümeleri, sayı tahtası, şifre kasası, hazine rotası, hazine mührü; üreteçler, sayılar, ipuçları, yanlışta kendiliğinden ipucu Kotlin'deki gibi), Antik Tapınak `/games/hunt/temple` (`lib/hunt/temple.ts`: mozaik, denge sütunları, kayıp çarpan kapısı, ayna; oda resimleri Kotlin'in vektörlerinden SVG, `public/hunt/`), ikisi de bir turda tek aşama / tek oda oynatır (Selim, 7 Aralık 2026; pencerede aşama başına satır ve resim `components/hunt/StagePicture.tsx`, sırayla açılır, sonsuz tur hepsini gezer; eski `beach-<d>` / `temple-<d>` kaydı her aşamaya sayılır, ilk aşama Kotlin'in yıldız anahtarını tutar; yıldız aşamanın kayması (yanlış + istenen ipucu; yanlışta kendiliğinden açılan ipucu sayılmaz) 0-1 → 3, tek cevaplılarda 2, rota ve mühürde 2-3 → 2), ikisinin koşusu günün patikasında Sayı Avı sayılır, yıldızı Sayı Avı'na eklenir. Orman Keşfi Kotlin'deki gibi ayrı oyun kartı: `/games/forest` (bir tur tek aşama, Selim, 7 Aralık 2026: "ormanın turunu da 4 bölüme böl"; lobide aşama başına satır ve resim `components/forest/StagePicture.tsx`, aşamalar sırayla açılır, yıldız aşamanın kayması (yanlış + ipucu) 0-1 → 3, 2-3 → 2; sonsuz tur dördünden geçer; eski `level-<d>` kaydı her aşamaya sayılır) (`lib/forest/`: kütük köprüsü, şifreli yapraklar, ışıklı patika, kadim ağaç; `.woods` teması), günün patikasında yalnız 2. sınıfa (Kotlin'in `FOUNDATION_2`'si). Üçünün sonunda "3 soruluk tekrar" (`lib/hunt/review.ts`, Kotlin'in `AdventureReview`'u: yıldızsız, zayıf çarpan sonraki tekrarda döner). Bilerek farklı: yıldız aşama ve zorluk başına en iyi (Kotlin Kumsal ve Orman'da bir kez 1 veriyordu, Tapınak'ta hiç); görev brifingi ekranı, haritanın büyük resimleri ve açıklama paragrafları yok; uyarlanır seviye (AdaptiveLearningStore) yerine diğer oyunlar gibi elle zorluk; tapınağın her odadaki deneme sayacı ekranda değil, sonuçta oda oda |
| Matematik Labirenti | `games/interactive/MazeAdventure*` | taşındı (`/games/maze`); motor, kapılar, yıldız ve puan Kotlin'deki gibi, yıldız bölge başına en iyi; kapı sorusu kapatılabilir pencerede (kapatınca bir adım geride kalır; Kotlin'de kapatılamıyordu), yön tuşları da yürütür; günlük 5 tur sınırı Premium'la geldi (aşağıda Premium) |
| Geometri Kalesi | `games/geometry/` | taşındı (`/games/geometry`); içerik sürümü 3 (4 oda × 5 görev: şekil bul, köprü kur, ayna vitray, ölçüm), sınıf profilden, havuz/taş/vitray/ölçüm Kotlin'deki gibi; tur oda oda (Selim, 7 Aralık 2026: "tek tek dedirtiyon"): her oda × zorluk ayrı seviye, oda bir öncekinde yıldız olunca açılır, sonsuz tur 20 görevi gezer; yıldız oda başına (5 görevin ipuçsuz ilk denemeleri: 4+ → 3, 3 → 2; Kotlin ilk bitirişte bir kez 1 veriyordu), eski bütün tur kaydı her odaya sayılır; köprüde taş sürüklenmez, dokununca sıradaki yuvaya gider; zayıf şekil Kotlin'deki gibi (yanlışta not edilir, ayna hariç; sonraki kale onunla açılır, hatasız ve ipuçsuz kale siler; `mm.geometry.weak`, kale başlarken run'a yazılır), Şekil Koleksiyonu haritada pencere |
| Kesir Kristalleri | `games/fractions/` | taşındı (`/games/fractions`); dört mekanik dört ayrı seviye (Selim, 8 Aralık 2026: "diğerlerinde yaptığımız gibi 4'e bölsek"): bir tur tek mekaniğin 5 görevi (Aydınlat, Köprü, Denge, Bilgelik Kapısı), lobide mekanik başına satır (`ModeArt`), sırayla açılır, sonsuz tur dördünü 5'er görevle döner; yıldız mekanik ve zorluk başına en iyi (5 görevin ilk denemede ipuçsuz çözülenleri: 4+ → 3, 3 → 2; Kotlin'in 12 görevlik turunda 11+ → 3 idi), eski `level-<d>` kaydı dört mekaniğe sayılır (`upgradeRecords`), ilk mekanik Kotlin'in yıldız anahtarını tutar; 6. sınıftan toplama sorusu Bilgelik Kapısı'nın 2. görevi, Işık Köprüsü hedefte durmaz, bütüne kadar uzar (Kotlin hedefte durup cevabı veriyordu) |
| Örüntü Ormanı | `games/pattern/` | taşındı (`/games/pattern`); bir tur tek dünya, 6 görev (Selim, 7 Aralık 2026; 30 görev çoktu): lobide dünya başına satır ve resim (`components/pattern/WorldPicture.tsx`), dünyalar sırayla açılır, yıldız 5 temiz → 3, 4 → 2; sonsuz tur beş dünyanın 30 görevinden geçer; eski `level-<d>` kaydı her dünyaya sayılır; yıldız diğer oyunlar gibi zorluk başına en iyi (Kotlin ilk bitirişte bir kez 3 veriyordu), sürükleme yerine dokunarak yerleştirme; taş dizisi yana kaymaz: 6 taşa kadar tek satır, uzunsa iki dengeli satır, taşlar genişliğe göre küçülür; beş dünya kutu değil, çizgi üstünde sıralı duraklar (`ChapterStrip`; kullanıcı, 6 Aralık 2026) |
| Zaman Kulesi | `games/time/` | taşındı (`/games/time`); 5 dünya × 5 görev (saat kur, saat oku, tren, takvim, günün rotası), sınıf profilden, adım ve aralıklar Kotlin'deki gibi; bir tur tek dünya, 5 görev (Selim, 7 Aralık 2026: 25 görev bir anda çoktu, Sayı Avı gibi); tahtanın yerleri 5 dünya, sonsuz tur beşi bitince açılır ve 25 görevi döner; yıldız dünya ve zorluk başına en iyi (5 görevin kaymadan ve ipuçsuz olanları: 4+ → 3, 3 → 2; Kotlin ilk bitirişte bir kez 3 veriyordu); eski 25 görevlik turun kaydı beş dünyaya sayılır (`upgradeRecords`); saatin ibresi tutulup çevrilir, parmağı izler, bırakınca en yakın adıma yaylanarak oturur, tutulan ibre kendiliğinden seçilir; Orta ve Zor Premium (aşağıda Premium) |
| Pazar Simülatörü | `games/interactive/MarketSimulator*`, `MarketAdventure*`, `MarketPremiumCatalog` | taşındı (`/games/market`); 10 mağaza × 12 ürün, raf, fiyat, seçenekler ve ek görevler Kotlin'in v3 kataloğundaki gibi (para kuruş olarak tam sayı); her mağaza ayrı seviye, yıldız mağaza başına en iyi (4 kararın ilk denemede ipuçsuz olanları: 4 → 3, 3 → 2); ilk 3 mağaza ücretsiz, ötekiler Premium. Kotlin'in 3/10 mağazalık turu ve Kendi Tezgâhın da taşındı (Selim, 7 Aralık 2026). Tur lobide zorluk sayfasının en üstünde: mağazalar sırayla, Premium'suz 3, Premium'la 10; yıldız turun bütün kararlarından (%85 → 3, %55 → 2), zorluk başına kayıt `tour.<d>` (Temel'in yıldız anahtarı Kotlin'in `market_adventure_first_completion_v1`'i), mağaza tablosuna ve sonsuz tura sayılmaz. Kendi Tezgâhın `/games/market/stall` (`lib/market/stall.ts`, kayıt `mm.market.stall`): 150 TL kasa, 6 ürün, stok sınırı 2+2×seviye, büyütme 40 TL×seviye (en çok 5), üç fiyattan müşteri en çok adil fiyatı öder; satış pencerede, yıldız yok, yalnız Premium (Kotlin'deki gibi). Kotlin'in "hayalî oyun parası, gerçek ödeme yok" satırı alınmadı; ürün emojileri yerine fiyat etiketi kartı |

Ana kabuk Kotlin'inki gibi: üstte profil çubuğu (altın halkalı avatar, ad, sınıf, yıldız), altta koyu sekme çubuğu
(`components/TabBar.tsx`); sekmeler ayrı adres: `/` Ana Sayfa (en üstte büyük Bugünün patikası kartı: günün sahnesi, yol, duraklar, sandık, önünde mağaza görsellerinin kaşifi canlı (nefes, sallanma, ara ara zıplama; kostüm sahneye göre, temizlenmiş `store/art` görselinden `public/home/`), balonda sıradaki durak; `/daily`'deki "Sen" işareti de aynı canlı kaşif (çocuğun avatarı değil); altında sıradaki ders; Hızlı Erişim yana kayan şerit, Oyunlar'ın ızgarasıyla aynı durmasın diye (Selim, 8 Aralık 2026); kart yok: oyunun resmi tek başına kutu, adı ve yıldızı altında sayfanın zemininde (Selim, 8 Aralık 2026: parlak degrade zemin "renkleri baya kötü", kutu + resim + ad + boşluk "kartlar dandik", resim üstte renkli bantta yazı da beğenilmedi), köşeler 16 px, sıradaki ders kartı da (22 px "çok geldi"); sıra sınıfa göre, Kotlin'in öneri sırasıyla, sınıfına uymayan oyun sonda: `lib/quick.ts`, Selim 7 Aralık 2026), `/games` Oyunlar, `/learn` Öğren,
`/profile` Profil (Kotlin'de ayrı pencereydi). Oyun listesi tek yerde: `components/games.tsx`.
Oyun girişlerinin altı tek yerden: `StartDock` (`components/game/GameParts.tsx`): yarım tur varsa ana düğme "Devam et"
(nerede kaldığı üstünde), "Yeni tur" yanında sakin ve sorar; yoksa "Başla". Yarım tur kartı + ayrı başlat düğmesi
reddedildi (kullanıcı, 6 Aralık 2026). İşlemler'de alt düğme yok, modlar başlatır.

Profil bizim tasarımımız (üstte sosyal profil başı: avatar, ad, altında yalnız sınıf (sayılar istenmedi), "Profili düzenle" →
ad ve sınıf tek pencerede, kullanıcı 6 Aralık 2026; kişiselleştirme, ses anahtarları ve seviye kaydırıcıları, istatistik
kutuları → oyun oyun liste); kullanıcı, 6 Aralık 2026: bir ara Kotlin'in `ProfileActivity`'sine çevrildi, "bizim profil
tasarımımız daha iyiydi, ben avatarları al demek istemiştim" denince geri döndü. Kotlin'den alınanlar: avatarlar ve
Avatar 3.0 → `/profile/avatars` (koleksiyon kartı, kartlar, atölye: görünüş / aksesuar / efekt / rozet, satın alma soruları;
içerik Kotlin'in, görünüş uygulamanın teması: `world`, `bg-card`, `Segmented`, `Button`, `Dialog`; Kotlin'in lacivert
paleti reddedildi), sesler (`SettingsScreen`'in ses ayarları profilde; ayrı ayarlar sayfası yok). Avatarlar Kotlin'in Lottie dosyaları (`public/avatars/lottie/`,
`lottie-web` SVG oynatıcısı; galeride %60'ta durur, Kotlin %25'te duruyordu ama orada İşlem Canavarı boş kare; seçilen
oynar), Kaşif'in kıyafetleri `explorer-*.webp`; görünüşler Lottie renklerini `lib/avatar-style.ts`'te Kotlin'in
`Avatar3LottiePalette`'i gibi değiştirir (11 numara resim dizisi, değişmez; Kotlin'de de). Arka planlar ayrıldı
(kullanıcı, 6 Aralık 2026): 7'nin gökyüzü ve bulut katmanları silindi, 11'in beyaz JPEG kareleri saydam WebP oldu
(kenara bağlı beyaz silindi, yer gölgesi koyu yarı saydam kaldı); Kotlin'den yeniden kopyalanırsa bu iş tekrar yapılır. Karakter tek çerçevede
(`CharacterStage`, en fazla bir halka; Kotlin'in üç iç içe halkası kullanıcı tarafından reddedildi). Sesler Kotlin'in `mm2_*.wav`
dosyaları ve macera teması (`public/sounds/`, `lib/sound.ts`; müzik %28, efekt %76, oyunda müzik yarıya iner, ilk dokunuşta
başlar). Yıldız: harcanabilir = kazanılan − harcanan (`lib/avatars.ts`), ilerleme yıldızı düşmez; süre `LevelRecord.seconds`
(koşu başı en çok 30 dk). 7-15 yıldızla ve Premium'la (aşağıda Premium), galaksi görünüşü ücretsiz; Premium'a her gün 5
yıldız (`Wallet.bonus`); mağaza süzgeci Tümü / Açtıklarım / Kilitliler.

Günün patikası (kullanıcı, 6 Aralık 2026; Kotlin'in `DailyTaskManager`'ı yerinde iyileşti, yeni sistem değil): `lib/daily.ts`,
`/daily`, ana sayfanın üstünde kart. Her gün tarihten aynı patika: 4 ayrı oyun durağı (7 Aralık 2026'ya kadar 3) (kısa oyunlar 1-2 tur, uzunlar 1) + bir
ders durağı (herhangi bir Öğren dersini bitirmek; yeri güne göre, kullanıcı 7 Aralık 2026), sonda sandık. Kotlin'in
"herhangi bir oyun" durağı yerine belirli bir oyun daha (Selim, 7 Aralık 2026: "belirli olsun"; o günden kalmış patikada hâlâ sayılır). Sahne her gün değişir (7 sahne), yol durak bittikçe altına boyanır, duraklar
istenen sırayla biter. Sınıf süzgeci Kotlin'in `DailyQuestGradePolicy`'si. Her bitiş `game-store`'un `finish`'inden işlenir;
durak 1, sandık 3 harcanabilir yıldız, yıldız defterine `daily.<gün>` olarak girer (bakiye ve mağaza ayrıca bilmez). Sandık
kendiliğinden açılmaz (Selim, 7 Aralık 2026: "sandığı nasıl alacağım"): bütün duraklar bitince parlar, çocuk dokununca
açılır ve 3 yıldızı verir (`openChest`, `DayPath.opened`). Açılış ayrı bir an, Clash Royale'deki gibi (Selim, 7 Aralık
2026; `components/daily/ChestOpening.tsx`): tam ekran, sallanan sandık, dokununca kapak patlar, her dokunuşta bir yıldız
yuvasına uçar. İçindeki baştan belli (boş yıldız yuvaları), rastgele ödül yok; çocuk uygulamasında şans kutusu olmaz. Her oynanan gün `mm.daily.history`'de (son 400 gün); `/daily`'de
patikanın altında ay takvimi ("Biten patikalar": biten gün sandığıyla, başlanmış gün kaç durakta kaldığıyla), gün
`/daily/day?d=<gün>`'de aynı çizimle açılır; açılmadan kalmış sandık orada da açılır, yıldız kaybolmaz. Seri
ve ceza yok, sayaç da yok. Bitiş ekranı (`ResultView`) son turun patikadaki karşılığını bir kez söyler.
## Öğren (7 Aralık 2026)

Kotlin'in `learning/` kataloğu ve `LearnTabScreen` / `LearningPracticeSection`'ı taşındı. Mantık `lib/learn/`: `catalog.ts`
(sınıf başına konular, ~78 ders, aynı id'ler ve sıra, yolculuklar: 2-4. sınıfta yazılmış rotalar, ötekilerde ilk üç konu),
`questions.ts` (beş soru bankasının üreteçleri, sayı aralıkları ve yanlış şık kuralları Kotlin'deki gibi; soru resmini
metinden okumak yerine üreteç sayıları verir, cevabı gösterecek resim yok), `adaptive.ts` (Kotlin'in
`AdaptiveLearningPolicy` + `LearningReviewPolicy`: bant, odak, koçluk, benzer soru, tekrar günü), `progress.ts` (`mm.learn`:
ders başına bitti / en iyi / koşu / tekrar zamanı + yarım koşu, her adımda kaydedilir). Metinler `locales/learn.ts`
(`tr.ts`'e yayılır). Sayfalar: `/learn` (sıradaki ders, tekrar zamanı gelenler, yolculuklar, alana göre konular ve
alanın kapağı: Kotlin'in atlas resmindeki sahneler SVG olarak yeniden çizildi, `components/learn/TopicArt.tsx`; atlas küçük ve bulanıktı, kırpınca şekiller kesiliyordu, kullanıcı 7 Aralık 2026), `/learn/topic/<id>`, `/learn/lesson/<id>` (Keşfet → adım adım
çözümlü örnek + kavram sorusu → 4/8 alıştırma; ipucu, koçluk, iki yanlışta benzer soru), `/learn/lesson/<id>/result`
(sayılar, odak, tekrar günü, yolculuğun sonraki dersi, ilgili oyun, Bilgi sandığı). Resimler `components/learn/LessonArt.tsx`
(ders çizimleri, kesir boyama) ve `QuestionArt.tsx`; renkler Profil'inkiler (uygulamanın `world` zemini, `bg-card`, nötr kenarlık; Kotlin'in okyanus yeşili kullanıcı isteğiyle bırakıldı, 7 Aralık 2026), başlık ve sınıf düğmesi kaydırırken üstte sabit (`.world-top`). Yatay kayan şeritler ortak `.strip` sınıfıyla (`globals.css`: yalnız yana kayar, ilk kart sayfanın yazı hizasından başlar). Dersler kendileri yıldız vermez
(Kotlin'de de yok); günün patikasındaki ders durağı verir. Ana sayfada patikanın altında "Sıradaki ders" kartı
(`components/learn/NextLessonCard.tsx`). Bilerek alınmayanlar: Gelişim Raporlarım (veli ekranlarına, `tasks/lists/1-ideas.md`), Kotlin'in stüdyo kayıtları
(APK'da hiç yoktu), bant adları ve "müfredatın tamamı değildir / sertifika değildir" notları, resimlerin altındaki
açıklama cümleleri.

Sesli anlatım, kavram gezginleri, konu arama ve alan süzgeçleri Kotlin'den alındı (Selim, 7 Aralık 2026); üçü de
ücretsiz (Kotlin'de de). Anlatım `lib/narrator.ts`: cihazın çevrimdışı Türkçe sesi (bulut ses yok; yoksa düğme de yok),
telefonda @capacitor-community/text-to-speech 8.0.2, webde `speechSynthesis`; matematik metni `lib/learn/speech.ts` ile
okunur hâle gelir ("3/8" → "sekizde üç"). Derste "Dinle / Durdur"; 1-2. sınıfta her adım kendiliğinden okunur,
geri bildirim ve ipucu her sınıfta okunur; yalnız Ses Efektleri açıkken, müzik o sırada kısılır. Kavram gezgini konu
sayfasında, kazanımlarla dersler arasında (`components/learn/ConceptExplorer.tsx`, `lib/learn/explorer.ts`): 1-4.
sınıfta sayı doğrusu ya da şekil, 5-8. sınıfta konuya göre 13 tür örnek; ders bitirmez, yıldız vermez. Öğren'de çipler
(Hepsi, alanlar, Bitirmediklerim; süzgeç adreste `?area=&left=1`) ve 3. sınıftan itibaren arama düğmesi; arama ayrı
sayfada (`/learn/search?q=`, Türkçe harfler katlanır, ders adlarında da arar, boş aramada sonuç yok).

## Premium (7 Aralık 2026)

Kotlin'deki kurallar (`services/payments/*Policy.kt`, `LearningAccessPolicy`, `DailyGameLimitService`,
`DailyPremiumBonusService`) `lib/premium.ts`'te: ücretsizde her oyun Temel (Orta ve Zor Premium: Kesir, Zaman, Örüntü,
Dört İşlem, Geometri, Balon, Uzay, Sayı Avı; Orman, Labirent, Pazar, Klasik macera değil), Pazar'ın ilk 3 dükkânı, Labirent
günde 5 yeni tur, ilk 6 karakter, her sınıfta 2 ders (ilk konunun ilk dersi + başka alandaki ilk konunun ilk dersi).
Hiçbir şey geri alınmaz: başlanmış ders açık kalır (`lib/learn/access.ts`), alınmış karakter kalır, açık kalmış tur
sürer. Kilit ekranda: zorluk seçicide kilit, kilitli zorluğun sayfası soluk ve üstünde "Premium ile açılır"
(`TierPager locked`), başlat düğmesi yerine "Premium ile aç" (`StartDock locked`, `PremiumButton`). Zorlukların başında
rütbe işareti (`components/game/Rank.tsx`: Temel bir, Orta iki, Zor üç şerit; Çok Zor şeritle çizgi, Uzman yıldız).

Satın alma Play'den, Kotlin'in ürünleriyle (`lib/billing.ts`, @capgo/native-purchases): ömür boyu
`matematik_macerasi_premium`, abonelik `matematik_macerasi_premium_subscription` (`monthly`, `yearly`). Kotlin'de alan
kendiliğinden geri gelir: uygulama açılınca ve öne gelince Play'e sorulur (`components/PremiumHost.tsx`), iade edilen
gider, abonelik Play'e ulaşılamazsa bir hafta sürer. Satın alma doğum yılıyla açılan büyüklerin kapısının arkasında
(`components/ParentGate.tsx`; matematik sorusu değil, çocuk çözer). Sayfa `/premium`, profilde satır. Web'de satış yok
("telefondaki uygulamadan"). Premium kodları `lib/premium-code.ts` (Yiğit'in Cloudflare Worker'ı `commercial/cloudflare-premium`, Kotlin
reposunda; RSA imzalı lisans, 60 gün + 7 gün). Kalanlar `tasks/lists/4-todo.md`: iOS.

Sunucuda doğrulama (10 Aralık 2026): Ayware'in `purchases` servisi (RevenueCat yerine; ayrıntı Ayware'in CLAUDE.md'si,
paneli Speys Business → Uygulama İçi Satın Almalar). `lib/purchases.ts`: kurulum başına müşteri kimliği (`mm.purchases`,
`DEVICE_ONLY`, hesaba gitmez), satın almada `appAccountToken` olarak gider; açılışta, öne gelince, satın alınca ve geri
yüklerken Play'deki makbuzlar `POST /purchases/matemo/sync`'e gider (girişliyse token'la), cevap `mm.premium.server`'a.
`hasPremium` sunucunun Premium'unu son 7 gün içinde sorulmuşsa sayar (cihazdaki Play cevabının yanında; elle verilen hak
da buradan gelir). Paketler `GET /purchases/matemo/offering`'den (`loadOffers`, yoksa `DEFAULT_PACKAGES`). Makbuz
biçimi paketten: `@speys/store-purchases/client` (`github:speys-app/store-purchases#v0.1.0`; `file:` ile kurmayın,
Bun'ın symlink'lerini Turbopack kabul etmiyor). Yerelde web'deki `/premium` test mağazasından satar (Selim, 10 Aralık
2026: "localde deneme amaçlı buraya demo şeyleri koyalım"): Ayware'in yerel backend'i `testStore` derse aynı planlar
fiyatsız ("Test"), aynı büyük kapısı, ödeme yok; satın alma backend'e yazılır, panelde görünür; "Test satın almalarını
geri al" bağlantısı.

**iPhone'da App Store'dan (22 Aralık 2026):** `canBuy` iOS'u da alıyor; ürünler `APPLE_PRODUCTS` (`lib/premium.ts`;
Apple'da taban plan yok, aylık ve yıllık ayrı ürün, "Premium" grubunda; ömür boyu Play'le aynı ad), Ayware'de
`purchases/migrations/4_matemo_apple.up.sql`. iOS'ta Apple'ın cevabı `isActive` / `revocationDate` (Play'in
`purchaseState`'i yok). Abonelik satırının altında Apple'ın koşul metni ve standart EULA bağlantısı (kural 3.1.2), mağaza
adı metinlerde `{store}`. Premium kodu iOS'ta yine yok. Aşağıdaki gizleme `IOS_SELLS` kapatılırsa geri gelir.

Eskiden: iPhone'da Premium yok, gösterilmez de (Selim, 8 Aralık 2026: kilitli gösterip açılamaması yerine "premium olan şeyleri
tamamen kaldırsak"; App Store 2.1). `lib/premium.ts` `premiumHiddenHere` (iOS'ta telefon uygulaması; çağrıldığı anda
okunur, prerender'da ve webde false) ve `usePremiumHidden` (bunun yanında hidrasyon sonrası ve Premium yok): zorluk
seçici ve sayfalar (`Segmented`, `TierPager`, İşlemler'in kendi seçicisi) kilitli zorluğu göstermez, gizli seçim ilk
görünene döner; tek zorluk kalınca seçici yalnız başlık; tablolar (`makeBoard`'un dördüncü argümanı `{ game }`, Pazar'da
`{ place }`) gizli zorluk ve dükkânları hedeflerden, `total`, `perTier`, "sıradaki" ve altın tikten çıkarır (sonsuz tur
bütün yerleri ister, `endlessOpen` değişmez); Pazar'da 4-10. dükkân, tezgâh ve sonsuz tur yok; Labirent'te gün dolunca
başlat soluk ve basılmaz; karakterlerde 7-15 yok; Öğren'de yalnız açılan dersler, sayılar onlara göre, kilitli ders
içeren yolculuk yok, dersi kalmayan konuda Dersler bölümü yok; oyun listesi ve ana sayfanın sayaçları `levelsHere`
(`games.tsx`, oyun başına `free`); Profil'de Premium satırı yok, `PremiumButton` çizilmez, kilitli yer `premiumPath`
ile Premium yerine kendi sayfasına döner. `/premium` adresle açılırsa "Premium yakında burada." App Store satın alması
bağlanınca (`canBuy` iOS'u da alınca) `premiumHiddenHere` kalkar.

## Veli hesabı (9 Aralık 2026)

Hesap Ayware backend'inde (`apps/ayware`), giriş Ayware'in kendi Firebase projesinde (`ayware`), Speys'teki gibi (Selim:
"giriş sistemi Speys'teki gibi olsun, callback'li"). Firebase'in web ayarı kodda (`frontend/lib/firebase-config.ts`, gizli
değil; .env değil ki her derleyen makinede aynı olsun), telefon dosyaları `android/app/google-services.json` ve
`ios/App/App/GoogleService-Info.plist` (Xcode projesine kaynak olarak bağlı). Analytics yok (çocuk uygulaması).

- `frontend/lib/account.ts`: iPhone'da `@capacitor-firebase/authentication` (Google ve Apple yerel); Android'de Google
  sistem tarayıcısında (`@capacitor/browser`), Google `https://matematik.speys.site/auth/callback`'e döner
  (`app/auth/callback`), o sayfa anahtarı `com.yigit033.matematikmacarasi://auth#id_token=…` ile uygulamaya verir
  (AndroidManifest'te), uygulama `signInWithCredential` ile girer; giderken saklanan `state` dönüşte eşleşmezse giriş
  reddedilir. Android'de SHA-1 gerekmez (Google'ın web istemcisi), Apple yok. Webde Firebase'in açılır penceresi.
  Firebase yalnız bu cihazda giriş yapılmışsa ya da hesap sayfası açılınca yüklenir (`AccountHost`).
- **Speys ile giriş (10 Aralık 2026), en üstte, Speys logolu (`components/SpeysSignInButton.tsx`):** Firebase Speys'i
  tanımıyor. `openSpeys` Speys'in izin ekranını PKCE ile açar (istemci `matemo`, izin yalnız ad ve e-posta; uygulamada
  tarayıcıda, webde aynı sekmede). Speys kodu `matematik.speys.site/auth/speys`'e (`app/auth/speys`; yerelde
  `localhost:5150/5180/5190`) döndürür: `state` `app.…` ise sayfa kodu `…://auth#provider=speys&code=…` ile uygulamaya
  verir (iPhone'da şema `Info.plist`'te), `web.…` ise girişi orada bitirir. `finishSpeysSignIn` kodu ve saklanan
  doğrulayıcıyı Ayware'in `POST /auth/speys`'ine yollar, dönen Firebase custom token'la girer; sonrası Google'daki gibi.
  Speys adresi `NEXT_PUBLIC_SPEYS_API`, dev'de `http://localhost:8000` (Speys'in kendi `bun run dev`'i), canlıda Speys'in
  bulutu; Ayware backend'i de aynı eşleşmeyi kullanır. Dönüş adresleri üç yerde aynı: burada `SPEYS_RETURN_ORIGINS`,
  Speys `backend/assistant/oauth.ts` → `SIGN_IN_CLIENTS`, Ayware `backend/lib/speys.ts`.
- `frontend/lib/ayware.ts`: backend adresi `NEXT_PUBLIC_AYWARE_API`, dev sunucusunda `http://localhost:8010`; boşsa hesap
  hiç gösterilmez. Canlı derlemede bugün boş: backend'in bulut ortamı yok ve gizlilik metni hâlâ "hesap yok" diyor.
  Gizlilik metni güncellenmeden ve backend'in bulut adresi buraya yazılmadan hesap yayına çıkmaz.
- Ekran: Profil → Veli hesabı (`/profile/account`), doğum yılı kapısı yok (Selim, 9 Aralık 2026: "şunu kaldır"; Premium'unki duruyor); girişsizken Speys / Google / Apple, girişliyken
  hesap, çıkış, en altta küçük gri "Hesabı sil" (SİL yazarak; `DELETE /me`, sonra Firebase kullanıcısı).
- **İlerleme hesapta (Selim, 9 Aralık 2026: "bu cihazdaki ilerlemeyi başka cihazda da gösterebilmeliyim"):**
  `frontend/lib/sync.ts` + `lib/sync-merge.ts` (testli). Cihaz hesabın bir çocuğuna bağlanır (Ayware `matemo.children`,
  ilerleme `child_states`'te tek belge + sürüm). İlk girişte hesapta çocuk yoksa cihazın adı ve sınıfıyla açılır; varsa
  hesap sayfası "Bu cihazdaki ilerleme kimin?" diye sorar (çocuklar + "Yeni çocuk olarak ekle"). Belge her `mm.*`
  kaydının ham değeri ve son yazılma zamanı; cihazda kalanlar `DEVICE_ONLY` (hesap, Premium ve kod lisansı, ses,
  hatırlatma, geri yığını, OTA…) ve süren tur (`.run`) ile sonuç sayfası (`.last`). Birleşme: kayıt başına son yazan
  kazanır, silme `null` olarak gider; yıldız defteri (`mm.stars`) ve oyunların rekorları (`.records`) iki tarafın en
  iyisini tutar. Ne zaman: uygulama açılınca, öne gelince, açıkken 2 dakikada bir, yazdıktan 4 sn sonra, arka plana
  giderken bekleyen varsa. Başka cihaz önce kaydetmişse (`saved: false`) yeniden okuyup birleştirir. `storage.ts`
  yazınca `watchWrites` ile haber verir; hesaptan gelen `writeSynced` ile yazılır. Yer: `mm.sync` (yazılma zamanları,
  bağlı çocuk). Çıkışta bağ kalır (aynı hesapla dönünce sürer), hesap silinince unutulur; çocuk başka cihazda
  silinmişse soru yeniden gelir.
- Dışarıda yapılacaklar: Google Cloud → Credentials → web istemcisi (`129407718371-d46mbk…`) → Authorized redirect URIs'e
  `https://matematik.speys.site/auth/callback`; Firebase → Authentication → Authorized domains'e `matematik.speys.site`;
  callback sayfası webe çıkmadan (`bun run deploy`) Android girişi çalışmaz. Apple girişi Apple geliştirici hesabını
  bekliyor. Speys ile giriş için: Ayware'in `FirebaseServiceAccount` secret'ı (Firebase → Project settings → Service
  accounts → yeni anahtar), Ayware migration'ı `4_speys_sub` (`bun run migrate`), Speys backend'inin ve
  `/auth/speys` sayfasının yayına çıkması.

## Telefona özel: hatırlatma, uygulama ikonu, hakkında (7 Aralık 2026)

Kotlin'in ayarlarından, Selim'in isteğiyle; profilde ses anahtarlarının altında, yalnız telefonda (`PhoneRows`).

- **Hatırlatma** (`lib/reminders.ts` saf plan + testi, `lib/notify.ts` @capacitor/local-notifications 9.0.0,
  `components/ReminderHost.tsx`): Kotlin'deki gibi varsayılan açık, 19.00; saat 16-20 arası seçilir. Bugünkü "{n} durak
  kaldı" der ve patika bitince gitmez, sonraki günlerinki "Bugünün patikası hazır"; uygulama her açılış ve kapanışta
  bir haftalığı yeniden kurar (oynamayı bırakan bir hafta hatırlatma alır, sonra almaz). Dokununca `/daily`. İzin, çocuk
  sınıfını seçtikten sonra ilk kurulumda istenir. Bilerek farklı: Kotlin'in 00.05'teki "yeni görevler" bildirimi yok
  (çocuğun telefonu gece çalmasın), tam saatli alarm yok (`SCHEDULE_EXACT_ALARM` manifestten çıkarıldı; Play takvim ve
  alarm dışı uygulamaya istemiyor).
- **Uygulama ikonu** (`/profile/app-icon`, `lib/app-icon.ts`, uygulamanın kendi eklentisi
  `android/.../AppIconPlugin.java`): Kotlin'in dört ikonu (marka, Klasik, Matematik Robotu, Uzay Matematik; robot ve
  uzay Premium, seçili olan Premium bitse de kalır). İkonlar `AndroidManifest.xml`'de Kotlin'in adlarıyla
  `activity-alias` (`.BrandIconActivity`, `.DefaultIconActivity`, `.RobotIconActivity`, `.SpaceIconActivity`): adlar
  değişmez, Kotlin'den güncelleyenin ana ekran kısayolu ve seçtiği ikon bu adlara bağlı. Önizlemeler
  `public/app-icons/` (Android çizimlerinden SVG).
- **Uygulama hakkında**: ad, "Sürüm 2.1.8 (45)" (telefonda çalışan paketin sürümü ve derlemesi, OTA ikisini de
  değiştirir; webde `package.json` → `NEXT_PUBLIC_APP_VERSION`), "© 2026 Ayware Technologies" (Play'deki geliştirici),
  gizlilik politikası satırı ve güncelleme. Gizlilik metninde iletişim aywaretechnologies@gmail.com. Kotlin'in "Bu sürümde neler yeni" penceresi alınmadı.
