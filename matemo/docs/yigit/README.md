# Yiğit'in belgeleri

Kotlin uygulamasının (`matematik-macerasi-android`) `docs/` klasöründen, tasarım bilgisi taşıyanlar. Kotlin koduna göre
yazıldılar: dosya adları, sınıf adları ve "durum" satırları o uygulamayı anlatır. Fikir, oynanış ve pedagoji kısmı
yeni uygulamada da geçerli. İçlerindeki başka belge bağlantıları Kotlin deposuna gider. Sprint QA kayıtları, yayın
kapıları ve faturalama kurulumları taşınmadı; Kotlin deposunda duruyor.

## Oyunlar

| belge | ne anlatır | yeni uygulamada |
|---|---|---|
| [Sayı Avı 2.0 — Kayıp Hazine](games/SAYI_AVI_2_0_GDD_V1_ACCEPTED.md) | aynı beceriyi üç farklı yoldan uygulayan keşif akışı | `/games/hunt` |
| [Sayı Avcıları · Kumsal Koyu](games/S1_SAYI_AVCILARI_PREMIUM_GDD_v1.1.md) | 2. sınıf, üçer ritmik sayma ve eş gruplama | `/games/hunt` lobisi, Kumsal Koyu `/games/hunt/beach` |
| [Gizemli Orman](games/S2_2_GIZEMLI_ORMAN_GDD_v1.0.md) | ikinci bölge, dörder sayma | `/games/forest` |
| [Antik Tapınak](games/S2_6_ANTIK_TAPINAK_GDD_v0.9.md) | eş gruplardan çarpmanın ilişkilerine | `/games/hunt` lobisi, `/games/hunt/temple` |
| [Geometri Kalesi](games/S3_0_GEOMETRI_KALESI_GDD_v1_0.md) | şekiller ve geometri, kayıp kristaller | `/games/geometry` |
| [Galaksi Kaşifleri](games/S3_6_GALAKSI_KASIFLERI_GDD_AND_QA.md) | uzayda meteor avı, sürekli soru akışı | `/games/space` |

## Öğrenme

| belge | ne anlatır | yeni uygulamada |
|---|---|---|
| [Müfredat](learning/O1_CURRICULUM.md) | 1-8. sınıf konu ve kazanım düzeni | `/learn`, `lib/learn/catalog.ts` |
| [Ders motoru](learning/O3_LESSON_ENGINE.md) | dersin aşamaları: keşfet, örnek, alıştırma | `components/learn/LessonView.tsx` |
| [Uyarlamalı öğrenme](learning/S2_4_ADAPTIVE_LEARNING_ARCHITECTURE_v1.md) | zorluk bantları, destek sorusu, tekrar günleri | `lib/learn/adaptive.ts` |

## Görsel ve ses

| belge | ne anlatır | yeni uygulamada |
|---|---|---|
| [Avatar 3.0](art/AVATAR_3_0_GDD_AND_ART_STANDARD.md) | karakter koleksiyonu ve sanat standardı | `/profile/avatars` |
| [Ana sayfa brifi](art/HOME_DESIGN_BRIEF.md) | 2.0 ana sayfanın onaylı tasarımı | `/` |
| [Ses yönü](art/S4_4_AUDIO_DIRECTION_AND_DEVICE_QA.md) | sesler ve anlatıcı | `lib/sound.ts` |

## Diğer

- [Gizlilik politikası](gizlilik_politikasi.txt): Play'de yayında olan metin.
