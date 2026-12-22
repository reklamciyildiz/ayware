import type { Metadata } from "next";
import privacy from "../../../frontend/locales/privacy";
import { copy } from "@/copy";
import { DocBody } from "@/components/DocBody";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { SITE_URL, SUPPORT_EMAIL } from "@/lib/site";

/**
 * speys.com.tr/matemo/support: the App Store's support URL (Apple wants a way to reach us on it). The address, the
 * questions parents ask most (`copy.support`), and deleting the data, which is the privacy policy's own section 8,
 * imported so the two pages never differ.
 */
export const metadata: Metadata = {
  title: `${copy.support.title} · Matemo`,
  alternates: { canonical: `${SITE_URL}/support` },
};

export default function SupportPage() {
  const s = copy.support;
  return (
    <>
      <Header />
      <main className="doc">
        <h1 className="lettered">{s.title}</h1>
        <div className="doc-intro">
          <p>{s.intro}</p>
        </div>
        <section>
          <h2>{s.mailLabel}</h2>
          <p>
            <a className="doc-mail" href={`mailto:${SUPPORT_EMAIL}?subject=Matemo`}>
              {SUPPORT_EMAIL}
            </a>
          </p>
          <p>{s.mailHint}</p>
        </section>
        <section>
          <h2>{s.faqTitle}</h2>
          {s.faq.map((item) => (
            <div key={item.q} className="doc-qa">
              <h3>{item.q}</h3>
              <p>{item.a}</p>
            </div>
          ))}
        </section>
        <section>
          <h2>{s.deleteTitle}</h2>
          <DocBody value={privacy["privacy.8.body"]} />
        </section>
      </main>
      <Footer />
    </>
  );
}
