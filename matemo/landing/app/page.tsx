import Link from "next/link";
import { copy } from "@/copy";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { Phone, type Screen } from "@/components/Phone";
import { Signs } from "@/components/Signs";
import { StoreButtons } from "@/components/StoreButtons";
import { asset } from "@/lib/site";

/**
 * speys.com.tr/matemo (8 December 2026). The page looks like the app (rules.speys.site/ui): its sea-and-sky world into
 * navy, white lettering with a navy edge, gold stars, the green button; the real screens in the iPhone frame, the
 * explorer in his three costumes in front of them. Each section shows one screen and says what it does.
 */

/** The explorer's costume standing in front of a section's phone, and on which side. */
const CAST: Partial<Record<Screen, { art: string; side: "left" | "right" }>> = {
  daily: { art: "explorer-forest", side: "right" },
  games: { art: "explorer-classic", side: "left" },
};

export default function LandingPage() {
  return (
    <>
      <Header />
      <main>
        <section className="hero">
          <Signs seed={3} />
          <div className="hero-in">
            <div className="hero-text">
              <h1 className="lettered">{copy.hero.title}</h1>
              <p className="lettered hero-sub">{copy.hero.sub}</p>
              <p className="facts">
                {copy.hero.facts.map((f) => (
                  <span key={f}>{f}</span>
                ))}
              </p>
              <StoreButtons />
            </div>
            <div className="hero-art">
              <img className="meteor" src={asset("art/meteor_3.webp")} alt="" />
              <Phone screen="space" alt={copy.hero.alt} />
              <img className="cast cast-left" src={asset("art/explorer-space.webp")} alt="" />
            </div>
          </div>
        </section>

        {copy.features.map((f, i) => {
          const cast = CAST[f.screen as Screen];
          return (
            <section key={f.screen} className={`feature${i % 2 ? " flip" : ""}`}>
              <div className="feature-text">
                <h2 className="lettered">{f.title}</h2>
                <p>{f.text}</p>
              </div>
              <div className="feature-art">
                <Phone screen={f.screen as Screen} alt={f.title} />
                {cast && <img className={`cast cast-${cast.side}`} src={asset(`art/${cast.art}.webp`)} alt="" />}
              </div>
            </section>
          );
        })}

        <section className="family">
          <h2 className="lettered">{copy.family.title}</h2>
          <dl>
            {copy.family.items.map((item) => (
              <div key={item.title}>
                <dt>{item.title}</dt>
                <dd>{item.text}</dd>
              </div>
            ))}
          </dl>
          <Link href="/privacy" className="more">
            {copy.family.privacy}
            <span aria-hidden="true"> →</span>
          </Link>
        </section>

        <section className="end">
          <Signs seed={8} />
          <div className="end-in">
            <p className="end-facts">{copy.end.facts}</p>
            <h2 className="lettered">{copy.end.title}</h2>
            <StoreButtons />
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
