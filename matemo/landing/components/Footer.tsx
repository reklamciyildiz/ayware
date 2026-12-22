import Link from "next/link";
import { copy } from "@/copy";
import { PLAY_URL, WEB_URL } from "@/lib/site";

/** Whose app it is (Ayware Technologies) and the links. The name in plain text: the logo is only in the top bar. */
export function Footer() {
  return (
    <footer className="foot">
      <div className="foot-in">
        <p className="foot-name">{copy.name}</p>
        <p>{copy.footer.owner}</p>
        <nav className="foot-links">
          <Link href="/privacy">{copy.footer.privacy}</Link>
          <Link href="/support">{copy.footer.support}</Link>
          <a href={PLAY_URL} target="_blank" rel="noreferrer">
            {copy.footer.play}
          </a>
          <a href={WEB_URL}>{copy.footer.web}</a>
        </nav>
        <p className="foot-rights">{copy.footer.rights}</p>
      </div>
    </footer>
  );
}
