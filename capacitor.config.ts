import type { CapacitorConfig } from "@capacitor/cli";
import { KeyboardResize } from "@capacitor/keyboard";

// The iPhone app: a native shell around the live site, so every website update reaches the app
// straight away. Native extras (daily verse notification, lock-screen audio, offline) are added
// on top. cap-shell holds the small pages the app shows on its own: the offline screen.
const config: CapacitorConfig = {
  appId: "com.swamigpt.app",
  appName: "SwamiGPT",
  webDir: "cap-shell",
  // No backgroundColor: iOS then uses its own white or black behind the page, matching the
  // phone's Light or Dark mode like the launch screen (LaunchBackground colour), so no flash.
  server: {
    // CAP_DEV_URL=http://localhost:3311 npx cap sync ios points a Simulator build at the local dev
    // server, to test app features before they're live. Real builds always use the live site.
    url: process.env.CAP_DEV_URL ?? "https://www.swamigpt.com",
    cleartext: Boolean(process.env.CAP_DEV_URL),
    // Shown when the site can't load (no internet and the page wasn't saved before)
    errorPath: "offline.html",
  },
  ios: {
    // swamigpt.com is listed as an app-bound domain (Info.plist), which lets the site's service
    // worker save pages for offline use inside the app
    limitsNavigationsToAppBoundDomains: true,
    contentInset: "never",
  },
  plugins: {
    SplashScreen: { launchShowDuration: 600, showSpinner: false },
    LocalNotifications: { iconColor: "#e3b341" },
    // The page shrinks to sit above the keyboard; MobileChrome hides the tab bar meanwhile, so the
    // Ask box rests right on the keyboard. Light icons on the clock and battery until the site says.
    Keyboard: { resize: KeyboardResize.Native, resizeOnFullScreen: true },
    StatusBar: { style: "DARK", overlaysWebView: true },
  },
};

export default config;
