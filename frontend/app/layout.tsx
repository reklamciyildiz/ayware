import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Gate } from "@/components/Gate";
import { themeScript } from "@/lib/theme";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Ayware Panel", template: "%s · Ayware Panel" },
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="tr" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <Gate>{children}</Gate>
      </body>
    </html>
  );
}
