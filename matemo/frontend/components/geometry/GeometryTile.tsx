/**
 * Geometri Kalesi's picture, drawn like the other games': a castle built of shapes on a sea-blue evening. Square
 * walls, triangle roofs on two towers, a semicircle gate, a hexagon window, a pentagon flag, and a few loose shape
 * stones floating up. Flat shapes. `wide` is the lobby's banner: a stone bridge and a mirror tower go on to the sides.
 */
export function GeometryTile({ className, wide = false }: { className?: string; wide?: boolean }) {
  return (
    <svg viewBox={wide ? "-50 0 220 90" : "0 0 120 90"} preserveAspectRatio="xMidYMid slice" className={className} aria-hidden>
      <rect x="-60" width="240" height="90" fill="#166b94" />
      <rect x="-60" y="50" width="240" height="40" fill="#0d3659" />
      <ellipse cx="60" cy="86" rx="70" ry="12" fill="#09233e" />
      {wide && (
        <>
          {/* A bridge of stones to the left. */}
          <path d="M-50 70h50v6h-50z" fill="#2e7194" />
          {[-46, -34, -22, -10].map((x, i) => (
            <rect key={x} x={x} y="62" width="9" height="8" rx="1.5" fill={["#ffcb79", "#73ecf4", "#b9a9ff", "#76eab8"][i]} opacity="0.85" />
          ))}
          {/* A mirror tower to the right, its window split by the axis. */}
          <rect x="136" y="30" width="20" height="50" fill="#17455e" />
          <path d="M133 30l13-14 13 14z" fill="#76eab8" />
          <rect x="140" y="38" width="12" height="16" fill="#0f2940" />
          <rect x="141" y="39" width="4.5" height="4.5" fill="#ffd78a" />
          <rect x="146.5" y="39" width="4.5" height="4.5" fill="#7ef1da" />
          <line x1="146" y1="37" x2="146" y2="55" stroke="#fff" strokeWidth="0.6" strokeDasharray="1.5 1" />
        </>
      )}
      {/* Towers with triangle roofs. */}
      <rect x="24" y="34" width="16" height="46" fill="#2e7194" />
      <rect x="80" y="34" width="16" height="46" fill="#2e7194" />
      <path d="M21 34L32 16 43 34z" fill="#ffcb79" />
      <path d="M77 34L88 16 99 34z" fill="#ffcb79" />
      {/* The wall and its battlements. */}
      <rect x="36" y="46" width="48" height="34" fill="#1f5d82" />
      {[38, 48, 58, 68, 78].map((x) => (
        <rect key={x} x={x} y="41" width="6" height="6" fill="#1f5d82" />
      ))}
      {/* The gate, a hexagon window, square windows. */}
      <path d="M52 80V68a8 8 0 0 1 16 0v12z" fill="#0f2940" />
      <polygon points="60,49 65.2,52 65.2,58 60,61 54.8,58 54.8,52" fill="#73ecf4" />
      <rect x="29" y="44" width="6" height="6" fill="#ffd78a" />
      <rect x="85" y="44" width="6" height="6" fill="#ffd78a" />
      {/* A pentagon flag on the left tower. */}
      <line x1="32" y1="16" x2="32" y2="6" stroke="#e9f7f5" strokeWidth="1" />
      <polygon points="32,6 40,6 42,8.5 40,11 32,11" fill="#ffa5cb" />
      {/* Loose shapes rising. */}
      <circle cx="12" cy="20" r="4" fill="#73ecf4" opacity="0.9" />
      <rect x="104" y="12" width="7" height="7" rx="1" fill="#b9a9ff" transform="rotate(20 107.5 15.5)" />
      <polygon points="60,4 64,11 56,11" fill="#76eab8" />
    </svg>
  );
}
