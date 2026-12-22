/**
 * Pazar Simülatörü's picture, drawn like the other games': a market stall under an orange and cream striped awning,
 * crates of apples, oranges and pears on the counter, a price tag and two coins. Flat shapes. `wide` is the lobby's
 * banner: the neighbouring stalls go on to both sides.
 */
const ORANGE = "#ffd87d";
const CREAM = "#fff5dc";
const WOOD = "#b8682f";
const WOOD_TOP = "#de9150";

function Awning({ x, width, y, faded = false }: { x: number; width: number; y: number; faded?: boolean }) {
  const stripes = 7;
  const w = width / stripes;
  return (
    <g opacity={faded ? 0.45 : 1}>
      {Array.from({ length: stripes }, (_, i) => (
        <g key={i} fill={i % 2 === 0 ? ORANGE : CREAM}>
          <rect x={x + i * w} y={y} width={w + 0.2} height="13" />
          <path d={`M${x + i * w} ${y + 13}a${w / 2} ${w / 2.4} 0 0 0 ${w} 0z`} />
        </g>
      ))}
    </g>
  );
}

function Crate({ x, fruit, leaf }: { x: number; fruit: string; leaf?: string }) {
  return (
    <g>
      {[0, 1, 2].map((i) => (
        <circle key={`b${i}`} cx={x + 4 + i * 6} cy={52} r="3.4" fill={fruit} />
      ))}
      {[0, 1].map((i) => (
        <circle key={`t${i}`} cx={x + 7 + i * 6} cy={47.5} r="3.4" fill={fruit} />
      ))}
      {leaf && <path d={`M${x + 10} ${44.3}q2.2 -2.6 4 -1.4q-1.6 2.2 -4 1.4z`} fill={leaf} />}
      <rect x={x} y={52} width="20" height="7" rx="1.2" fill="#8a4d22" />
      <rect x={x + 1.5} y={54.2} width="17" height="1" rx="0.5" fill="#6d3a17" />
    </g>
  );
}

export function MarketTile({ className, wide = false }: { className?: string; wide?: boolean }) {
  return (
    <svg viewBox={wide ? "-50 0 220 90" : "0 0 120 90"} preserveAspectRatio="xMidYMid slice" className={className} aria-hidden>
      <rect x="-60" width="240" height="90" fill="#1e799d" />
      <circle cx="96" cy="10" r="16" fill="#3a95b6" />
      <rect x="-60" y="74" width="240" height="16" fill="#165170" />
      {/* Neighbouring stalls in the banner. */}
      {wide && (
        <>
          <Awning x={-48} width={56} y={22} faded />
          <rect x={-46} y={58} width="52" height="18" rx="2" fill={WOOD} opacity={0.45} />
          <Awning x={112} width={56} y={22} faded />
          <rect x={114} y={58} width="52" height="18" rx="2" fill={WOOD} opacity={0.45} />
        </>
      )}
      {/* Posts. */}
      <rect x="20" y="20" width="3" height="56" rx="1" fill="#7a4520" />
      <rect x="97" y="20" width="3" height="56" rx="1" fill="#7a4520" />
      <Awning x={14} width={92} y={12} />
      {/* The counter with its crates. */}
      <Crate x={24} fruit="#e5484d" leaf="#3fae5b" />
      <Crate x={50} fruit="#ff9f1c" />
      <Crate x={76} fruit="#9bd45a" leaf="#3fae5b" />
      <rect x="18" y="59" width="84" height="5" rx="1.5" fill={WOOD_TOP} />
      <rect x="20" y="64" width="80" height="13" rx="1.5" fill={WOOD} />
      {/* A price tag on a string. */}
      <path d="M60 25v8" stroke={CREAM} strokeWidth="0.8" />
      <path d="M53 33h14l3 4.5-3 4.5H53z" fill={CREAM} />
      <circle cx="67" cy="37.5" r="1" fill="#1e799d" />
      <rect x="55.5" y="35.8" width="7" height="1.3" rx="0.6" fill="#2c3c4c" />
      <rect x="55.5" y="38.2" width="4.5" height="1.3" rx="0.6" fill="#2c3c4c" />
      {/* Two coins on the counter. */}
      <ellipse cx="88" cy="70.5" rx="5" ry="3.4" fill="#e9b949" />
      <ellipse cx="88" cy="70" rx="3.6" ry="2.3" fill={ORANGE} />
      <ellipse cx="80" cy="72" rx="4.2" ry="2.8" fill="#e9b949" />
      <ellipse cx="80" cy="71.6" rx="3" ry="1.9" fill={ORANGE} />
    </svg>
  );
}
