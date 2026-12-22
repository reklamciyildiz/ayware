import type { Metadata } from "next";
import privacy from "../../../frontend/locales/privacy";
import { DocBody as Body } from "@/components/DocBody";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { SITE_URL } from "@/lib/site";

/**
 * speys.com.tr/matemo/privacy: the app's own privacy policy (`frontend/locales/privacy.ts`, the text the app shows at
 * /privacy and Play Console links to), imported, not copied: one text, the site and the app never differ. Same layout
 * rule as the app's page: paragraphs split by a blank line, a paragraph of `- ` lines is a list.
 */
const SECTIONS = Array.from({ length: 11 }, (_, i) => i + 1);
type Key = keyof typeof privacy;
const text = (key: string) => privacy[key as Key] ?? "";

export const metadata: Metadata = {
  title: `${privacy["privacy.title"]} · Matemo`,
  alternates: { canonical: `${SITE_URL}/privacy` },
};

export default function PrivacyPage() {
  return (
    <>
      <Header />
      <main className="doc">
        <h1 className="lettered">{privacy["privacy.title"]}</h1>
        <p className="doc-updated">{privacy["privacy.updated"]}</p>
        <div className="doc-intro">
          <Body value={privacy["privacy.intro"]} />
        </div>
        {SECTIONS.map((n) => (
          <section key={n}>
            <h2>{text(`privacy.${n}.title`)}</h2>
            <Body value={text(`privacy.${n}.body`)} />
          </section>
        ))}
      </main>
      <Footer />
    </>
  );
}
