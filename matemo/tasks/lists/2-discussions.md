# 2-discussions

- [ ] Premium'da Orta ve Zor'un hepsi mi kilitli olsun, yoksa ücretsizde bir kısmı açık mı? (Selim, 7 Aralık 2026). Bugün Kotlin'deki gibi: ücretsizde her oyun yalnız Temel, Orta ve Zor tamamen Premium (`lib/premium.ts` `tierNeedsPremium`). Seçenekler:
  - Hepsi kilitli (bugünkü): ayrım net, Premium'un değeri belli. Ama Temel'i bitiren ücretsiz çocuk o oyunda duvara çarpar; Orta'yı hiç tatmadan bırakabilir.
  - Her zorluğun ilk yeri açık (ilk galaksi, ilk dükkân, ilk bölge): çocuk Orta'yı ve Zor'u tadar, devamı Premium. Yıldız tablosunda zorluğun sonsuz turu yine Premium'la açılır (bütün yerleri ister).
  - Orta açık, yalnız Zor kilitli: ücretsiz deneyim uzun, ama Premium'un oyun tarafındaki karşılığı azalır.
  - Günün patikası her zorluğu açar: patikadaki oyun durağı o gün için kilitli zorlukta da oynanır; her gün bir tadımlık.
