import { useId } from "react";

/**
 * Uzay Macerası's picture on the home card: the rocket firing at a meteor that carries a number, as in the game, with
 * the red planet below. Drawn for this app (the user preferred it to the Kotlin app's generated cover, 6 December
 * 2026); flat shapes, a dark outline. Fills its box at 4:3.
 */
const OUTLINE = "#0b1230";
const PLANET = { color: "#f2795a", shade: "#bf4a33" };
const LASER = "#69e9dc";
const STARS = [
  [8, 12],
  [30, 8],
  [56, 14],
  [14, 34],
  [40, 26],
  [64, 62],
  [6, 58],
  [48, 84],
];
/** Rocket centre (30, 64) turned towards the meteor at (93, 24). */
const AIM = 58.5;

export function SpaceTile({ className }: { className?: string }) {
  const clip = useId();
  return (
    <svg viewBox="0 0 120 90" preserveAspectRatio="xMidYMid slice" className={className} aria-hidden>
      <rect width="120" height="90" fill={OUTLINE} />
      {STARS.map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r="0.9" fill="#fff" fillOpacity={0.7} />
      ))}

      {/* The red planet, low on the right, partly out of the frame. */}
      <svg x="82" y="58" width="50" height="50" viewBox="0 0 100 100">
        <defs>
          <clipPath id={clip}>
            <circle cx="50" cy="50" r="40" />
          </clipPath>
        </defs>
        <circle cx="50" cy="50" r="40" fill={PLANET.shade} />
        <g clipPath={`url(#${clip})`}>
          <circle cx="42" cy="42" r="40" fill={PLANET.color} />
          <path d="M30 36a7 7 0 1 0 14 0a7 7 0 1 0-14 0Z" fill={PLANET.shade} opacity={0.55} />
          <path d="M54 58a9 9 0 1 0 18 0a9 9 0 1 0-18 0Z" fill={PLANET.shade} opacity={0.55} />
        </g>
        <circle cx="50" cy="50" r="40" fill="none" stroke={OUTLINE} strokeOpacity={0.5} strokeWidth="2.5" />
      </svg>

      {/* Two laser bolts on their way, a soft glow under each. */}
      <g strokeLinecap="round">
        <path d="M52 50.5L62 44.4M68 40.7L77 35.2" stroke={LASER} strokeOpacity={0.3} strokeWidth="4.5" />
        <path d="M52 50.5L62 44.4M68 40.7L77 35.2" stroke="#e9fffc" strokeWidth="1.6" />
      </g>

      {/* The meteor with its number, the first bolt hitting it. */}
      <g>
        <path
          d="M93 8.5c6 .5 12 4.5 14.5 10.5s.5 13-4 17-11 6-17 4-10-7-10.5-13 2-12 7-15.5 6.5-3.5 10-3Z"
          fill="#8a776a"
          stroke={OUTLINE}
          strokeOpacity={0.6}
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <circle cx="101" cy="16" r="2.6" fill="#6d5c51" />
        <circle cx="86" cy="33" r="2" fill="#6d5c51" />
        <text
          x="93"
          y="24.5"
          textAnchor="middle"
          dominantBaseline="central"
          fontSize="13"
          fontWeight="900"
          fill="#fff"
          stroke={OUTLINE}
          strokeWidth="2.2"
          paintOrder="stroke"
        >
          12
        </text>
        <g stroke="#fff3b0" strokeWidth="1.4" strokeLinecap="round">
          <path d="M80 33.5l-4.5 1.5M81.5 37.5l-3 3.5M78 30l-4-1.5" />
        </g>
      </g>

      {/* The rocket, turned towards the meteor. */}
      <g transform={`rotate(${AIM} 30 64)`}>
        <svg x="10" y="42" width="40" height="44" viewBox="0 0 100 110">
          <path d="M44 88Q50 108 56 88Z" fill="#ffb03a" />
          <path d="M47 88Q50 99 53 88Z" fill="#fff0a8" />
          <g stroke={OUTLINE} strokeWidth="2.5" strokeLinejoin="round">
            <path d="M36.5 56L21 74L22.5 86L38.5 78Z" fill="#e8632f" />
            <path d="M63.5 56L79 74L77.5 86L61.5 78Z" fill="#e8632f" />
            <path d="M41 80H59L56 88H44Z" fill="#8c96ae" />
            <path d="M50 6C64 18 68 38 66 62L62 80H38L34 62C32 38 36 18 50 6Z" fill="#f4f6fb" />
            <path d="M50 6C57.5 12.5 61.5 21 63.6 30H36.4C38.5 21 42.5 12.5 50 6Z" fill="#e8632f" />
            <circle cx="50" cy="47" r="8.5" fill="#3c63b0" />
          </g>
          <circle cx="47.5" cy="44.5" r="2.4" fill="#a9c8ff" />
        </svg>
      </g>
    </svg>
  );
}
