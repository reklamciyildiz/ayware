import type { Metadata, Viewport } from "next";
import { Titan_One } from "next/font/google";
import { copy } from "@/copy";
import { SITE_URL } from "@/lib/site";
import "./landing.css";

/**
 * The app's lettering (its mark, the store images): Titan One, picked among six faces set in Turkish. Served from this
 * site (next/font downloads it at build time): the page makes no request to Google.
 */
const titan = Titan_One({ weight: "400", subsets: ["latin", "latin-ext"], variable: "--font-title", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL("https://speys.com.tr"),
  title: copy.meta.title,
  description: copy.meta.description,
  alternates: { canonical: SITE_URL },
  openGraph: { title: copy.meta.title, description: copy.meta.description, url: SITE_URL, siteName: copy.name, locale: "tr_TR" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0284c7",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tr" className={titan.variable}>
      <body>{children}</body>
    </html>
  );
}
