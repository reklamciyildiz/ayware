/**
 * The privacy policy (`/privacy`, https://matematik.speys.site/privacy: the address Play Console links to). Written for
 * the WebView rewrite on 7 December 2026 from the Kotlin app's text (`docs/yigit/gizlilik_politikasi.txt`): no ads, no
 * account, everything on the device. Change it when anything starts leaving the device (an account, a class panel).
 *
 * `privacy.<n>.title` and `privacy.<n>.body`: paragraphs are split by a blank line, a paragraph of `- ` lines is a list.
 * Spread into `tr.ts`; kept apart only because it is long.
 */
const privacy = {
  "privacy.title": "Gizlilik politikası",
  "privacy.updated": "Son güncelleme: 22 Aralık 2026",
  "privacy.intro":
    "Matematik Macerası, 1-8. sınıftaki çocuklar için matematik oyunları ve derslerinden oluşan bir uygulamadır. Bu metin, Android uygulamasının ve web sürümünün (matematik.speys.site) hangi bilgiyi nerede tuttuğunu anlatır.\n\nKısaca: hesap yok, reklam yok, izleme yok. Çocuğun ilerlemesi yalnızca kendi cihazında durur.",
  "privacy.link": "Gizlilik politikası",

  "privacy.1.title": "Veri sorumlusu",
  "privacy.1.body": "Ayware Technologies, İstanbul, Türkiye\n\nE-posta: aywaretechnologies@gmail.com",

  "privacy.2.title": "Cihazda tutulanlar",
  "privacy.2.body":
    "Uygulamanın çalışması için şunlar yalnızca cihazda tutulur:\n\n- Çocuğun kendisi için yazdığı ad ya da takma ad (isteğe bağlı) ve sınıfı\n- Oyun ve ders ilerlemesi: yıldızlar, bitirilen seviyeler, rekorlar, oynanan süre, tekrar günleri\n- Seçilen karakter ve görünüşleri\n- Ses, hatırlatma ve uygulama ikonu ayarları\n- Premium'un açık olup olmadığı\n\nTelefonda bunlar uygulamanın kendi deposunda, web sürümünde tarayıcının yerel deposunda durur. Bize ya da başka birine gönderilmez.\n\nUygulamanın önceki sürümünü kullananların kayıtları, güncellemeden sonraki ilk açılışta yeni sürüme aktarılır. Bu aktarım da cihazın içinde olur.",

  "privacy.3.title": "Toplamadıklarımız",
  "privacy.3.body":
    "- Hesap, e-posta adresi, telefon numarası\n- Gerçek doğum tarihi\n- Konum\n- Fotoğraf, video, ses kaydı; mikrofon ve kamera kullanılmaz\n- Rehber ve sosyal medya bilgileri\n- Reklam kimliği\n\nUygulamada sohbet yoktur, çocuklar birbirleriyle ya da yabancılarla iletişim kuramaz.\n\nSatın almadan önce büyüklere sorulan doğum yılı yalnızca o anda kontrol edilir, hiçbir yere kaydedilmez.",

  "privacy.4.title": "Reklam ve izleme",
  "privacy.4.body":
    "Uygulamada reklam yoktur. Kullanım verisi toplayan analiz ya da izleme aracı kullanılmaz. Önceki sürümdeki ödüllü reklamlar (Google AdMob) kaldırıldı.",

  "privacy.5.title": "İnternet ne için kullanılır",
  "privacy.5.body":
    "Uygulama internet olmadan da oynanır. İnternete yalnızca şu durumlarda bağlanır:\n\n- Güncelleme: Uygulama açılınca sunucumuza yeni bir güncelleme olup olmadığını sorar. Bu istekte yalnızca uygulamanın adı, platform (Android ya da iOS) ve sürüm numarası gider. Güncelleme dosyası Speys'in dosya sunucusundan iner. Her internet isteğinde olduğu gibi sunucu cihazın IP adresini görür. Bu bilgiyi bir kişiyle ya da çocuğun ilerlemesiyle eşleştirmeyiz.\n- Satın alma: Premium Android'de Google Play, iPhone ve iPad'de App Store üzerinden satılır. Ödeme ve hesap bilgilerini Google ya da Apple işler, biz görmeyiz. Uygulama, Premium'un açık olup olmadığını yalnızca mağazaya sorar. Bu bilgilerin nasıl işlendiği Google'ın (policies.google.com/privacy) ve Apple'ın (apple.com/legal/privacy) gizlilik politikalarında anlatılır.\n- Web sürümü: matematik.speys.site Cloudflare üzerinde barındırılır. Cloudflare sayfaları sunarken her web sitesinde olduğu gibi teknik kayıt tutabilir (IP adresi, tarayıcı türü). Web sürümü çerez kullanmaz.",

  "privacy.6.title": "Bildirimler ve sesli anlatım",
  "privacy.6.body":
    "Akşam hatırlatması telefonun kendisinde kurulur, sunucudan gönderilmez. Profil sayfasından kapatılabilir.\n\nDerslerdeki sesli anlatım cihazın kendi Türkçe sesiyle okunur. Metin cihazda kalır, ses kaydı alınmaz.",

  "privacy.7.title": "Satın alma ve büyükler",
  "privacy.7.body":
    "Satın alma ekranı büyüklere sorulan bir sorunun arkasındadır, çocuk kendi başına satın alamaz. Abonelikler Android'de Google Play › Abonelikler, iPhone'da Ayarlar › Apple Hesabı › Abonelikler bölümünden yönetilir ve iptal edilir.",

  "privacy.8.title": "Verileri silmek",
  "privacy.8.body":
    "Bütün veriler cihazda olduğu için siz silebilirsiniz:\n\n- Telefonda: uygulamayı kaldırın ya da Ayarlar › Uygulamalar › Matematik Macerası › Depolama › Verileri temizle\n- Web sürümünde: tarayıcının ayarlarından matematik.speys.site'nin site verilerini silin\n\nBizde kopya olmadığı için silinen ilerleme geri getirilemez. Satın alınan Premium Google Play ya da Apple hesabında kalır ve yeniden yükleyince geri gelir.",

  "privacy.9.title": "Çocukların gizliliği",
  "privacy.9.body":
    "Uygulama çocuklar için yapıldı ve Google Play'in Aileler politikasına ve App Store'un çocuk uygulamaları kurallarına uyar. Çocuktan kişisel veri toplamadığımız ve cihazdan dışarı veri göndermediğimiz için ebeveyn onayı gerektiren bir işlem yoktur. Kişisel Verilerin Korunması Kanunu (KVKK) ve benzer yasalardan doğan haklarınız için bize yazabilirsiniz.",

  "privacy.10.title": "Değişiklikler",
  "privacy.10.body":
    "İleride veriyi cihazdan çıkaran bir özellik gelirse (örneğin ilerlemeyi başka cihaza taşıyan bir hesap ya da öğretmen paneli), bu metin önce güncellenir. O özellik yalnızca büyüğün açık onayıyla çalışır, hesapsız oynamak her zaman açık kalır.",

  "privacy.11.title": "İletişim",
  "privacy.11.body": "Sorularınız ve istekleriniz için: aywaretechnologies@gmail.com",
} as const;

export default privacy;
