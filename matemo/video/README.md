# Reklam videoları

7 Aralık 2026. Velilere Instagram reklamı: videoyu izleyen veli oyunu oynar (oyundan gerçek dört soru, 3'er saniye,
cevap), sonda uygulama ve tek cümle. Skeç, oyuncu çocuk, seslendirme yok. Yöntem Oyundaş'ın sosyal videolarından
(`speys-oyundas/docs/sosyal/KILAVUZ.md`): gerçek oyun ekranı önceden yazılmış hamlelerle kaydedilir, kurgu HyperFrames'le.

## Biçim (10 Aralık 2026, ortak sahne: `araclar/sahne.mjs`)

Görünüş her videoda aynı yerden gelir; videonun `kurgu.mjs`'i yalnız kendi zamanlarını, ölçülerini ve yazılarını verir.

- 1080×1920; her yazı ve oyun 168–1330 piksel bandında: üstünü uygulamanın çubuğu, altını açıklama ve düğmeler kaplar.
- İlk kare kancadır: soru ve kanca yazısı ekranda, siyah ya da logo yok.
- Oyun gerçek kayıttır, yuvarlak köşeli bir kartta, keskin (lanczos, 2 kata kadar). Kamera kartın içindeki sarmalayıcıda:
  cevap anında olaya yaklaşır (patlama, şerit), kart oyunun uzun ekranını gösterecekse aşağı iner (Zaman'da açıklama).
- Yazı Nunito (Türkçe harfleriyle, `araclar/ortak/fonts`), tek vurgu altın. Kanca oturunca kıpırdamaz; her soruda
  başka bir girişle gelir (kelime kelime, satır, griden beyaza), önceki çıkmadan gelmez.
- Süre ve ilerleme tek göstergede: soru başına bir parça; etkin parça 3 saniyede boşalır, son saniyede mercana döner,
  doğru anında altınla dolar.
- 👆 dokunulacak şeyin üstüne gider, önce yanlışlarda gezinir ("düşünür"); hareket edeni izler (balon), sürükler (gemi).
  Tıklama halkası yok: oyunun kendi tepkisi yeter.
- Kapanış: kart küçülüp yeni sahneye taşınır, iki yanında uygulamanın gerçek ekranları; simge, ad, "Reklamsız",
  "1-8. sınıf", tek cümle, Google Play.
- Zemin düz renk (oyun sayfasının kendi zemini) ve kartın arkasında oyunun renginde yerel ışık: koyu zeminde tam ekran
  doğrusal gradyan H.264'te bantlanır.
- Sesler oyunun kendi dosyaları (`frontend/public/sounds`); müzik paylaşırken eklenir.

## Akış

Her video `videolar/<id>/` klasöründe:

1. **Senaryo:** `senaryo.mjs` oyunu localStorage'dan kurar (sınıf, tur; oyunun kendi motoruyla), hamleleri yazar ve
   kurgunun ihtiyaç duyduğu yerleri ölçer (şıkların, balonların, sorunun kutusu).
2. **Kaydet:** `bun run dev` açıkken kökten `bun video/araclar/kaydet.mjs video/videolar/<id>`.
   Çıktı `kaynak/oyun.mp4` (1000 piksel genişlik, telefon ekranı 390 CSS pikselin ölçeklisi) ve `kaynak/zaman.json`.
   `kaynak/`, `renders/` ve `.hyperframes/` git'e girmez, komutla yeniden üretilir.
3. **Uygulama ekranları** (kapanıştaki telefonlar): `EKRAN_BOY=800 EKRAN_DEPO='{"mm.grade":4}' bun video/araclar/ekran.mjs
   video/videolar/<id>/assets/ekranlar daily learn` (sınıf videonun sınıfı); telefonun durum çubuğu kurguda çizilir.
   Adresler `/` olmadan yazılır, `ana` ana sayfadır: Git Bash başında `/` olan argümanı Windows yoluna çevirir (araç o
   hâli de tanır).
4. **Kurgu ve render:** video klasöründe `bun kurgu.mjs && npm run check && npm run render`. `kurgu.mjs` zamanları ve
   ölçüleri kayıttan alır, kartın videosunu kırpar, renkleri kayıttan okur; elle girilen ölçü yok. `renders/`'ta
   yalnızca son video kalsın.
5. **Storyboard:** kökten `bun video/araclar/storyboard.mjs video/videolar/<id>`: son render'ın gerçek kareleriyle
   `storyboard.html`; sahneler ve açıklamaları videonun `sahneler.json`'unda.
6. **Koruma:** her videonun soruları `frontend/lib/<oyun>/reklam.test.ts`'te yazılı. Oyunda yapılan bir değişiklik
   reklamın sorularını ya da kurgunun kullandığı hesabı değiştirirse `bun run test` düşer: video yeniden kaydedilir,
   liste onunla güncellenir.

Kayıt notu: ekran kaydı, sayfa büyük bir değişiklik çizdiğinde (Uzay'da isabetten sonra yeni soru) ~0,3 sn aynı kareyi
tutar; oyunda takılma yok (uzun kare ölçüldü, 10 Aralık 2026). Kurgu o anı görüntüden ölçer, kamera vuruşu onu örter.

## Videolar

| id | oyun | süre |
|---|---|---|
| `balon-dort-islem` | Balon Patlatma, 3. sınıf, Gökkuşağı: 651 + 80, 77 − 19, 4 × 17, 48 ÷ 8; patlayınca sayılarla çözüm | 21,1 sn |
| `zaman-ceyrek` | Zaman Kulesi, 2. sınıf Orta, Gizli Saatler: 6:15, 7:45, 12:15, 12:45; dört sözlü şık ve açıklama | 22,8 sn |
| `uzay-tahmin` | Uzay Macerası, 4. sınıf Orta, Pyra, "Yaklaşık sonucu vur": 88 × 98, 69 × 38, 68 × 72, 78 × 82 | 18,2 sn |

Üçü de 10 Aralık 2026'da ortak sahneyle render alındı, onay bekliyor. `uzay-tahmin`, oyun yeni müfredata geçince
`uzay-dort-islem`'in yerine geldi: eski senaryonun dört işlem soruları artık oyunda yok.
