# Reklam videoları

Matemo'nun reklam videoları; 22 Aralık 2026'dan beri Ayware kökünde (`video/`), önce `matemo/video/`.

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
- Sesler oyunun kendi dosyaları (`matemo/frontend/public/sounds`); müzik paylaşırken eklenir.

## Zorluk: izleyen çözebilmeli (22 Aralık 2026)

İzleyen veli 3 saniyede kafadan çözemiyorsa video etkisiz: 68 × 59 gibi bir soruyla kimse uğraşmaz, kaydırıp geçer.
Soru, izleyenin "bunu bilirim" deyip denediği ama bir an düşündüğü zorlukta seçilir (203 + 259, 7 × 8, 72 ÷ 9 gibi).
Dört soru arasında hafif yükselen bir denge olur; hepsi kolay ya da hepsi uğraştırıcı olmaz. Sınıf ve seviye buna göre
seçilir, oyunun o anki müfredatı değil izleyen ölçüdür. Selim'in en sevdiği `001-uzay-dort-islem` bu dengede.

Sorular tohumla rastgele gelmez, tek tek seçilir: her sorunun videoda bir görevi olur (ısınma, tuzak, hız, izleyene
bırakılan soru), yanlış şıklar çocukların gerçek hatalarından gelir (312 − 177'de basamağı ters çıkarıp 245 bulmak gibi).
Tek oyun olsa da video kendini tekrar ediyormuş gibi durmaz: dört soru aynı kalıpta (soru, 3 sn, doğru, sonraki)
art arda gelmez; tempo, sonuç ve kamera sorudan soruya değişir. *(22 Aralık 2026, Selim: "işlemlerin çok dikkatli
seçilmesi lazım", "video tekrar ediyormuş gibi olmamalı, tek oyun bile olsa")*

## Telefon, kamera, tempo (22 Aralık 2026)

- Oyun kırpılmış bir kart değil, gerçek oranlı bir telefonun **bütün ekranında** (uygulamanın üst çubuğu dahil; durum
  çubuğu, Dynamic Island ve ev çizgisi kurguda): ortada yüzen kart "bir garip" duruyordu. Ortak sahnede
  `belge({ kart: { telefon } })`; kayıt `kutu: "main"`, ekran 390 × (844 − 47).
- Ekranın içine yaklaşan kamera yok: içeriği (soruyu, şıkları) kırpıyor. Hareket gerekirse telefonun kendisi oynar
  (yanlışta sarsılma gibi).
- Telefon büyük: ekran 700 piksel genişlik (videonun üçte ikisi); 560'ta yanlar boş kalıyordu.
- İzleyen her soruyu çözmeye vakit bulur: soru başına 2–3 saniye, tuzakta daha uzun. Ama bu vakit boş bekleme
  değildir: parmak şıklar arasında gezer ("düşünür"); yalnız uzatılan bekleme videoyu yavaşlatılmış gösteriyor.
- Oynayan biri gibi oynanır: vurulacak meteor aşağı inene kadar parmak onun altında küçük düzeltmelerle bekler, son
  anda vurur; vuruş anı oyunun fiziğinden hesaplanır (`senaryo.mjs` → `atesAni`, meteorların saati her isabette
  sıfırlanır). Hızlandırmak ya da yavaşlatmak değil: tempo oyundan gelir. *(Selim: "daha çok oynanması lazım, adamın;
  son anda vurması falan")* Cevabı izleyene bırakılan
  soruda kare, bütün şıklar ekrandayken donar (`kurgu.mjs` bunu fizikle denetler).

## Her video başka (22 Aralık 2026)

Videolar yan yana tekrar etmesin *(Selim: "her biri o kadar aynı olmasın, belki arka plan renkleri oyuna göre
değişebilir")*:

- **Zemin oyunun rengiyle:** her videonun zemini ve vurgusu başka, oyunun dünyasından (`tema()` ortak sahnede: açık
  zeminde yazılar koyu). 001 lacivert uzay, 005 açık gökyüzü, 006 krem, 007 orman yeşili, 008 şeftali, 009 gece moru.
- **Kalıp başka:** son anda yakalama (005), tek soru yanılıp düzelterek (006), art arda beş ayrı iş (007), bir
  alışverişin üç kararı (008), bir yolculuk (009). Sonu da başka: izleyene soru, "kaçta takıldın?", övünme, varış.
- **Süre çubuğu gerekmiyorsa yok** (006'da acele yok, düşünme var). Telefonun yazısı küçük kalıyorsa sorunun sayıları
  kancanın altında bir özet satırında (006, 008); oyun sonucu yazmadan geçiyorsa hesap orada yazılır (008).
- **Parmak kayıttaki gerçek dokunuşlarla yürür** (senaryo her dokunuşun anını ve yerini yazar); görevler arası
  oyunun açıklamasının üstünde durmaz, telefonun kenarında bekler.
- **Kayıt kaymamalı:** makine yüklüyken görüntü, sayfanın saatinden 1 saniyeye kadar geride kalabiliyor. Her kurgu
  bir anı görüntüden ölçüp denetler (doğru cevapta değişen yer), kaymışsa "yeniden kaydet" der. `kaydet.mjs` sayfayı
  her karede boyatır (görünmez bir nokta): yoksa olayla değişen sayfada Chrome saniyede birkaç kare veriyordu.
  Makine çok yüklüyken (oyun, ikinci bir Chrome açık) labirent sayfası bir dokunuşu 3 saniyeye kadar geç boyadı;
  yeniden kaydetmek tek çare, yük düşünce kayma 0,1 saniyeye indi. Senaryo her dokunuşun boyandığı anı da yazar
  (`boyandi`), kayıt daha bitmeden kayma görünür.

## Akış

Her video `videolar/<id>/` klasöründe; `<id>` üç haneli sıra numarası ve kısa ad (`002-balon-dort-islem`); yeni video bir sonraki numarayı alır:

1. **Senaryo:** `senaryo.mjs` oyunu localStorage'dan kurar (sınıf, tur; oyunun kendi motoruyla), hamleleri yazar ve
   kurgunun ihtiyaç duyduğu yerleri ölçer (şıkların, balonların, sorunun kutusu).
2. **Kaydet:** Matemo'nun `bun run dev`'i açıkken Ayware kökünden `bun video/araclar/kaydet.mjs video/videolar/<id>`.
   Çıktı `kaynak/oyun.mp4` (1000 piksel genişlik, telefon ekranı 390 CSS pikselin ölçeklisi) ve `kaynak/zaman.json`.
   `kaynak/`, `renders/` ve `.hyperframes/` git'e girmez, komutla yeniden üretilir.
3. **Uygulama ekranları** (kapanıştaki telefonlar): `EKRAN_BOY=800 EKRAN_DEPO='{"mm.grade":4}' bun video/araclar/ekran.mjs
   video/videolar/<id>/assets/ekranlar daily learn` (sınıf videonun sınıfı); telefonun durum çubuğu kurguda çizilir.
   Adresler `/` olmadan yazılır, `ana` ana sayfadır: Git Bash başında `/` olan argümanı Windows yoluna çevirir (araç o
   hâli de tanır).
4. **Kurgu ve render:** video klasöründe `bun kurgu.mjs && npm run check && npm run render`. `kurgu.mjs` zamanları ve
   ölçüleri kayıttan alır, kartın videosunu kırpar, renkleri kayıttan okur; elle girilen ölçü yok. `renders/`'ta
   yalnızca son video kalsın.
5. **Storyboard:** Ayware kökünden `bun video/araclar/storyboard.mjs video/videolar/<id>`: son render'ın gerçek kareleriyle
   `storyboard.html`; sahneler ve açıklamaları videonun `sahneler.json`'unda.
6. **Koruma:** her videonun soruları `matemo/frontend/lib/<oyun>/reklam*.test.ts`'te yazılı. Oyunda yapılan bir değişiklik
   reklamın sorularını ya da kurgunun kullandığı hesabı değiştirirse `bun run test` düşer: video yeniden kaydedilir,
   liste onunla güncellenir.

Kayıt notu: ekran kaydı, sayfa büyük bir değişiklik çizdiğinde (Uzay'da isabetten sonra yeni soru) ~0,3 sn aynı kareyi
tutar; oyunda takılma yok (uzun kare ölçüldü, 10 Aralık 2026). Kurgu o anı görüntüden ölçer, kamera vuruşu onu örter.

## Videolar

| id | oyun | süre |
|---|---|---|
| `001-uzay-dort-islem` | Uzay Macerası, 4. sınıf Zor, Nova, oyunun eski dört işlem soruları (kayıtlı eski uçuş), tohum elle seçildi: 258 − 150 ısınma, 6 × 9 tuzak (önce 56 vurulur), 72 ÷ 9 hız, 107 + 235 izleyene (kare donar, "Bunu sen söyle"). 22 Aralık 2026'da yeniden kuruldu; 7 Aralık'taki ilk hâli `kaynak/eski-2026-12-07.mp4` | 22,1 sn |
| `002-balon-dort-islem` | Balon Patlatma, 3. sınıf, Gökkuşağı: 651 + 80, 77 − 19, 4 × 17, 48 ÷ 8; patlayınca sayılarla çözüm | 21,1 sn |
| `003-zaman-ceyrek` | Zaman Kulesi, 2. sınıf Orta, Gizli Saatler: 6:15, 7:45, 12:15, 12:45; dört sözlü şık ve açıklama | 22,8 sn |
| `004-uzay-tahmin` | Uzay Macerası, 4. sınıf Orta, Pyra, "Yaklaşık sonucu vur": 88 × 98, 69 × 38, 68 × 72, 78 × 82 | 18,2 sn |
| `005-balon-kacmadan` | Balon Patlatma, 3. sınıf Orta, Gökkuşağı, Keşif temposu, tohum 51: 81 + 76 (son anda), 92 − 24 (önce 78: onluk bozma unutuldu), 10 × 46 (hemen), 36 ÷ 6 (kıl payı); açık gökyüzü zemin | 22,6 sn |
| `006-okul-kacta-biter` | Zaman Kulesi, Saat Atölyesi, 4. sınıf Orta, tohum 1: 12:30'da başlayan 45 dk ders, 20 dk teneffüs, 40 dk ders; yelkovan sürüklenir, önce 13:55 (teneffüs unutuldu), sonra 14:15; ikinci görev izleyene; krem zemin, süre çubuğu yok | 19,1 sn |
| `007-oruntu-totem` | Örüntü Ormanı, Hareketli Totemler, 3. sınıf Orta, tohum 1: beş görev art arda (tamamla, boşluk, sırala, kural, bozan taş; sonda önce yanlış taş); "Sen kaçta takıldın?"; orman yeşili | 23,4 sn |
| `008-manav-para-ustu` | Pazar Simülatörü, Güneşli Manav, 2. sınıf Orta, tohum 1: sepet (1 kg patates, 1 kg limon, 2 kg portakal), toplam (önce 45: 2 kilo unutuldu, sonra 59), para üstü 41; "Bunu 2. sınıf yapıyor"; şeftali zemin | 16,4 sn |
| `009-labirent-carpim` | Matematik Labirenti, Köprüler Vadisi, 3. sınıf, tohum 25: 31 adımlık yol, dört kapı 3 × 4, 6 × 5, 9 × 5, 8 × 7 (önce 63); parmak kapıda şıkların altında düşünür; gece moru, kayıt ölçeği 2 | 21,7 sn |

002–004, 10 Aralık 2026'da ortak sahneyle render alındı; 22 Aralık'ta Selim'e göre soruları seçilmemiş ve kalıpları tekrar ediyor, `001` gibi yeniden kurulacak. `004-uzay-tahmin`, oyun yeni müfredata geçince
`001-uzay-dort-islem`'in yerine gelmişti; yeni uçuşlarda dört işlem yok, ama oyun kayıtlı eski uçuşu eski sorularıyla
oynatıyor: `001` bunu kullanır.
