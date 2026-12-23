# Ayware

Ayware Technologies'in backend'i: bütün Ayware uygulamaları için tek hesap sistemi, her uygulamanın verisi kendi
şemasında (ilk `matemo`). Plan ve kararlar Matemo deposunda: `matemo/docs/selim/ayware-hesap-plani.md`
(8 Aralık 2026, Selim ve Yiğit). İskelet 9 Aralık 2026'da kuruldu.

Genel kurallar: arayüz https://rules.speys.site/ui.md, teknik https://rules.speys.site/system.md. İşten önce oku.

## Speys monorepo'sunda (23 Aralık 2026)

Klasör Speys'in monorepo'sunda kökte `ayware/`; `reklamciyildiz/ayware` iki yönlü ayna. Yiğit o depoda çalışır, Selim
monorepo'da; `bun sync ayware` (monorepo kökünde) iki tarafı eşitler. Backend, veritabanı ve bağımlılıklar Speys'ten ayrı.

## Monorepo: Matemo `matemo/` altında (17 Aralık 2026)

Ayware'in uygulamaları bu depoda yan yana: `backend/`, `frontend/` (panel), `matemo/` (Matematik Macerası: uygulama,
landing, android, ios). Matemo git geçmişi olmadan kopyalandı (Selim: "kopyalayalım sadece şu an"); eski klasör
`../matematik-macerasi` ve Yiğit'in deposu `reklamciyildiz/Matematik-Macerasi` henüz duruyor, iş artık `matemo/`'da.
Amaç: panel Matemo'nun sayfalarını doğrudan import edip müşteriye göstersin, yönetim tek yerden. Matemo'nun kendi
kuralları `matemo/CLAUDE.md`. Sırada: `@ayware/matemo` dışa aktarımı, panelde demo sayfası.

**Bun workspace (17 Aralık 2026):** kök `package.json` → `workspaces: backend, frontend, matemo` (adları
`@ayware/backend`, `@ayware/panel`, `@ayware/matemo`), tek `bun.lock`, `bunfig.toml` → `linker = "isolated"`
(Capacitor'ın android/ios projeleri `matemo/node_modules/...`'u arıyor; isolated her üyeye kendi bağlantılarını
verir). Kurulum yalnız kökte `bun install`; üyelerde ayrı `bun.lock` / `package-lock.json` yok. Ortak
bağımlılıklar bütün üyelerde aynı tam sürüm (Next, React, Firebase, TypeScript, Tailwind, `@types/*`): birinde
yükseltilen hepsinde. Firebase 12.19.0'da: 13'e geçmek Matemo'nun `@capacitor-firebase/authentication`'ını 9'a
çıkarmayı istiyor (yerel tarafta bozan değişiklikler), telefonda denenerek ayrı iş. Matemo komutları kökten
Speys'teki gibi önce komut, sonra ad (`scripts/app.ts`): `bun run ios matemo`, `bun run apk matemo`, `bun run mobile matemo`,
`bun run ota matemo`, `bun run deploy matemo`, `bun run deploy landing`; ad verilmezse komutu tek uygulama biliyorsa o
(Selim, 22 Aralık 2026). Geliştirme `bun run dev matemo`. `matemo/`'da eskisi gibi de çalışır.

## Hesaba bağlı değil (Selim, 9 Aralık 2026)

