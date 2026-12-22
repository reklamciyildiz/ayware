# App Review notu (ilk hâli 8 Aralık, iOS'un bugünkü hâline göre yeniden 9 Aralık 2026)

Apple ilk gönderimde "Guideline 2.1 - Information Needed" ile ayrıntılı not istedi (Business'a 3 Aralık'ta gelenin aynısı:
`speys-business/docs/magaza/app-review-notes.md`). Aşağıdaki İngilizce metin App Store Connect → App Review Information
→ **Notes** alanına olduğu gibi yapıştırılır (sınır 4000, metin altında); Resolution Center'daki mesaja da "We have added
the requested information to the App Review notes" diye cevap verilir.

8 Aralık'taki not hesabı, `demo@speys.app`'i ve Premium satın almasını anlatıyordu; iPhone sürümünde üçü de yok (hesap
`tasks/lists/4-todo.md`'de bekliyor, Premium `premiumHiddenHere` ile tamamen gizli, CLAUDE.md → Premium). Not
incelemecinin uygulamada göreceğine göre yazıldı. Hesap ya da App Store satın alması gelince 2. ve 3. madde değişir.

## Göndermeden önce

1. **Ekran kaydı**: Selim'in çektiği `~/Downloads/matemo-video.mp4` (9 Aralık 2026; 34 sn, Simulator): ilk açılış
   ("Kaçıncı sınıftasın?") → Ana Sayfa → Yüzlük, Onluk ve Birlik dersi → Öğren → Günün patikası → Matematik Labirenti.
   Notun ilk paragrafı bu videoyu anlatır; video değişirse o paragraf da değişir. App Review Information → Attachment'a
   yüklenir.
2. **App Privacy → "Data Not Collected"**. `store-listing.html` hesap gelecek diye "Yes" diyor; bu sürümde hiçbir veri
   cihazdan çıkmıyor, notla çelişmesin.
3. **Açıklama ve promosyon metni**: `store-listing.py`'deki App Store açıklamasında PREMIUM bölümü, abonelik cümlesi ve
   "Hesap isteğe bağlı" satırları var; iPhone'da ikisi de yok. Bu hâliyle girildiyse çıkarılır (kural 2.3.1: açıklama
   uygulamada olmayanı vaat etmez). Uygulama içi satın alma ürünleri bu sürüme eklenmez.
4. **Sign-in required: kapalı**, inceleme hesabı alanı boş. Hesap olmadığı için demo hesabına gerek yok.
5. 5. maddedeki "kendi ya da lisanslı" sözünü Yiğit'le doğrula: `public/sounds` ve macera müziği Kotlin uygulamasından
   geliyor, nereden alındıkları bilinmiyor.

## Notes (İngilizce, yapıştır)

```
SCREEN RECORDING
The screen recording is attached to this submission. It was recorded on the iOS Simulator running the latest iOS, as we do not have a physical iPhone available at the moment. It starts on first launch with the grade question, then shows the home screen, a lesson, the Learn tab, today's path and the Math Maze game (Matematik Labirenti).

1. PURPOSE AND AUDIENCE
Matematik Macerası (Matemo, "Math Adventure") is a math learning app for children in grades 1 to 8 (about ages 6 to 14) in Turkey, made by Ayware Technologies. Parents give it to their children to practise school math at home. It solves a common problem: math practice on paper is repetitive, and children give up. In Matemo every topic is a game (the four operations, fractions, geometry, time, patterns, money and more, 11 games), with short step-by-step lessons and a short daily path of games and lessons. Questions follow the child's grade. Children earn stars and unlock characters with them. The app is in Turkish only.

2. HOW TO ACCESS THE APP
No login is needed and there is no account, so no demo account is required: the whole app is open from the first launch.
On first launch the app asks "Kaçıncı sınıftasın?" (Which grade are you in?). Choose any grade, for example 3. It then asks for permission to send a daily reminder; allowing it is optional.
Suggested path (tab names are in Turkish):
- Ana Sayfa (Home): "Bugünün patikası" (Today's path). Open it and tap the next stop to play it.
- Oyunlar (Games): the 11 games. Open one, start it with the big button at the bottom and answer the questions.
- Öğren (Learn): lessons by topic. Open a lesson to see a worked example, then practice questions.
- Profil (Profile): the child's name (optional) and grade, characters unlocked with stars, sound settings, the daily reminder and its hour, and the privacy policy, which opens inside the app.
No sample files are needed. The app also works offline.

Paid content: none. This version has no In-App Purchase, no subscription, no checkout and no purchase links. Everything in the app is free.

Children: the app has no ads, no analytics or tracking SDKs, no account, no chat, no user-generated content, no purchases and no links that leave the app. The child's progress and the optional name are stored only on the device and are never sent anywhere. Deleting the app deletes all of it.

3. EXTERNAL SERVICES
- Capgo updater plugin with our own server (hosted on Encore Cloud): updates of the app's web content (HTML, JavaScript, images). The request carries only the app's name, the platform and the build number; no personal data and no device identifier.
- The device's own text-to-speech voice (on device): optional narration in lessons.
- Local notifications (on device, no push server): the optional daily reminder.
No other third-party service or SDK is used, and no AI service runs inside the app.

4. REGIONAL DIFFERENCES
The app works the same in all regions. Its content follows the Turkish math curriculum and is in Turkish.

5. REGULATED INDUSTRY / THIRD-PARTY MATERIAL
The app does not operate in a regulated industry. All characters, pictures, sounds and music are our own or licensed for the app; it contains no third-party trademarks or other protected material.
```
