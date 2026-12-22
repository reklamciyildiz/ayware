import type { Stage } from "@/lib/forest/engine";

/**
 * A stage's picture for the lobby's rows (Selim, 7 December 2026: the forest's round split into its four stages),
 * drawn like `ForestTile`: the forest at night, flat shapes, gold for what glows. Each shows the stage's own thing:
 * the log bridge over the gap, leaves counting up by four with the odd one out, stepping stones lit one jump apart,
 * the old tree with its seal.
 */
const OUTLINE = "#061c1a";

export function StagePicture({ stage, className }: { stage: Stage; className?: string }) {
  return (
    <svg viewBox="0 0 56 56" className={className} aria-hidden>
      <rect width="56" height="56" fill="#103b32" />
      <rect y="30" width="56" height="26" fill="#0b2b25" />
      {[
        [9, 8],
        [46, 12],
        [30, 5],
      ].map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r="0.9" fill="#f9cb72" opacity="0.8" />
      ))}
      {stage === "bridge" && <Bridge />}
      {stage === "leaves" && <Leaves />}
      {stage === "trail" && <Trail />}
      {stage === "roots" && <Roots />}
    </svg>
  );
}

/** Kütük Köprüsü: two banks, the gap, a bridge of logs, one span still open. */
function Bridge() {
  return (
    <>
      <path d="M0 34H11V56H0z" fill="#194b3f" />
      <path d="M45 34H56V56H45z" fill="#194b3f" />
      <rect x="11" y="40" width="34" height="16" fill="#061c1a" />
      {[
        [11, 13, "#b9783f"],
        [24, 8, "#c98a4b"],
      ].map(([x, w, fill]) => (
        <rect key={x} x={x as number} y="30" width={w as number} height="6" rx="3" fill={fill as string} stroke={OUTLINE} strokeWidth="0.8" />
      ))}
      <rect x="32" y="30" width="13" height="6" rx="3" fill="none" stroke="#f9cb72" strokeWidth="1.2" strokeDasharray="2 2" />
      <text x="38.5" y="27" textAnchor="middle" fontSize="7" fontWeight="900" fill="#f9cb72">
        4
      </text>
    </>
  );
}

/** Şifreli Yapraklar: three leaves up by four, the odd one out circled. */
function Leaves() {
  const leaves: [number, number, string, boolean][] = [
    [13, 36, "4", false],
    [28, 24, "8", false],
    [43, 36, "13", true],
  ];
  return (
    <>
      <path d="M6 46C18 40 38 40 50 46" stroke="#194b3f" strokeWidth="2.4" fill="none" strokeLinecap="round" />
      {leaves.map(([x, y, n, odd]) => (
        <g key={n} transform={`translate(${x} ${y})`}>
          <path d="M0 -10C7 -7 9 2 0 10C-9 2 -7 -7 0 -10z" fill={odd ? "#9b4033" : "#30755d"} stroke={OUTLINE} strokeWidth="0.8" />
          <text y="3" textAnchor="middle" fontSize={n.length > 1 ? 7 : 8} fontWeight="900" fill="#fff6e4">
            {n}
          </text>
          {odd && <circle r="12.5" fill="none" stroke="#f9cb72" strokeWidth="1.4" />}
        </g>
      ))}
    </>
  );
}

/** Işıklı Patika: stepping stones into the trees, the ones reached lit gold. */
function Trail() {
  const stones: [number, number, number, boolean][] = [
    [10, 48, 6, true],
    [22, 40, 5.2, true],
    [33, 33, 4.4, true],
    [42, 27, 3.8, false],
    [49, 22, 3.2, false],
  ];
  return (
    <>
      <rect x="40" y="6" width="3" height="20" fill="#194b3f" />
      <circle cx="41.5" cy="10" r="8" fill="#24624c" />
      {stones.map(([x, y, r, lit]) => (
        <g key={x}>
          {lit && <circle cx={x} cy={y} r={r + 3} fill="#f9cb72" opacity="0.25" />}
          <ellipse cx={x} cy={y} rx={r} ry={r * 0.6} fill={lit ? "#f9cb72" : "#3a5a50"} stroke={OUTLINE} strokeWidth="0.8" />
        </g>
      ))}
    </>
  );
}

/** Kadim Ağacın Sırrı: the old tree, its roots, a gold seal on the trunk. */
function Roots() {
  return (
    <>
      <path d="M24 52C24 40 25 32 24 26H32C31 32 32 40 32 52z" fill="#5b4130" stroke={OUTLINE} strokeWidth="0.8" />
      <path d="M24 50C18 52 12 53 8 54M32 50C38 52 44 53 48 54M27 52L25 56M29 52L31 56" stroke="#5b4130" strokeWidth="2" strokeLinecap="round" />
      <circle cx="28" cy="17" r="14" fill="#24624c" stroke={OUTLINE} strokeOpacity="0.4" />
      <circle cx="20" cy="20" r="8" fill="#30755d" />
      <circle cx="37" cy="19" r="8" fill="#30755d" />
      <circle cx="28" cy="38" r="5" fill="#f9cb72" stroke={OUTLINE} strokeWidth="0.8" />
      <text x="28" y="40.6" textAnchor="middle" fontSize="7" fontWeight="900" fill="#19342d">
        4
      </text>
    </>
  );
}
