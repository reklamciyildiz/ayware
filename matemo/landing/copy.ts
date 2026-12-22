/**
 * Every word on the landing page (Turkish only for now). Matemo is the new name of Matematik Macerası (8 December 2026);
 * on Google Play it is still listed under the old name, so the page says both once. The app belongs to Ayware
 * Technologies (its developer on Google Play).
 *
 * What the page says is what the app does today (rules.speys.site/ui: no made-up features); the family facts come from
 * the privacy policy (`frontend/locales/privacy.ts`).
 */
export const copy = {
  name: "Matemo",
  oldName: "Matematik Macerası",
  company: "Ayware Technologies",

  meta: {
    title: "Matemo: oyunlarla matematik, 1. sınıftan 8. sınıfa",
    description:
      "Matemo (Matematik Macerası): 1-8. sınıflar için matematik oyunları ve dersleri. Reklamsız, hesapsız, ilerleme çocuğun cihazında. Ayware Technologies.",
  },

  nav: { web: "Webde oyna" },

  hero: {
    title: "Oyunlarla matematik",
    sub: "1. sınıftan 8. sınıfa",
    facts: ["Reklamsız", "Hesapsız", "İnternetsiz de oynanır"],
    alt: "Uzay Macerası: 11 + 21 sorusu, sayılı meteorlar ve gemi",
  },

  play: { small: "İndir", big: "Google Play" },
  web: "Webde oyna",

  features: [
    {
      screen: "daily",
      title: "Her gün yeni bir patika",
      text: "Dört oyun ve bir ders. Patika bitince sandık açılır, yıldızlar çocuğun.",
    },
    {
      screen: "time",
      title: "Matematiği oynayarak öğren",
      text: "Saat, kesir, geometri, alışveriş: her konunun kendi oyunu var.",
    },
    {
      screen: "lesson",
      title: "Konuyu adım adım öğren",
      text: "Her sınıfa dersler: önce keşfet, sonra çözümlü örnek, sonra alıştırma. Takılınca ipucu, istenirse sesli anlatım.",
    },
    {
      screen: "games",
      title: "11 oyun, her sınıfa",
      text: "Uzay Macerası, Balon Patlatma, Sayı Avı, Matematik Labirenti, Pazar ve daha fazlası. Zorluk sınıfa göre büyür.",
    },
    {
      screen: "avatars",
      title: "Yıldız topla, karakter aç",
      text: "Kazanılan yıldızlarla yeni karakterler, kıyafetler, rozetler.",
    },
  ],

  family: {
    title: "Aileler için",
    items: [
      { title: "Reklam yok", text: "Uygulamada reklam da, kullanımı izleyen bir araç da yok." },
      { title: "Hesap yok", text: "Ad, sınıf ve ilerleme yalnızca çocuğun cihazında durur, kimseye gönderilmez." },
      { title: "Satın alma büyüklerde", text: "Satın alma ekranı büyüklere sorulan bir sorunun arkasında." },
      { title: "Öğretmen Onaylı", text: "Google Play'de Öğretmen Onaylı rozetiyle." },
    ],
    privacy: "Gizlilik politikası",
  },

  end: {
    title: "Telefonda geçen süre matematiğe gitsin.",
    facts: "Reklamsız · 1-8. sınıf",
  },

  footer: {
    owner: "Matemo, Ayware Technologies'in uygulamasıdır. Google Play'de adı Matematik Macerası.",
    privacy: "Gizlilik politikası",
    support: "Destek",
    play: "Google Play",
    web: "Web sürümü",
    rights: "© 2026 Ayware Technologies",
  },

  privacy: { back: "Matemo" },

  // speys.com.tr/matemo/support: how to reach us and what parents ask most. Only what the app does today (Android and web);
  // iPhone lines come with the iOS app, the account's with the account.
  support: {
    title: "Destek",
    intro: "Bir sorun mu var, bir sorunuz mu? Bize yazın.",
    mailLabel: "E-posta",
    mailHint: "Yazarken telefonun modelini ve uygulamanın sürümünü (Profil › Uygulama hakkında) eklerseniz daha hızlı yardımcı oluruz.",
    faqTitle: "Sık sorulanlar",
    faq: [
      {
        q: "Premium'u satın aldım ama açık görünmüyor",
        a: "Uygulama açılınca Premium'u Google Play'e sorar; internet açıkken uygulamayı kapatıp yeniden açın. Olmazsa Profil › Premium › Satın alımları geri yükle. Satın alırken kullanılan Google hesabının telefonda açık olması gerekir.",
      },
      {
        q: "Telefonu değiştirdim, Premium gelir mi?",
        a: "Evet. Aynı Google hesabıyla uygulamayı kurun, Premium kendiliğinden gelir. Oyun ilerlemesi ise eski telefonda kalır: bugün hesap olmadığı için ilerleme yalnızca cihazda durur.",
      },
      {
        q: "Aboneliği nasıl iptal ederim?",
        a: "Google Play › Abonelikler'den, ya da uygulamada Profil › Premium › Aboneliği Google Play'de yönet. İptal edilen abonelik, ödenmiş dönemin sonuna kadar açık kalır.",
      },
      {
        q: "Bir Premium kodum var",
        a: "Profil › Premium › Premium kodum var. Kod tek bir cihazda açılır. Kodu başka bir telefona taşımak için bize kodla birlikte yazın.",
      },
      {
        q: "Sınıfı ya da adı değiştirmek istiyorum",
        a: "Profil › Profili düzenle. Sınıf değişince sorular ve dersler yeni sınıfa göre gelir, kazanılan yıldızlar kalır.",
      },
    ],
    deleteTitle: "Verileri silmek",
  },

  notFound: { title: "Bu sayfa burada değil.", home: "Matemo'ya dön" },
} as const;
