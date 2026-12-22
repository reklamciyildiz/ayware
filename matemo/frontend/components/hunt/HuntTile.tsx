/**
 * Sayı Avı's picture, drawn like the other games': an island beach at noon, numbered stones in the sand, a
 * magnifying glass over the one that fits. Flat shapes, a dark outline. `wide` is the lobby's banner, the beach goes
 * on to both sides.
 */
const OUTLINE = "#0b1230";

const STONES: [number, number, number, boolean][] = [
  [16, 66, 3, false],
  [36, 76, 8, false],
  [86, 74, 5, false],
  [104, 64, 9, false],
];

export function HuntTile({ className, wide = false }: { className?: string; wide?: boolean }) {
  const extra: [number, number, number, boolean][] = wide
    ? [
        [-30, 70, 4, false],
        [-10, 78, 6, false],
        [136, 76, 2, false],
        [156, 66, 7, false],
      ]
    : [];
  return (
    <svg viewBox={wide ? "-50 0 220 90" : "0 0 120 90"} preserveAspectRatio="xMidYMid slice" className={className} aria-hidden>
      <rect x="-60" width="240" height="90" fill="#59c3e0" />
      <circle cx="98" cy="16" r="9" fill="#ffd075" />
      <path d="M-60 26Q-40 22 -20 26T20 26T60 26T100 26T140 26T180 26" fill="none" stroke="#fff" strokeOpacity={0.5} strokeWidth="1.2" />
      <rect x="-60" y="36" width="240" height="20" fill="#1679a8" />
      <path d="M-60 40Q-45 37 -30 40T0 40T30 40T60 40T90 40T120 40T150 40T180 40" fill="none" stroke="#fff" strokeOpacity={0.35} strokeWidth="1" />
      <path d="M-60 54Q0 46 60 52T180 50V90H-60Z" fill="#f2cf87" />
      {/* A palm on the left of the beach. */}
      <g stroke={OUTLINE} strokeOpacity={0.4} strokeWidth="1" strokeLinejoin="round">
        <path d="M8 60Q10 40 6 26" fill="none" stroke="#8a5a2b" strokeOpacity={1} strokeWidth="3" strokeLinecap="round" />
        <path d="M6 26Q-6 22 -12 30Q-2 26 6 28Z" fill="#2fa36b" />
        <path d="M6 26Q18 18 26 26Q16 24 6 28Z" fill="#2fa36b" />
        <path d="M6 26Q4 14 12 10Q8 18 7 27Z" fill="#2fa36b" />
      </g>
      {[...STONES, ...extra].map(([x, y, n]) => (
        <g key={`${x}-${y}`}>
          <ellipse cx={x} cy={y} rx="8" ry="6.5" fill="#19567d" stroke={OUTLINE} strokeWidth="1.2" />
          <text x={x} y={y + 0.5} textAnchor="middle" dominantBaseline="central" fontSize="8" fontWeight="900" fill="#fff5dc">
            {n}
          </text>
        </g>
      ))}
      {/* The stone that fits, under the glass. */}
      <ellipse cx="60" cy="68" rx="9" ry="7.5" fill="#17765e" stroke="#83efcb" strokeWidth="1.6" />
      <text x="60" y="68.5" textAnchor="middle" dominantBaseline="central" fontSize="9" fontWeight="900" fill="#fff5dc">
        12
      </text>
      <path d="M72 80L82 88" stroke="#8a5a2b" strokeWidth="4.5" strokeLinecap="round" />
      <path d="M72 80L82 88" stroke={OUTLINE} strokeOpacity={0.4} strokeWidth="1" strokeLinecap="round" />
      <circle cx="62" cy="68" r="13" fill="#fff" fillOpacity={0.14} stroke="#ffd075" strokeWidth="3" />
      <circle cx="62" cy="68" r="14.6" fill="none" stroke={OUTLINE} strokeOpacity={0.5} strokeWidth="0.8" />
    </svg>
  );
}
