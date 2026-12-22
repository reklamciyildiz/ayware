import type { CapacitorConfig } from "@capacitor/cli";

/**
 * The phone app. The UI is Next's static export (`frontend/out`, `MM_MOBILE=1`).
 *
 * `appId` is the Play Store listing of the current Kotlin app (`../matematik-macerasi-android`): the rewrite ships as an
 * update to the same listing, so its reviews and the Teacher Approved badge stay. It can't change.
 *
 * `server.hostname` / `androidScheme` own every piece of local data on the phone (progress, stars, grade): never change
 * them once an APK is out (rules.speys.site/system → Telefon uygulamaları). Chosen 7 December 2026, before the first
 * APK: `https://app.matematik.macerasi` (the app's own name, not a real domain: the WebView serves it from the APK).
 *
 * Over-the-air updates (`CapacitorUpdater`, 7 December 2026): Ajanda's settings; the app asks Speys' `/ota/check` itself
 * (`frontend/components/OtaUpdater.tsx`), so the plugin's own auto update is off. `bun run ota` publishes (`scripts/ota.ts`).
 *
 * Native projects: `android/` (`cap add android`; icon and splash are the Kotlin app's `ic_launcher_brand`, versionCode
 * goes on from its 25) and `ios/` (`cap add ios`, 8 December 2026; Swift Package Manager, no CocoaPods). On iOS the
 * WebView's address is `capacitor://app.matematik.macerasi` (iOS can't serve https itself): the same rule, never change
 * it once a build is out. `bun run apk` / `bun run mobile` / `bun run ios` (`scripts/phone.ts`).
 */
const config: CapacitorConfig = {
  appId: "com.yigit033.matematikmacarasi",
  appName: "Matematik Macerası",
  webDir: "frontend/out",
  server: { androidScheme: "https", hostname: "app.matematik.macerasi" },
  // The splash's navy (the Kotlin app's mm_splash_navy, the launch art's own) until the page paints: no white flash.
  android: { backgroundColor: "#072447" },
  plugins: {
    CapacitorUpdater: {
      autoUpdate: false,
      appReadyTimeout: 60000,
      // A new APK starts on its own web build: the plugin drops OTA bundles downloaded for the APK before (8 December 2026:
      // with `false` an APK installed over OTA 2.0.7-b31 kept running that bundle, not its own web code).
      // A newer OTA, if there is one, is fetched again by OtaUpdater.
      resetWhenUpdate: true,
      autoDeleteFailed: true,
      keepUrlPathAfterReload: true,
    },
    // The grown-up's account (frontend/lib/account.ts, 9 December 2026): on the iPhone Google and Apple sign in natively
    // and the session lives in the native Firebase SDK. Android doesn't use the plugin's Google sign-in (Google in the
    // browser instead), so its Google SDK stays out (`rgcfaIncludeGoogle` unset).
    FirebaseAuthentication: {
      skipNativeAuth: false,
      providers: ["google.com", "apple.com"],
    },
  },
  experimental: {
    // Only the Google Sign-In SDK from the auth plugin's optional ones; Facebook's stays out of the app.
    ios: { spm: { swiftToolsVersion: "6.1", packageTraits: { "@capacitor-firebase/authentication": ["Google"] } } },
  },
};

export default config;
