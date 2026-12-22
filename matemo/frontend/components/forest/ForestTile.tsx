/**
 * Orman Keşfi's picture, drawn like the other games': the old forest at night (Kotlin's ForestBackground: dark trunks,
 * round crowns, gold fireflies), a log bridge of three spans over the gap, leaves counting up by four, the next one
 * glowing. Flat shapes, a dark outline. `wide` is the lobby's banner, the forest goes on to both sides.
 */
const OUTLINE = "#061c1a";

const TREES: [number, number][] = [
  [8, 20],
  [30, 12],
  [92, 16],
  [114, 24],
];
const WIDE_TREES: [number, number][] = [
  [-34, 18],
  [-14, 26],
  [136, 14],
  [158, 22],
];

export function ForestTile({ className, wide = false }: { className?: string; wide?: boolean }) {
  const trees = wide ? [...TREES, ...WIDE_TREES] : TREES;
  return (
    <svg viewBox={wide ? "-50 0 220 90" : "0 0 120 90"} preserveAspectRatio="xMidYMid slice" className={className} aria-hidden>
      <rect x="-60" width="240" height="90" fill="#103b32" />
      <rect x="-60" y="45" width="240" height="45" fill="#0b2b25" />
      {trees.map(([x, top]) => (
        <g key={x}>
          <rect x={x - 2.2} y={top} width="4.4" height={90 - top} fill="#194b3f" />
          <circle cx={x} cy={top + 10} r="15" fill="#24624c" stroke={OUTLINE} strokeOpacity={0.35} strokeWidth="1" />
          <circle cx={x + 3} cy={top + 2} r="9" fill="#30755d" fillOpacity={0.8} />
        </g>
      ))}
      {[
        [20, 40],
        [52, 14],
        [70, 30],
        [104, 44],
        [-20, 36],
        [146, 40],
      ].map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r="1.2" fill="#f9cb72" fillOpacity={0.8} />
      ))}
      {/* The gap and the bridge over it: three spans of logs. */}
      <path d="M-60 66H34L40 90H-60ZM86 66H180V90H80Z" fill="#165e50" stroke={OUTLINE} strokeOpacity={0.5} strokeWidth="1" />
      <path d="M34 66H86L80 90H40Z" fill="#061c1a" />
      {[0, 1, 2].map((span) => (
        <g key={span}>
          <rect x={34 + span * 17.4} y="62" width="16.6" height="6" rx="2" fill="#b77b3f" stroke={OUTLINE} strokeWidth="1" />
          <path d={`M${38 + span * 17.4} 65H${47 + span * 17.4}`} stroke="#8a5a2b" strokeWidth="1" />
        </g>
      ))}
      {/* Leaves going up by four, the next one glowing. */}
      {[4, 8, 12].map((n, i) => (
        <g key={n}>
          <path
            d={`M${38 + i * 15} 50q-8 -8 0 -16q8 8 0 16Z`}
            transform={`rotate(-90 ${38 + i * 15} 42)`}
            fill={i % 2 ? "#165e50" : "#137a53"}
            stroke={OUTLINE}
            strokeOpacity={0.5}
            strokeWidth="1"
          />
          <text x={38 + i * 15} y="42.5" textAnchor="middle" dominantBaseline="central" fontSize="6.5" fontWeight="900" fill="#fff6e4">
            {n}
          </text>
        </g>
      ))}
      <path d="M83 50q-8 -8 0 -16q8 8 0 16Z" transform="rotate(-90 83 42)" fill="#f9cb72" stroke={OUTLINE} strokeWidth="1.2" />
      <text x="83" y="42.5" textAnchor="middle" dominantBaseline="central" fontSize="6.5" fontWeight="900" fill="#19342d">
        16
      </text>
    </svg>
  );
}
