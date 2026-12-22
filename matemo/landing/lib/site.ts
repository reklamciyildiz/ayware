/** Every address of the site starts here (speys.com.tr/matemo). Next adds it to links, not to `<img src>`: use `asset()`. */
export const BASE = "/matemo";

/** The public address, for canonical links. */
export const SITE_URL = "https://speys.com.tr/matemo";

/** The app's Play listing (the Kotlin app's record, kept by the rewrite) and its web version. */
export const PLAY_URL = "https://play.google.com/store/apps/details?id=com.yigit033.matematikmacarasi";
export const WEB_URL = "https://matematik.speys.site";

/** A file in `public/`, with the base path. */
export const asset = (file: string) => `${BASE}/${file.replace(/^\//, "")}`;

/**
 * Where parents write (the support page, speys.com.tr/matemo/support: the App Store's support URL). Ayware's, as
 * in the privacy policy (`frontend/locales/privacy.ts`).
 */
export const SUPPORT_EMAIL = "aywaretechnologies@gmail.com";
