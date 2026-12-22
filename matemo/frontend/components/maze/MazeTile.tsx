/**
 * Matematik Labirenti's picture, drawn like the other games': a maze from above on a violet ground, the blue explorer
 * at the entrance, a locked gold gate on the way, the gold exit in the far corner. Flat shapes. `wide` is the lobby's
 * banner, the maze goes on to both sides.
 */
const PATH = "#bce8d8";
const WALL = "#2a1a63";

/** A fixed little maze, 9 × 7 cells, 1 = path. */
const GRID = ["111110111", "100010101", "101110101", "101000101", "101111101", "100000001", "111111111"];

export function MazeTile({ className, wide = false }: { className?: string; wide?: boolean }) {
  const cell = 9;
  const ox = 19.5;
  const oy = 13.5;
  const sides = wide ? [-1, 1] : [];
  return (
    <svg viewBox={wide ? "-50 0 220 90" : "0 0 120 90"} preserveAspectRatio="xMidYMid slice" className={className} aria-hidden>
      <rect x="-60" width="240" height="90" fill="#5b2fc2" />
      {/* The maze's ground continues to the sides in the banner. */}
      {sides.map((side) =>
        [0, 1, 2, 3, 4, 5, 6].map((row) => (
          <rect
            key={`${side}-${row}`}
            x={side < 0 ? -48 : 106}
            y={oy + row * cell + 0.8}
            width="62"
            height={cell - 1.6}
            rx="2"
            fill={row % 2 === 0 ? PATH : WALL}
            fillOpacity={row % 2 === 0 ? 0.35 : 0.6}
          />
        )),
      )}
      <rect x={ox - 3} y={oy - 3} width={GRID[0].length * cell + 6} height={GRID.length * cell + 6} rx="5" fill={WALL} />
      {GRID.map((row, y) =>
        [...row].map((c, x) =>
          c === "1" ? <rect key={`${x}-${y}`} x={ox + x * cell + 0.6} y={oy + y * cell + 0.6} width={cell - 1.2} height={cell - 1.2} rx="2" fill={PATH} /> : null,
        ),
      )}
      {/* A locked gate on the way. */}
      <rect x={ox + 4 * cell + 1.4} y={oy + 4 * cell + 1.4} width={cell - 2.8} height={cell - 2.8} rx="1.5" fill="#ffd479" />
      <rect x={ox + 4 * cell + 3.1} y={oy + 4 * cell + 4.2} width="2.8" height="2.2" rx="0.4" fill="#7a4b00" />
      <path
        d={`M${ox + 4 * cell + 3.6} ${oy + 4 * cell + 4.3}v-0.7a0.9 0.9 0 0 1 1.8 0v0.7`}
        fill="none"
        stroke="#7a4b00"
        strokeWidth="0.6"
      />
      {/* The exit. */}
      <circle cx={ox + 8 * cell + 4.5} cy={oy + 0 * cell + 4.5} r="4.6" fill="#ffd479" fillOpacity={0.5} />
      <circle cx={ox + 8 * cell + 4.5} cy={oy + 0 * cell + 4.5} r="2.5" fill="#ffd479" />
      {/* The explorer at the entrance. */}
      <circle cx={ox + 4.5} cy={oy + 6 * cell + 4.5} r="3.6" fill="#2186cc" stroke="#fff" strokeWidth="0.8" />
      <circle cx={ox + 3.5} cy={oy + 6 * cell + 4} r="0.5" fill="#fff" />
      <circle cx={ox + 5.5} cy={oy + 6 * cell + 4} r="0.5" fill="#fff" />
    </svg>
  );
}
