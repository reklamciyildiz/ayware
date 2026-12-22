import { useId } from "react";
import { realmById, type RealmId } from "@/lib/balloon/engine";

/** Balloon colours (Kotlin: BalloonPalette.balloon / balloonTints) and the ink of their numbers. */
export const BALLOON_TINTS = ["#ff758c", "#79e3f5", "#ffc966", "#b6a1ff"] as const;
export const BALLOON_INK = "#132f52";
const GOLD = "#ffd888";

/**
 * The Kotlin app's `SkyIllustration`: a sky, the sun, clouds, two rows of hills and three balloons in the realm's
 * colours. Drawn in a 400 × 185 box and cut to fit (a square thumbnail keeps the middle).
 */
export function SkyScene({ realm, className }: { realm: RealmId; className?: string }) {
  const r = realmById(realm)!;
  const id = useId();
  return (
    <svg viewBox="0 0 400 185" preserveAspectRatio="xMidYMid slice" className={className} aria-hidden>
      <defs>
        <linearGradient id={`${id}sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#319ed0" />
          <stop offset="1" stopColor="#16578a" />
        </linearGradient>
      </defs>
      <rect width="400" height="185" fill={`url(#${id}sky)`} />
      <circle cx="316" cy="46" r="44" fill={GOLD} fillOpacity={0.84} />
      {[0, 1, 2, 3, 4].map((i) => (
        <ellipse key={i} cx={((i + 0.3) * 400) / 4.2 + 32} cy={185 * (0.25 + 0.16 * (i % 2)) + 12} rx="32" ry="12" fill="#fff" fillOpacity={0.25} />
      ))}
      <path d="M0 140.6Q60 85.1 144 133.2Q236 62.9 312 125.8Q364 94.4 400 122.1V185H0Z" fill="#1f618b" />
      <path d="M0 166.5Q120 114.7 208 168.4Q312 127.7 400 155.4V185H0Z" fill="#167c84" />
      {[0, 1, 2].map((i) => {
        const x = 400 * (0.16 + i * 0.27);
        const y = 185 * (0.36 + (i % 2) * 0.14);
        const tint = BALLOON_TINTS[(i + r.index) % 4];
        return (
          <g key={i}>
            <path d={`M${x} ${y + 20}L${x + 3} ${y + 50}`} stroke="#fff" strokeOpacity={0.75} strokeWidth="2" />
            <ellipse cx={x} cy={y - 2.6} rx="18" ry="17.6" fill={tint} />
            <ellipse cx={x - 7.8} cy={y - 9} rx="4.4" ry="5.5" fill="#fff" fillOpacity={0.34} />
          </g>
        );
      })}
    </svg>
  );
}

/** The arena's sky (Kotlin: `BalloonSkyArena`): the realm's top colour into sea green, a glowing sun, clouds, hills. */
export function ArenaSky({ realm }: { realm: RealmId }) {
  const r = realmById(realm)!;
  const id = useId();
  return (
    <svg viewBox="0 0 400 600" preserveAspectRatio="none" className="absolute inset-0 size-full" aria-hidden>
      <defs>
        <linearGradient id={`${id}sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={r.sky} />
          <stop offset="0.5" stopColor="#56b0d1" />
          <stop offset="1" stopColor="#93d9d0" />
        </linearGradient>
        <radialGradient id={`${id}glow`}>
          <stop offset="0" stopColor={GOLD} stopOpacity={0.8} />
          <stop offset="1" stopColor={GOLD} stopOpacity={0} />
        </radialGradient>
      </defs>
      <rect width="400" height="600" fill={`url(#${id}sky)`} />
      <ellipse cx="320" cy="96" rx="110" ry="144" fill={`url(#${id}glow)`} />
      <ellipse cx="320" cy="90" rx="30" ry="39" fill={GOLD} fillOpacity={0.93} />
      <g className="cloud-sway">
        {[0, 1, 2, 3, 4, 5, 6].map((i) => {
          const x = 400 * ((i * 0.197 + 0.06) % 1);
          const y = 600 * (0.15 + (i % 4) * 0.175);
          return (
            <g key={i}>
              <ellipse cx={x + 44} cy={y + 13.5} rx="44" ry="13.5" fill="#e7f7ff" fillOpacity={0.36} />
              <ellipse cx={x + 44} cy={y + 7.5} rx="28" ry="22.5" fill="#e7f7ff" fillOpacity={0.22} />
            </g>
          );
        })}
      </g>
      {Array.from({ length: 13 }, (_, i) => (
        <circle
          key={i}
          cx={400 * ((i * 0.313 + 0.14) % 1)}
          cy={600 * ((i * 0.229 + 0.07) % 1)}
          r={1.8 + (i % 3) * 1.1}
          fill="#fff"
          fillOpacity={0.25 + (i % 3) * 0.12}
        />
      ))}
      <path d="M0 540Q60 456 128 546Q220 408 300 534Q352 456 400 504V600H0Z" fill="#207c87" />
      <path d="M-32 582Q96 474 192 594Q308 522 440 564V600H-32Z" fill="#248c88" />
      <line x1="0" y1="39" x2="400" y2="39" stroke={GOLD} strokeOpacity={0.45} strokeWidth="2" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/** One balloon (Kotlin: `FlyingBalloon`), in a 100 × 124 box: string, knot, body, light and shade. */
export function BalloonShape({ tint }: { tint: string }) {
  return (
    <svg viewBox="0 0 100 124" className="absolute inset-0 size-full" aria-hidden>
      <path d="M50 89.3L55 121.5" stroke="#fff" strokeOpacity={0.85} strokeWidth="2.4" />
      <path d="M50 86.8L42.5 95.5H57.5Z" fill={tint} />
      <ellipse cx="50" cy="45.9" rx="42" ry="42.8" fill={tint} />
      <ellipse cx="29.5" cy="27.9" rx="7.5" ry="13" fill="#fff" fillOpacity={0.48} />
      <ellipse cx="67" cy="49.6" rx="7" ry="22.3" fill={BALLOON_INK} fillOpacity={0.12} />
    </svg>
  );
}

/** A balloon popping: twelve drops flying out and a ring (gold for the right one). */
export function BalloonBurst({ tint, right }: { tint: string; right: boolean }) {
  const color = right ? GOLD : tint;
  return (
    <svg viewBox="0 0 100 124" className="absolute inset-0 size-full overflow-visible" aria-hidden>
      <circle cx="50" cy="49.6" r="36" fill="none" stroke={right ? GOLD : "#fff"} strokeWidth="3" className="burst-ring" />
      {Array.from({ length: 12 }, (_, i) => {
        const a = (i / 12) * Math.PI * 2;
        return (
          <circle
            key={i}
            cx="50"
            cy="49.6"
            r="5"
            fill={color}
            className="burst-dot"
            style={{ "--dx": `${Math.cos(a) * 52}px`, "--dy": `${Math.sin(a) * 52}px` } as React.CSSProperties}
          />
        );
      })}
    </svg>
  );
}
