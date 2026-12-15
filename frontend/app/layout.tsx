import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Gate } from "@/components/Gate";
import "./globals.css";

export const metadata: Metadata = {
  title: "Ayware Panel",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="tr">
      <body>
        <Gate>{children}</Gate>
      </body>
    </html>
  );
}
