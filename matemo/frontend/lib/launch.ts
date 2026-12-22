/**
 * The launch art's cold-launch mark (components/LaunchSplash.tsx). Not a client module: app/layout.tsx (a server
 * component) puts the script in <head> as text.
 */

/** sessionStorage: the art was shown in this run of the app (a reload, an OTA update, doesn't show it again). */
export const LAUNCH_SEEN = "mm.launchShown";

/** Runs in <head> before the page paints: marks a cold launch of the phone app with `<html data-splash>`. */
export const LAUNCH_SCRIPT = `try{var c=window.Capacitor;if(c&&c.isNativePlatform&&c.isNativePlatform()&&!sessionStorage.getItem("${LAUNCH_SEEN}"))document.documentElement.setAttribute("data-splash","")}catch(e){}`;
