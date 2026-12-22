import { BALLOON_INK } from "./BalloonArt";

/**
 * Balon Patlatma's picture on the home card, drawn like the space one (`SpaceTile`): flat shapes, a dark outline, the
 * game's own colours (the arena's sky, the Kotlin balloon tints). Fills its box at 4:3.
 */
const OUTLINE = "#0b1230";

const BALLOONS = [
  { x: 30, y: 54, rx: 9, ry: 10.5, tint: "#79e3f5" },
  { x: 82, y: 50, rx: 10.5, ry: 12, tint: "#ffc966" },
  { x: 55, y: 36, rx: 15.5, ry: 17.5, tint: "#ff758c", value: 7 },
];

export function BalloonTile({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 90" preserveAspectRatio="xMidYMid slice" className={className} aria-hidden>
      <rect width="120" height="90" fill="#2b85b9" />
      <circle cx="100" cy="17" r="10" fill="#ffd888" />
      <g fill="#e7f7ff" fillOpacity={0.55}>
        <ellipse cx="20" cy="22" rx="13" ry="4.5" />
        <ellipse cx="24" cy="18.5" rx="7" ry="5" />
        <ellipse cx="96" cy="34" rx="11" ry="3.8" />
      </g>
      <path d="M0 76Q28 62 58 74Q88 63 120 71V90H0Z" fill="#248c88" />
      <path d="M0 84Q40 76 74 86Q98 80 120 83V90H0Z" fill="#207c87" />

      {BALLOONS.map((b) => (
        <g key={b.tint}>
          <path
            d={`M${b.x} ${b.y + b.ry + 2}q-3 8 1 14t-1 12`}
            fill="none"
            stroke="#fff"
            strokeOpacity={0.85}
            strokeWidth="1.2"
          />
          <path
            d={`M${b.x} ${b.y + b.ry - 1}l-2.6 3.4h5.2Z`}
            fill={b.tint}
            stroke={OUTLINE}
            strokeOpacity={0.5}
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          <ellipse cx={b.x} cy={b.y} rx={b.rx} ry={b.ry} fill={b.tint} stroke={OUTLINE} strokeOpacity={0.5} strokeWidth="1.6" />
          <ellipse cx={b.x - b.rx * 0.45} cy={b.y - b.ry * 0.4} rx={b.rx * 0.18} ry={b.ry * 0.28} fill="#fff" fillOpacity={0.5} />
          {b.value !== undefined && (
            <text
              x={b.x + 1}
              y={b.y + 1}
              textAnchor="middle"
              dominantBaseline="central"
              fontSize="17"
              fontWeight="900"
              fill={BALLOON_INK}
            >
              {b.value}
            </text>
          )}
        </g>
      ))}
    </svg>
  );
}
