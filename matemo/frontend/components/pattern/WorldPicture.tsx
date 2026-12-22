import type { World } from "@/lib/pattern/engine";
import { FOREST } from "@/lib/pattern/store";

/**
 * A world's picture for the lobby's rows (Selim, 7 December 2026: a round is one world), drawn like `PatternTile`: the
 * same teal forest at dusk, flat stones with a dark outline, the stones' own colours. Each shows a row of what the world
 * asks to continue, its next place empty and gold: colour stones in a rhythm, shapes in turn, numbers going up by two,
 * arrows turning under diamonds that grow, the pairs of colour and shape under the Rule Crystal.
 */
const OUTLINE = "#0b1230";
const X = [2.5, 15.5, 28.5, 41.5];

export function WorldPicture({ world, className }: { world: World; className?: string }) {
  return (
    <svg viewBox="0 0 56 56" className={className} aria-hidden>
      <rect width="56" height="56" fill="#166b7e" />
      {world === "colors" && <Trees moon />}
      {world === "shapes" && <Garden />}
      {world === "numbers" && <Trees />}
      {world === "motion" && <Growing />}
      {world === "rules" && <Crystal />}
      <path d="M0 35Q28 29 56 34V56H0Z" fill="#0c254d" />
      <Row world={world} />
    </svg>
  );
}

/** Four places along the path, each a little lower than the one before it; the last is empty. */
function Row({ world }: { world: World }) {
  const glyphs: Record<World, React.ReactNode[]> = {
    colors: [<Gem key="0" fill={FOREST.colors[0]} />, <Gem key="1" fill={FOREST.colors[1]} />, <Gem key="2" fill={FOREST.colors[0]} />],
    shapes: [<Shape key="0" shape={0} />, <Shape key="1" shape={1} />, <Shape key="2" shape={2} />],
    numbers: ["2", "4", "6"].map((n) => (
      <text key={n} x="6" y="8.7" textAnchor="middle" fontSize="7.5" fontWeight="900" fill={FOREST.cream}>
        {n}
      </text>
    )),
    motion: [0, 90, 180].map((turn) => <Arrow key={turn} turn={turn} />),
    rules: [<Shape key="0" shape={0} color={0} dot />, <Shape key="1" shape={1} color={1} dot />, <Shape key="2" shape={0} color={0} dot />],
  };
  return (
    <>
      {X.map((x, i) => {
        const y = 38 + (i % 2) * 1.5;
        const last = i === X.length - 1;
        return (
          <g key={x} transform={`translate(${x} ${y})`}>
            <rect
              width="12"
              height="12"
              rx="3.2"
              fill={last ? "#123f64" : "#244d79"}
              stroke={last ? FOREST.gold : OUTLINE}
              strokeOpacity={last ? 1 : 0.5}
              strokeWidth={last ? 1.3 : 1}
            />
            {last ? (
              <text x="6" y="9" textAnchor="middle" fontSize="8.5" fontWeight="900" fill={FOREST.gold}>
                ?
              </text>
            ) : (
              glyphs[world][i]
            )}
          </g>
        );
      })}
    </>
  );
}

/** A colour stone's gem, as the forest tile's (a 12 box). */
function Gem({ fill }: { fill: string }) {
  return (
    <>
      <path d="M6 2L9.6 5.2L8.4 9.4H3.6L2.4 5.2Z" fill={fill} />
      <path d="M4 5.1L6 2.7L6.5 5.4Z" fill="#fff" fillOpacity={0.6} />
    </>
  );
}

/** Circle, triangle, square, in a shape stone's colour (`runeAccent`: the colour one along) or a pair's own. */
function Shape({ shape, color, dot = false }: { shape: number; color?: number; dot?: boolean }) {
  const fill = FOREST.colors[color ?? (shape + 1) % 6];
  return (
    <>
      {shape === 0 && <circle cx="6" cy="6" r="3.7" fill={fill} />}
      {shape === 1 && <path d="M6 2.2L9.9 9.4H2.1Z" fill={fill} strokeLinejoin="round" />}
      {shape === 2 && <rect x="2.3" y="2.3" width="7.4" height="7.4" rx="1.3" fill={fill} />}
      {dot && <circle cx="9.6" cy="2.6" r="1.1" fill={FOREST.gold} />}
    </>
  );
}

/** A direction stone's jade arrow, turned clockwise by `turn` degrees. */
function Arrow({ turn }: { turn: number }) {
  return (
    <g transform={`rotate(${turn} 6 6)`}>
      <path d="M6 2.4V9.6M6 2.4L3.3 5.1M6 2.4L8.7 5.1" fill="none" stroke={FOREST.jade} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </g>
  );
}

/** Renk Patikası and Sayı Yolu: dark trees on two rows, the moon for the first. */
function Trees({ moon = false }: { moon?: boolean }) {
  return (
    <>
      {moon && <circle cx="44" cy="11" r="5" fill={FOREST.gold} fillOpacity={0.9} />}
      <g fill="#0f4f5c" stroke={OUTLINE} strokeOpacity={0.35} strokeWidth="0.8">
        <path d="M2 34L10 10L18 34Z" />
        <path d="M14 34L23 6L32 34Z" />
        <path d="M38 34L46 16L54 34Z" />
      </g>
      <path d="M28 35L34 20L40 35Z" fill="#0c3f52" />
    </>
  );
}

/** Şekil Bahçesi: round hedges of a garden instead of trees. */
function Garden() {
  return (
    <g fill="#0f4f5c" stroke={OUTLINE} strokeOpacity={0.35} strokeWidth="0.8">
      <circle cx="9" cy="28" r="8" />
      <circle cx="20" cy="24" r="9" />
      <circle cx="40" cy="26" r="8.5" />
      <circle cx="51" cy="29" r="6.5" />
      <rect x="30" y="14" width="7" height="20" rx="3.5" fill="#0c3f52" />
    </g>
  );
}

/** Hareketli Totemler: a size stone's violet diamond, three times, each larger. */
function Growing() {
  return (
    <>
      {[
        [12, 0.32],
        [26, 0.5],
        [43, 0.72],
      ].map(([x, scale]) => (
        <g key={x} transform={`translate(${x} 20) scale(${scale})`}>
          <path d="M0 -20L16 0L0 20L-16 0Z" fill={FOREST.violet} />
        </g>
      ))}
    </>
  );
}

/** Kural Kristali: the crystal the forest wakes, facets in two tones of violet. */
function Crystal() {
  return (
    <g transform="translate(28 4)">
      <path d="M0 0L9 9L5 27H-5L-9 9Z" fill={FOREST.violet} />
      <path d="M0 0L9 9L0 12L-9 9Z" fill="#d9ccff" />
      <path d="M0 12L5 27H-5Z" fill="#9a82f0" />
    </g>
  );
}
