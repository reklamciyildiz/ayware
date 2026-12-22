# Logo

**9 Aralık 2026: simge kaşif ve köpeği** (`kasif-kopek.jpeg`, Gemini, 2048×2048; Selim: "benim attığım olsun", hem
favicon hem uygulama simgesi). Lacivert gece zemini, arkada pusula halkası, havada dört işlem taşı. Pusula bırakıldı.
Bu görselden üretilenler:

- Web sekmesi `frontend/app/icon.png`, `landing/app/icon.png` (256), `apple-icon.png` (180), landing'in üst çubuğu
  `landing/public/logo.webp`, mağaza görsellerindeki logo (`store/store-images.sh screens` bunu `frontend/app/icon.png`'den alır).
- iOS `ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png`, mağaza `store/icon-1024.png`, `store/icon-512.png`.
- Android'in marka simgesi `android/.../drawable-nodpi/ic_brand_mark.webp` (648, 108dp tuvalin tamamı: görsel ortadaki 72dp'de, kenarları dışarı uzatılmış, altta görsel alt köşelerinin mavi gökyüzüne erir, gövdenin rengi altına taşınmaz; tek renkli
  katman yok) ve Profil → Uygulama ikonu'ndaki önizlemesi `frontend/public/app-icons/brand-mark.webp`.
  Yeniden üretmek: `sips -s format bmp -z 432 432 kasif-kopek.jpeg --out pic.bmp`, `node store/icon-bleed.mjs pic.bmp out.bmp 648 432`,
  `sips -s format png out.bmp --out out.png`, `cwebp -q 90 out.png -o …/ic_brand_mark.webp`.

Bilinen eksikler (Selim'e söylendi): 16-32 pikselde çocuk ve köpek seçilmez; görseldeki − pembe, ÷ sarı (uygulamadaki
taşlarla ters).

Kalan, Yiğit'le konuşulunca: reklam videosunun kapanışı.

## Önceki: pusula (7-9 Aralık 2026)

Eski simge (çocuk, köpek, kitap, yazı) 16-32 pikselde okunmuyordu ve köşeleri siyah boyalıydı. Yerine pusula seçilmişti:
macera pusulası, dört yönü dört işlem, **renkli kadran** (`4-renkli-kadran.svg` → `logo.svg`): pirinç halka ve askısı,
kadranda yön harflerinin yerinde renkli taşlar (+ mavi kuzeyde, × mor, − sarı, ÷ pembe), arkalarında pusula gülü,
üstünde ibre, zemin Uzay'ın yıldızlı gece mavisi. `logo.svg`, `logo-kare.svg`, `apple-icon.png` onun dosyaları;
`1`-`3`, `5`, `6` elenen taslaklar; `onizleme.html` büyük ve küçük boyda gösterir.
