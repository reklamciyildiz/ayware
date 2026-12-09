# Ayware

Ayware Technologies'in backend'i: bütün Ayware uygulamaları için tek hesap sistemi, her uygulamanın verisi kendi
şemasında (ilk `matemo`). Plan ve kararlar Matemo deposunda: `../matematik-macerasi/docs/selim/ayware-hesap-plani.md`
(8 Aralık 2026, Selim ve Yiğit). İskelet 9 Aralık 2026'da kuruldu.

Genel kurallar: arayüz https://rules.speys.site/ui.md, teknik https://rules.speys.site/system.md. İşten önce oku.

## Hesaba bağlı değil (Selim, 9 Aralık 2026)

Speys'teki gibi Encore + Supabase, ama şimdilik yalnız yerelde: Encore Cloud'a bağlı değil (`encore.app`'te `"id": ""`),
Supabase Docker'da (`backend/supabase/config.toml`, proje adı `ayware`). Bulut hesapları açılacağı gün Ayware adına
açılır, Speys yönetici olarak eklenir (plan: sonradan devretmek çok zor).

## Çalıştırma

```
cd "/Users/umut/Projeler/Speys Ltd./apps/ayware/backend"
bun install
bun run dev        # Supabase'i gerekirse başlatır, migration'ları uygular, Encore'u 8010'da açar
```

- `bun run db:start` / `db:stop` / `db:reset` (`scripts/db.ts`). Supabase portları 544xx (API 54421, Postgres 54422,
  Studio 54423): Supabase'in varsayılanlarıyla (543xx) çakışmasın diye.
- `scripts/local-db.ts` `backend/.secrets.local.cue`'yu (Encore'un yerel secret'ları) ve `backend/.env`'i
  (`DATABASE_URL`) yazar; ikisi de git'e girmez. `FirebaseProjectId` elle oraya yazılır, betik ona dokunmaz.
  Boşken giriş isteyen her uç `unavailable` döner. `bun run dev` `.env`'i yerel adresle yeniden yazar: bulut
  veritabanına migration için `DATABASE_URL`'i komutun başında ver.
- `bun run test`: `lib/` testleri (vitest).
- Encore CLI 1.57.9; güvenlik güncellemesi 1.58.12 var (CLI ortak, Speys'i de etkiler; güncellemek Selim'de).

## Yapı

- `backend/accounts/`: hesap listesi `public.users` (`auth_id`: Firebase `uid`; `kind`: `personal` veli,
  `school` okulun açtığı öğrenci hesabı). Supabase panelinde ilk görünsün diye `public`'te. Gateway'in auth
  handler'ı burada (`auth.ts`).
- `backend/matemo/`: Matemo'nun verisi (`matemo` şeması): `children` (velinin çocukları), `child_states` (çocuğun
  cihazdaki `mm.*` kayıtları, tek belge + sürüm numarası).
- `backend/lib/`: servislerin ortak kodu, Encore'suz test edilebilir (`id-token.ts`, `firebase.ts`).
- `scripts/`: yerel veritabanı, migration, dev.

## Kurallar

- **Giriş Firebase'de (Selim, 9 Aralık 2026):** oturum ve giriş yöntemi tutulmaz. Uygulama Firebase SDK'sıyla girer,
  her istekte Firebase ID token'ını `Authorization: Bearer` ile yollar; backend Google'ın anahtarları ve
  `FirebaseProjectId` ile doğrular (`lib/firebase.ts`, bağımlılık yok), hesabı `auth_id` (= `uid`) ile bulur, ilk
  istekte açar. Giriş ucu yok. Sütun adı sağlayıcıya bağlı değil: sağlayıcı değişirse şema değişmez.
- **Veri yalnız backend'den:** her tabloda RLS açık, politika yok; `anon` ve `authenticated`'ın şemalara ve
  `public.users`'a erişimi kaldırıldı (`public`'e Supabase varsayılan olarak yetki verir, yeni tabloda da kaldır).
  Backend service key ile bağlanır. Bulut projede Data API → Exposed schemas'a uygulama şemaları (`matemo`) eklenir.
- **Hesap silme:** `DELETE /me` hesabı ve bütün uygulamalardaki verisini siler. Uygulama tabloları
  `public.users`'a `on delete cascade` ile bağlanır (mağazalar uygulama içinden silmeyi istiyor). Firebase
  kullanıcısını uygulama kendisi siler.
- **Migration:** `backend/<servis>/migrations/<n>_<ad>.up.sql`, `bun run migrate --apply` (`scripts/migrate.ts`). Her dosya
  bir kez çalışır, çalıştıktan sonra düzenlenmez: değişiklik yeni numaralı dosya olur. Sıra: önce `accounts`.
- **Yeni uygulama:** yeni servis klasörü + kendi şeması. Şemanın adı `supabase/config.toml` → `[api] schemas`'a ve
  `supabase/migrations/00000000000000_schemas.sql`'e de eklenir (PostgREST açılırken şemanın var olmasını istiyor).
  Tablolar `public.users(id)`'ye `on delete cascade` ile bağlanır.
- **CORS:** `encore.app`; Matemo'nun dev portları (5030, 5020, 3040, 3100), web (`matematik.speys.site`) ve telefon
  (`https://app.matematik.macerasi`, `capacitor://app.matematik.macerasi`).
