import type { Metadata, Viewport } from "next";
import { AccountHost } from "@/components/AccountHost";
import { AppTimeHost } from "@/components/AppTimeHost";
import { AudioHost } from "@/components/AudioHost";
import { BackTracker } from "@/components/BackTracker";
import { LaunchSplash } from "@/components/LaunchSplash";
import { LegacyImport } from "@/components/LegacyImport";
import OtaUpdater from "@/components/OtaUpdater";
import { PremiumHost } from "@/components/PremiumHost";
import { ReminderHost } from "@/components/ReminderHost";
import { LAUNCH_SCRIPT } from "@/lib/launch";
import "./globals.css";

export const metadata: Metadata = {
  title: "Matematik Macerası",
  description: "1-8. sınıflar için matematik oyunları.", // i18n: metadata, Turkish only
};

/** The page draws under the status bar too; headers and bottom bars keep their own safe-area padding. */
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  themeColor: "#0284c7",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // `data-splash` is set by the head script before React runs (LaunchSplash.tsx).
    <html lang="tr" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: LAUNCH_SCRIPT }} />
      </head>
      <body className="font-sans antialiased">
        {children}
        <LegacyImport />
        <LaunchSplash />
        <BackTracker />
        <AudioHost />
        <PremiumHost />
        <ReminderHost />
        <AccountHost />
        <AppTimeHost />
        <OtaUpdater />
      </body>
    </html>
  );
}