Speys'teki gibi Encore + Supabase. Encore Cloud'a bağlı değil (`encore.app`'te `"id": ""`), Encore yerelde çalışır.
Veritabanı 9 Aralık 2026 akşamından beri bulut Supabase (Selim: "yerel değil, direkt Supabase'e yazalım"); yerel
Docker Supabase (`backend/supabase/config.toml`, proje adı `ayware`) yedek olarak duruyor. Bulut hesapları açılacağı gün Ayware adına
açılır, Speys yönetici olarak eklenir (plan: sonradan devretmek çok zor).

## Çalıştırma

```
cd "/Users/umut/Projeler/Speys Ltd./speys/ayware"
bun run dev admin    # backend (Supabase + Encore 8010) ve yönetim paneli (frontend/, 5250); adsız `bun run dev` da bu
bun run dev matemo   # backend ve Matemo (matemo/frontend, 5150)
bun run dev landing  # Matemo'nun tanıtım sayfası (matemo/landing, localhost:5150/matemo), backend'siz
bun run dev backend  # yalnız backend; bun run dev list hepsini sayar
bun run admin      # yöneticiler; bun run admin <e-posta> [--remove]
```

- Backend'e ihtiyacı olan uygulama 8010'da backend yoksa açar, varsa onu kullanır: `admin` ile `matemo` iki
  terminalde birlikte çalışır (ilk açanı kapatmak backend'i de kapatır). Addan sonra port: `bun run dev matemo 5180`.
  Ayrıntı `scripts/dev.ts` (Selim, 17 Aralık 2026: "bizdeki gibi").
- Komutlar hem `apps/ayware`'de (kök `package.json`, Selim 9 Aralık 2026: "backend'e girmek gerekmesin") hem
  `backend/`'de çalışır; bağımlılıklar kökte tek `bun install` (workspace, yukarıda).

- **Bulut Supabase:** `backend/.env`'de elle `SupabaseUrl`, `SupabaseServiceKey`, `DATABASE_URL` (pooler) varsa
  `bun run dev` Docker'a dokunmaz, Encore'un secret'larını bu değerlerle yazar (`scripts/local-db.ts` → `cloudDb()`),
  bekleyen migration'ları yalnız listeler: uygulamak ayrı adım, `bun run migrate` (Speys'teki gibi doğrudan uygular; yalnız listelemek `--dry-run`, Selim 10 Aralık 2026). Bu modda `db:*` komutları
  kapalı (yerel adres `.env`'deki bulut değerlerini ezmesin). Yerele dönmek: o üç satırı sil.
- Yerel Supabase: `bun run db:start` / `db:stop` / `db:reset` (`scripts/db.ts`). Supabase portları 544xx (API 54421, Postgres 54422,
  Studio 54423): Supabase'in varsayılanlarıyla (543xx) çakışmasın diye.
- `scripts/local-db.ts` `backend/.secrets.local.cue`'yu (Encore'un yerel secret'ları) ve `backend/.env`'i
  (`DATABASE_URL`) yazar; ikisi de git'e girmez. `FirebaseProjectId` ve `FirebaseServiceAccount` elle oraya yazılır, betik onlara dokunmaz.
  Boşken giriş isteyen her uç `unavailable` döner. Yerel modda `bun run dev` `.env`'i yerel adresle yeniden yazar.
- `bun run test`: `lib/` testleri (vitest).
- Encore CLI 1.57.9; güvenlik güncellemesi 1.58.12 var (CLI ortak, Speys'i de etkiler; güncellemek Selim'de).

## Yapı

- `backend/accounts/`: hesap listesi `public.users` (`auth_id`: Firebase `uid`; `kind`: `personal` veli,
  `school` okulun açtığı öğrenci hesabı). Supabase panelinde ilk görünsün diye `public`'te. Gateway'in auth
  handler'ı burada (`auth.ts`).
- `backend/matemo/`: Matemo'nun verisi (`matemo` şeması): `children` (velinin çocukları), `child_states` (çocuğun
  cihazdaki `mm.*` kayıtları, tek belge + sürüm numarası).
- `backend/purchases/` (10 Aralık 2026): uygulama içi satın almalar, RevenueCat'in yerine (`purchases` şeması).
  Mağaza doğrulaması `@speys/store-purchases` paketinde (`apps/speys-store-purchases`, açık kaynak
  `github:speys-app/store-purchases#v0.1.0`; yeni sürüm: pakette etiket, burada `#v<sürüm>`). Katmanlar RevenueCat'teki
  gibi: `entitlements` (Premium gibi hak) ← `products` (mağaza ürünü, hangi hakları verdiği); `offerings` →
  `packages` (uygulamanın gösterdiği paket: Play ürünü + base plan, Apple ürünü); `customers` (kurulum başına rastgele
  UUID; Apple `appAccountToken`, Play `obfuscatedExternalAccountId`; giriş yapılınca hesaba bağlanır, hesabın
  kurulumları hakları paylaşır; bir satın alma başka müşteriden gelirse gönderene geçer); `purchases`; `grants` (elle
  verilen hak); `events` (mağaza bildirimleri, tekrar gelen atlanır). Uygulamalar `purchases/apps.ts` → `PURCHASE_APPS`.
  Uygulamanın uçları: `GET /purchases/:app/offering`, `POST /purchases/:app/sync` (`{customer, receipts}`, giriş
  isteğe bağlı) → aktif haklar. Mağaza bildirimleri `POST /purchases/:app/apple` ve `/purchases/:app/play/<PlayNotificationToken>`.
  Yönetim `/admin/purchases/...` (`admin.ts`): Ayware'in panelinden yönetici hesabıyla (`role = 'admin'`), ya da
  `X-Admin-Key` = secret `PurchasesAdminKey` ile (Speys Business'taki eski bağlantı yolu). Hakların hesabı
  `lib/entitlements.ts` (saf, testli). Secret'lar: `PurchasesAdminKey`, `PlayNotificationToken` (`bun run dev` yoksa
  üretir), `PlayServiceAccount` (Play Console servis hesabı, tek satır JSON, elle; boşken Play doğrulanmaz).
  Test mağazası (`test-store.ts`, 10 Aralık 2026, RevenueCat'in Test Store'u): yalnız yerel backend'de açık
  (`appMeta().environment.cloud === "local"`); `sync`'e `{ store: "test", productId, plan }` gelir, ödeme ve mağaza
  yok, `test` / `sandbox` olarak kaydolur, Play ürününün açtığını açar. `offering` cevabında `testStore`; geri almak
  `POST /purchases/:app/test/reset`. Bulutta reddedilir.
- `frontend/` (10 Aralık 2026, Selim: "Business'la uğraşmayalım, Ayware içine bir yönetici paneli"): Ayware'in
  paneli, Next (5250; `bun run dev` backend'le birlikte açar, `scripts/panel.ts`, Selim: "bun run panel demek gerekmesin"; yedek 5180, 5190). Giriş Matemo'daki gibi Ayware hesabıyla:
  Speys ile (istemci `ayware-panel`; Speys bu istemciye Matemo'nun kişi kimliğini verir, `subjectGroup`, böylece hesap
  aynı), Google, Apple (Selim: "yöneticiler Speys ile girmek zorunda olmasınlar"). Açılması `GET /me` → `admin`
  (`public.users.role`); yöneticiyi `bun run admin <e-posta>` yapar (`scripts/admin.ts`; hesap önce panele bir kez
  girmiş olmalı). Şimdilik tek bölüm: Satın almalar (uygulamalar `/`, `/purchases/overview|catalog|customers?app=`);
  sayfalar Speys Business'taki "Uygulama İçi Satın Almalar"dan alındı, çağrılar doğrudan backend'e gider
  (`app/purchases/shared.tsx`). Metinler `locales/tr.json`. Koyu tema, tek vurgu Matemo'nun sarısı. Yeni yönetim işleri
  (hesaplar, okullar) aynı panele bölüm olarak girer.
  **Panelin yüzü (15 Aralık 2026, Umut: "iyi seviye bir panel, hem admin hem kurum görünümü iyi olsun"):** kenar çubuğu
  (telefonda alt sekme çubuğu, çekmece yok) bulunulan yere göre değişir (`components/Shell.tsx`): kök (yönetici: Genel
  bakış `/`, Kurumlar `/schools`, Satın almalar `/purchases`; kurum ekibi: kurumları), kurum (`/school/overview|pupils|
  classes|team|licence?id=`), uygulama (`/purchases/overview|catalog|customers?app=`). Hesap sağ üstte. Genel bakış
  (yönetici): satılan yer, hesap, bu hafta giren öğrenci sayıları ve "dikkat gerektirenler" (lisansı biten ya da bitmek
  üzere olan, lisanssız, yerleri dolan kurum). Kurum genel bakışı yöneticide de ekipte de aynı: lisans ve doluluk, öğrencilerin
  girdiği kurum kodu (kopyala), son girişler, sınıflar, ekip. Ortak parçalar `components/ui.tsx`. `GET /schools` özetine
  `expiredOn` ve `activePupils` (son 7 gün giren) eklendi.
  **Gözden geçirme (17 Aralık 2026, Umut: "iyi bir panel haline getirip SaaS Store'a ilk örnek"; sonra Business'ta
  `business-ayware` kopyası):** açık tema da var (hesap menüsünde Açık/Koyu tema, `lib/theme.ts`, `<html data-theme>`,
  varsayılan koyu); pencere (`Modal`) telefonda bottom sheet; yan panel (`SidePanel`, `data-side-panel`) sağdan kayarak
  gelir, ekran yetiyorsa (≥1400 px) liste onun kadar daralır; hover yazı rengini değiştirmez; seçili satır gri + soldaki
  ince çizgi; her sayfanın sekme başlığı kendi `layout.tsx`'inde (`… · Ayware Panel`).
- `backend/schools/` (14 Aralık 2026, Selim: "Ayware'in ayrı panelini yap"; kurumlara satış): `schools` şeması. Kurum
  (`schools`, öğrencinin gireceği 6 harfli `code`), lisans (`licences`: uygulama + yetki, öğrenci sayısı, iki gün arası;
  yalnız Ayware yöneticisi ekler, `admin.ts` → `LICENSABLE`), ekip (`members`: `manager` / `teacher`; e-postayla
  eklenir, hesabı yoksa `invites`'ta bekler ve `GET /schools` ilk açılışta üyeliğe çevirir), sınıflar, öğrenciler
  (`pupils`: `public.users` satırı, `kind = 'school'`, Firebase kullanıcısı `school:<id>`; kullanıcı adı ve scrypt şifre).
  Öğrenciyi öğretmen açar (sınıf listesi yapıştırılır, yalnız ad + soyadın baş harfi saklanır, `lib/school-accounts.ts`),
  şifre bir kez gösterilir ve kart olarak basılır, unutulanın yerine yenisi verilir. Açılabilecek öğrenci sayısı açık
  lisansların toplamı. Öğrencinin girişi `POST /auth/school` (kurum kodu + kullanıcı adı + şifre → Firebase custom
  token; yanlış denemeler bellekte sınırlı). Lisansın açtığı yetki `purchases/schools.ts` ile `sync`'in cevabına girer
  (`source: "school"`). Panelde `/school/pupils|classes|team|licence?id=`; panel kurum ekibine de açılır (`Gate`).
  Matemo'nun okul girişi ekranı henüz yok.
  **Öğrenci ilerlemesi (15 Aralık 2026, Umut: "tam ürün olması için"):** okul öğrencisinin hesabı da Matemo'nun
  ilerleme uçlarını kullanır: `GET /matemo/children` öğrenciye ilk çağrıda kendi tek çocuğunu açar (adı kurumdaki adı),
  durum uçları (`GET|PUT /matemo/children/:id/state`) `personal` ve `school` hesaba açık, çocuk ekleme / değiştirme /
  silme yalnız veliye. Her kayıtta `lib/progress-summary.ts` (saf, testli) belgeden öğretmenin okuyacağı özeti çıkarıp
  `child_states.summary`'ye (migration `matemo/2_summary`) aynı kayıtla yazar: yıldız, biten ders ve doğruluk, oyun
  turu ve süre, takıldığı konular (`focus`), oynadığı günler. Kurumun ekibi `GET /schools/:id/progress`'le okur
  (`schools/progress.ts`); belgenin kendisi hesapta kalır. Panelde öğrenci listesinde "Bu hafta" sütunu ve "Rapor indir"
  (CSV), öğrenci penceresinde ilerleme, genel bakışta "Takılınan konular" (`app/school/progress.tsx`). Matemo tarafında
  okul girişi ekranı ve öğrencinin çocuğunu girişte kendiliğinden bağlaması yapılana kadar özetler boş kalır.
  **Ödevler (15 Aralık 2026):** ekip bir sınıfa ya da bütün kuruma ders verir, isteğe son gün ve not (`schools.assignments`,
  migration `schools/2_assignments`; `GET|POST /schools/:id/assignments`, `DELETE …/:assignmentId`, `schools/assignments.ts`).
  Dersler Matemo'nun kimlikleriyle tutulur; panelin ders listesi `frontend/lib/matemo-lessons.json` (Matemo'nun
  `lessonsFor(sınıf)`'ından üretildi; Matemo'da ders eklenince yeniden üretilir). Öğrencinin uygulaması kendininkileri
  `GET /matemo/assignments`'tan okur (`matemo/assignments.ts`: sınıfının ve bütün kurumun, son günü geçmemiş olanlar);
  Matemo'da bunu gösteren ekran henüz yok. "Bitirdi" özetteki `lessonIds`'ten okunur (`lib/progress-summary.ts`), yani
  ödevden önce biten ders de sayılır; ders başına bitiş zamanı Matemo'nun kaydında yok. Panelde `/school/assignments?id=`.
- `backend/lib/`: servislerin ortak kodu, Encore'suz test edilebilir (`id-token.ts`, `firebase.ts`).
- `scripts/`: yerel veritabanı, migration, dev.

## Kurallar

- **Giriş Firebase'de (Selim, 9 Aralık 2026):** oturum ve giriş yöntemi tutulmaz. Uygulama Firebase SDK'sıyla girer,
  her istekte Firebase ID token'ını `Authorization: Bearer` ile yollar; backend Google'ın anahtarları ve
  `FirebaseProjectId` ile doğrular (`lib/firebase.ts`, bağımlılık yok), hesabı `auth_id` (= `uid`) ile bulur, ilk
  istekte açar. Sütun adı sağlayıcıya bağlı değil: sağlayıcı değişirse şema değişmez.
- **Speys ile giriş (10 Aralık 2026), tek giriş ucu:** Firebase Speys'i tanımıyor. Uygulama Speys'in izin ekranından
  dönen kodu PKCE doğrulayıcısıyla `POST /auth/speys`'e getirir; backend kodu Speys'te çevirir (`lib/speys.ts`, Speys
  adresi sabit: yerelde 8000, bulutta canlı), hesabı bulur ya da açar (`accounts/speys.ts`: önce `speys_sub`, sonra
  doğrulanmış aynı e-postalı kişisel hesap, yoksa yeni, Firebase kullanıcısı `speys:<id>`) ve Firebase custom token
  verir (`lib/firebase-custom-token.ts`); uygulama `signInWithCustomToken` ile girer, sonrası Google'daki gibi.
  Secret `FirebaseServiceAccount` (Ayware Firebase projesinin servis hesabı anahtarı, tek satır JSON); boşken uç
  `unavailable` döner. Speys tarafı: `speys/backend/assistant/oauth.ts` → `SIGN_IN_CLIENTS` (dönüş adresleri iki
  listede aynı tutulur).
- **Veri yalnız backend'den:** her tabloda RLS açık, politika yok; `anon` ve `authenticated`'ın şemalara ve
  `public.users`'a erişimi kaldırıldı (`public`'e Supabase varsayılan olarak yetki verir, yeni tabloda da kaldır).
  Backend service key ile bağlanır. Bulut projede Data API → Exposed schemas'a uygulama şemaları (`matemo`, `purchases`, `schools`) eklenir.
- **Hesap silme:** `DELETE /me` hesabı ve bütün uygulamalardaki verisini siler. Uygulama tabloları
  `public.users`'a `on delete cascade` ile bağlanır (mağazalar uygulama içinden silmeyi istiyor). Firebase
  kullanıcısını uygulama kendisi siler.
- **Migration:** `backend/<servis>/migrations/<n>_<ad>.up.sql`, `bun run migrate` (`scripts/migrate.ts`). Her dosya
  bir kez çalışır, çalıştıktan sonra düzenlenmez: değişiklik yeni numaralı dosya olur. Sıra: önce `accounts`.
- **Yeni uygulama:** yeni servis klasörü + kendi şeması. Şemanın adı `supabase/config.toml` → `[api] schemas`'a ve
  `supabase/migrations/00000000000000_schemas.sql`'e de eklenir (PostgREST açılırken şemanın var olmasını istiyor).
  Tablolar `public.users(id)`'ye `on delete cascade` ile bağlanır.
- **CORS:** `encore.app`; Matemo'nun dev portu (5150; yedek 5180, 5190), web (`matematik.speys.site`) ve telefon
  (`https://app.matematik.macerasi`, `capacitor://app.matematik.macerasi`).
