/**
 * Zaman Kulesi's picture, drawn like the other games': a clock tower against an evening sky, its gold-rimmed face at
 * ten past ten, a pointed roof with a star, a little violet train on the rail below. Flat shapes. `wide` is the lobby's
 * banner: the rail and the hills go on to both sides, with a calendar page and a second smaller tower.
 */
export function TimeTile({ className, wide = false }: { className?: string; wide?: boolean }) {
  return (
    <svg viewBox={wide ? "-50 0 220 90" : "0 0 120 90"} preserveAspectRatio="xMidYMid slice" className={className} aria-hidden>
      <rect x="-60" width="240" height="90" fill="#154a87" />
      <rect x="-60" width="240" height="40" fill="#117fb4" opacity="0.55" />
      {[
        [14, 12],
        [30, 26],
        [92, 10],
        [104, 28],
        [-30, 18],
        [140, 14],
      ].map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r="1" fill="#ffd98a" opacity="0.8" />
      ))}
      <ellipse cx="20" cy="84" rx="50" ry="14" fill="#122e65" />
      <ellipse cx="104" cy="86" rx="46" ry="13" fill="#122e65" />
      {wide && (
        <>
          <ellipse cx="-36" cy="84" rx="30" ry="12" fill="#122e65" />
          <ellipse cx="152" cy="84" rx="30" ry="12" fill="#122e65" />
          {/* A calendar page. */}
          <g transform="translate(-34 40)">
            <rect width="22" height="22" rx="2.5" fill="#f5faff" />
            <rect width="22" height="6" rx="2.5" fill="#75f1f6" />
            {[0, 1, 2, 3].map((r) =>
              [0, 1, 2, 3].map((c) => <rect key={`${r}${c}`} x={2.5 + c * 4.6} y={8.5 + r * 3.3} width="3" height="2.2" rx="0.5" fill={r === 2 && c === 1 ? "#ffd98a" : "#91a9c8"} />),
            )}
          </g>
          {/* A smaller tower. */}
          <g transform="translate(140 34)" opacity="0.6">
            <rect x="0" y="8" width="14" height="40" fill="#1c3f7b" />
            <path d="M-2 8L7 -4 16 8z" fill="#c9a8ff" />
            <circle cx="7" cy="17" r="4.5" fill="#f5faff" stroke="#ffd98a" strokeWidth="1" />
          </g>
        </>
      )}
      {/* The tower. */}
      <rect x="44" y="26" width="32" height="54" fill="#1c3f7b" />
      <rect x="44" y="26" width="5" height="54" fill="#244b8c" />
      <path d="M40 27L60 4 80 27z" fill="#c9a8ff" />
      <path d="M60 4L80 27H70z" fill="#a585e6" />
      <path d="M60 -1l1.3 2.7 3 .4-2.2 2 .6 3-2.7-1.5-2.7 1.5.6-3-2.2-2 3-.4z" fill="#ffd98a" />
      {/* The face at ten past ten. */}
      <circle cx="60" cy="43" r="12" fill="#ffd98a" />
      <circle cx="60" cy="43" r="10" fill="#f5faff" />
      {Array.from({ length: 12 }, (_, i) => {
        const a = (i * 30 * Math.PI) / 180;
        return <circle key={i} cx={60 + Math.sin(a) * 8.2} cy={43 - Math.cos(a) * 8.2} r={i % 3 === 0 ? 0.9 : 0.5} fill="#204e81" />;
      })}
      <path d="M60 43L55.2 40.2" stroke="#142c65" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M60 43L66.8 39" stroke="#2bb3d6" strokeWidth="1.3" strokeLinecap="round" />
      <circle cx="60" cy="43" r="1.3" fill="#ffd98a" />
      {/* The door and windows. */}
      <path d="M55 80v-9a5 5 0 0 1 10 0v9z" fill="#091b42" />
      <rect x="49" y="60" width="5" height="6" rx="1" fill="#75f1f6" opacity="0.8" />
      <rect x="66" y="60" width="5" height="6" rx="1" fill="#75f1f6" opacity="0.8" />
      {/* The rail and the train. */}
      <rect x="-60" y="80" width="240" height="1.6" fill="#ffd98a" />
      {Array.from({ length: 30 }, (_, i) => (
        <rect key={i} x={-58 + i * 8} y="79" width="1.4" height="4" fill="#eacf9a" opacity="0.6" />
      ))}
      <g transform="translate(84 66)">
        <rect x="0" y="4" width="24" height="10" rx="2.5" fill="#7654b7" />
        <rect x="3" y="0" width="13" height="5" rx="1.5" fill="#ffd98a" />
        <rect x="5.5" y="6.5" width="5.5" height="3.5" fill="#9ef5fa" />
        <circle cx="6" cy="14" r="2.6" fill="#102b54" />
        <circle cx="18" cy="14" r="2.6" fill="#102b54" />
      </g>
    </svg>
  );
}
