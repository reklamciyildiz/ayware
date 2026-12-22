import { asset } from "@/lib/site";

/**
 * The app's real screen in Speys' landing iPhone frame (rules.speys.site/ui: the same frame everywhere; the store
 * images use it too, `store/store-images.html`): thin black case, Dynamic Island, 9:41 status bar on the screen's own
 * top colour, home line. Its sizes are that frame's at `--k` (1 = 280×560).
 *
 * Screens are `public/screens/<name>.webp`, from `store/screens/` (390 CSS pixels wide, the made-up child of
 * `store/seed.ts`). After new screens: `cwebp -q 82 -resize 780 0 store/screens/tr-<name>.png -o landing/public/screens/<name>.webp`.
 */
export type Screen = "space" | "daily" | "time" | "lesson" | "games" | "avatars";

/**
 * Each screen's top and bottom colour (the status bar sits on the top one; a screen shorter than the phone shows the
 * bottom one under it) and the height of its bottom bar in CSS pixels at 390 wide (tab bar, bottom button), kept at
 * the phone's bottom. 0: none.
 */
const SCREENS: Record<Screen, { top: string; bottom: string; pin: number }> = {
  space: { top: "#132e68", bottom: "#03091b", pin: 0 },
  daily: { top: "#0284c7", bottom: "#082240", pin: 0 },
  time: { top: "#117fb4", bottom: "#091b42", pin: 0 },
  lesson: { top: "#0284c7", bottom: "#082240", pin: 104 },
  games: { top: "#086ba9", bottom: "#08172e", pin: 76 },
  avatars: { top: "#0284c7", bottom: "#082240", pin: 0 },
};

/** iOS' signal, wifi and battery. */
function StatusIcons() {
  return (
    <svg viewBox="0 0 57 12" aria-hidden="true">
      <g fill="currentColor">
        <rect x="0" y="8.5" width="3" height="3" rx=".8" />
        <rect x="4.5" y="6.5" width="3" height="5" rx=".8" />
        <rect x="9" y="4" width="3" height="7.5" rx=".8" />
        <rect x="13.5" y="1.5" width="3" height="10" rx=".8" />
        <path
          transform="translate(21 .5)"
          fillRule="evenodd"
          d="M7.5 11C8.2 11 8.7 10.5 8.7 9.8C8.7 9.1 8.2 8.6 7.5 8.6C6.8 8.6 6.3 9.1 6.3 9.8C6.3 10.5 6.8 11 7.5 11ZM11.1 7.4C9.1 5.4 5.9 5.4 3.9 7.4L5.1 8.6C6.4 7.3 8.6 7.3 9.9 8.6L11.1 7.4ZM13.5 5C10.2 1.7 4.8 1.7 1.5 5L2.7 6.2C5.3 3.6 9.7 3.6 12.3 6.2L13.5 5ZM15 2.5C10.9 -1.6 4.1 -1.6 0 2.5L1.2 3.7C4.6 0.3 10.4 0.3 13.8 3.7L15 2.5Z"
        />
        <rect x="37.5" y="2.25" width="18" height="7.5" rx="1.5" />
      </g>
      <rect x="36" y="0.75" width="21" height="11" rx="3.5" fill="none" stroke="currentColor" strokeOpacity=".35" />
    </svg>
  );
}

export function Phone({ screen, alt }: { screen: Screen; alt: string }) {
  const s = SCREENS[screen];
  const src = asset(`screens/${screen}.webp`);
  return (
    <div className="phone" style={{ "--band": s.top, "--foot": s.bottom } as React.CSSProperties}>
      <div className="phone-screen">
        <img className="phone-shot" src={src} alt={alt} loading="lazy" decoding="async" />
        {s.pin > 0 && (
          <div
            className="phone-pin"
            style={{ backgroundImage: `url(${src})`, "--pin": s.pin } as React.CSSProperties}
            aria-hidden="true"
          />
        )}
        <div className="phone-status" aria-hidden="true">
          <span>9:41</span>
          <StatusIcons />
        </div>
        <div className="phone-island" aria-hidden="true">
          <i />
        </div>
        <div className="phone-home" aria-hidden="true" />
      </div>
    </div>
  );
}
