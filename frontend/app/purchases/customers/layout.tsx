import type { Metadata } from "next";
import type { ReactNode } from "react";
import { translate } from "@/lib/i18n";

/** The tab's name for this page ("… · Ayware Panel" from the root's template). */
export const metadata: Metadata = { title: translate("appPurchases.tabs.customers") };

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
