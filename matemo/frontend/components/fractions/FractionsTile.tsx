/**
 * Kesir Kristalleri's picture on the home card, drawn like the other games': a violet cave at night, a round
 * crystal cut in four with three parts glowing, the fraction beside it, a bar below with the same amount. Flat
 * shapes, a dark outline.
 */
const OUTLINE = "#0b1230";

export function FractionsTile({ className, wide = false }: { className?: string; wide?: boolean }) {
  const parts = [0, 1, 2, 3];
  const sector = (i: number) => {
    const a0 = (i / 4) * 2 * Math.PI;
    const a1 = ((i + 1) / 4) * 2 * Math.PI;
    const r = 25;
    const [cx, cy] = [44, 42];
    const x0 = cx + r * Math.sin(a0);
    const y0 = cy - r * Math.cos(a0);
    const x1 = cx + r * Math.sin(a1);
    const y1 = cy - r * Math.cos(a1);
    return `M${cx} ${cy}L${x0.toFixed(2)} ${y0.toFixed(2)}A${r} ${r} 0 0 1 ${x1.toFixed(2)} ${y1.toFixed(2)}Z`;
  };
  return (
    <svg viewBox={wide ? "-50 0 220 90" : "0 0 120 90"} preserveAspectRatio="xMidYMid slice" className={className} aria-hidden>
      <rect x="-60" width="240" height="90" fill="#2a2f7a" />
      {/* Wide (the lobby's banner): the cave goes on to both sides. */}
      {wide && (
        <g>
          <path d="M-60 0H0V10Q-14 18 -26 8Q-40 20 -60 10Z" fill="#1b1f57" />
          <path d="M120 0H180V12Q160 20 148 8Q134 18 120 14Z" fill="#1b1f57" />
          <path d="M-60 90V74Q-40 66 -26 74Q-12 68 0 70V90Z" fill="#141a4a" />
          <path d="M120 90V74Q140 66 156 72Q168 68 180 72V90Z" fill="#141a4a" />
          <g stroke={OUTLINE} strokeOpacity={0.5} strokeWidth="1" strokeLinejoin="round">
            <path d="M-30 76L-26 58L-22 76Z" fill="#a984ff" />
            <path d="M-20 77L-17 66L-14 77Z" fill="#64ecf4" />
            <path d="M140 74L144 60L148 74Z" fill="#64ecf4" />
            <path d="M150 76L153 66L156 76Z" fill="#a984ff" />
          </g>
          <circle cx="-38" cy="34" r="0.9" fill="#fff" fillOpacity={0.7} />
          <circle cx="160" cy="40" r="0.9" fill="#fff" fillOpacity={0.7} />
        </g>
      )}
      {/* Cave walls and small crystals. */}
      <path d="M0 0H120V14Q100 22 92 10Q80 24 66 8Q50 20 36 6Q20 18 0 10Z" fill="#1b1f57" />
      <path d="M0 90V70Q14 62 26 72Q40 64 54 74H120V90Z" fill="#141a4a" />
      <g stroke={OUTLINE} strokeOpacity={0.5} strokeWidth="1" strokeLinejoin="round">
        <path d="M100 70L104 54L108 70Z" fill="#a984ff" />
        <path d="M108 72L111 60L114 72Z" fill="#64ecf4" />
        <path d="M8 76L11 64L14 76Z" fill="#64ecf4" />
      </g>
      {[
        [76, 20],
        [112, 30],
        [16, 26],
      ].map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r="0.9" fill="#fff" fillOpacity={0.7} />
      ))}
      <circle cx="44" cy="42" r="28" fill="none" stroke="#ffd980" strokeOpacity={0.75} strokeWidth="2" />
      {parts.map((i) => (
        <path key={i} d={sector(i)} fill={i < 3 ? "#38d7e4" : "#202e75"} stroke={OUTLINE} strokeWidth="1.6" strokeLinejoin="round" />
      ))}
      <path d="M44 42L44 22" stroke="#cbfdff" strokeOpacity={0.55} strokeWidth="3" strokeLinecap="round" />
      {/* 3/4 */}
      <g fill="#ffd980" stroke={OUTLINE} strokeWidth="0.8" paintOrder="stroke" fontSize="17" fontWeight="900" textAnchor="middle">
        <text x="92" y="38">
          3
        </text>
        <text x="92" y="61">
          4
        </text>
      </g>
      <rect x="84" y="43.5" width="16" height="3" rx="1.5" fill="#ffd980" stroke={OUTLINE} strokeWidth="0.6" />
      {/* The same amount as a bar. */}
      <rect x="22" y="76" width="76" height="10" rx="3" fill="#081a3d" stroke="#ffd980" strokeOpacity={0.7} strokeWidth="1" />
      {parts.map((i) => (
        <rect key={i} x={24 + i * 18.25} y="78" width="16.5" height="6" rx="1.5" fill={i < 3 ? "#64ecf4" : "#22365e"} />
      ))}
    </svg>
  );
}
