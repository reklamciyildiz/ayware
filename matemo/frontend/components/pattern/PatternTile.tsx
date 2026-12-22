/**
 * Örüntü Ormanı's picture on the home card, drawn like the other games': a teal forest at dusk, a path of stones
 * in a repeating red–blue–yellow rhythm, the last place empty and glowing. Flat shapes, a dark outline.
 */
const OUTLINE = "#0b1230";
const RHYTHM = ["#ff675f", "#5ec4fa", "#ffd66e"];

export function PatternTile({ className }: { className?: string }) {
  const stones = [0, 1, 2, 3, 4, 5];
  return (
    <svg viewBox="0 0 120 90" preserveAspectRatio="xMidYMid slice" className={className} aria-hidden>
      <rect width="120" height="90" fill="#166b7e" />
      <circle cx="94" cy="18" r="8" fill="#ffd77c" fillOpacity={0.9} />
      {[
        [10, 12],
        [40, 8],
        [70, 14],
        [110, 34],
      ].map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r="0.9" fill="#fff" fillOpacity={0.7} />
      ))}
      {/* Trees: dark triangles on two rows. */}
      <g fill="#0f4f5c" stroke={OUTLINE} strokeOpacity={0.35} strokeWidth="1">
        <path d="M6 52L16 22L26 52Z" />
        <path d="M22 54L34 18L46 54Z" />
        <path d="M78 54L90 24L102 54Z" />
        <path d="M98 52L108 28L118 52Z" />
      </g>
      <g fill="#0c3f52">
        <path d="M-4 58L8 34L20 58Z" />
        <path d="M54 56L64 32L74 56Z" />
      </g>
      <path d="M0 60Q60 50 120 58V90H0Z" fill="#0c254d" />
      {/* The path of stones, each a little lower and larger towards the viewer. */}
      {stones.map((i) => {
        const x = 6 + i * 18.5;
        const y = 64 + (i % 2) * 3;
        const last = i === stones.length - 1;
        return (
          <g key={i}>
            <rect
              x={x}
              y={y}
              width="15"
              height="15"
              rx="4"
              fill={last ? "#123f64" : "#244d79"}
              stroke={last ? "#ffd77c" : OUTLINE}
              strokeOpacity={last ? 1 : 0.5}
              strokeWidth={last ? 1.6 : 1.2}
            />
            {last ? (
              <text x={x + 7.5} y={y + 8} textAnchor="middle" dominantBaseline="central" fontSize="10" fontWeight="900" fill="#ffd77c">
                ?
              </text>
            ) : (
              <path
                d={`M${x + 7.5} ${y + 2.5}L${x + 12} ${y + 6.5}L${x + 10.5} ${y + 11.5}L${x + 4.5} ${y + 11.5}L${x + 3} ${y + 6.5}Z`}
                fill={RHYTHM[i % 3]}
              />
            )}
          </g>
        );
      })}
    </svg>
  );
}
