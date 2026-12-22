import Link from "next/link";
import { copy } from "@/copy";
import { asset, PLAY_URL, WEB_URL } from "@/lib/site";
import { GooglePlayIcon } from "./StoreButtons";

/** The top bar: the app's mark and name (the only logo on the page), the web version and Google Play. */
export function Header() {
  return (
    <header className="bar">
      <div className="bar-in">
        <Link href="/" className="brand">
          <img src={asset("logo.webp")} alt="" width={36} height={36} />
          <span>{copy.name}</span>
        </Link>
        <nav className="bar-links">
          <a href={WEB_URL} className="bar-link">
            {copy.nav.web}
          </a>
          <a href={PLAY_URL} className="bar-play" target="_blank" rel="noreferrer" aria-label={copy.play.big}>
            <GooglePlayIcon />
            <span>{copy.play.big}</span>
          </a>
        </nav>
      </div>
    </header>
  );
}
