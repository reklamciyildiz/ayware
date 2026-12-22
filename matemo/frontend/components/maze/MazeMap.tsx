"use client";

import { t } from "@/lib/i18n";
import { DIRECTIONS, neighbour, WIDTH, type Direction, type Maze, type MazeRun } from "@/lib/maze/engine";
import { MAZE } from "@/lib/maze/store";

/**
 * The maze seen from above, as the Kotlin app's MazeMap: pale paths, dark walls, gold locked gates, green open ones,
 * the gold exit, the child as a blue face. A tap on a path next to the child walks there; `next` glows when the
 * guide was asked.
 */
export function MazeMap({
  maze,
  run,
  next,
  onMove,
}: {
  maze: Maze;
  run: MazeRun;
  next: number | null;
  onMove: (dir: Direction) => void;
}) {
  const cells = Array.from({ length: WIDTH * WIDTH }, (_, i) => i);
  const at = (cell: number) => [(cell % WIDTH) * 10, Math.floor(cell / WIDTH) * 10] as const;
  const [px, py] = at(run.cell);

  return (
    <svg
      viewBox={`0 0 ${WIDTH * 10} ${WIDTH * 10}`}
      className="block w-full touch-manipulation select-none"
      role="img"
      aria-label={t("maze.map")}
      onPointerDown={(e) => {
        const box = e.currentTarget.getBoundingClientRect();
        const x = Math.floor(((e.clientX - box.left) / box.width) * WIDTH);
        const y = Math.floor(((e.clientY - box.top) / box.height) * WIDTH);
        const tapped = y * WIDTH + x;
        const dir = (Object.keys(DIRECTIONS) as Direction[]).find((d) => neighbour(run.cell, d) === tapped);
        if (dir) onMove(dir);
      }}
    >
      <rect width={WIDTH * 10} height={WIDTH * 10} rx="6" fill="#123a62" />
      {cells.map((cell) => {
        const [x, y] = at(cell);
        const open = maze.walkable.has(cell);
        return (
          <g key={cell}>
            <rect x={x + 0.6} y={y + 0.6} width="8.8" height="8.8" rx="2" fill={open ? MAZE.path : MAZE.wall} />
            {!open && <rect x={x + 1.9} y={y + 1.7} width="4.4" height="0.9" rx="0.4" fill="#37728c" fillOpacity={0.65} />}
          </g>
        );
      })}
      {next !== null && (
        <rect
          x={at(next)[0] + 0.3}
          y={at(next)[1] + 0.3}
          width="9.4"
          height="9.4"
          rx="2.2"
          fill="none"
          stroke={MAZE.gold}
          strokeWidth="1.2"
          className="slot-glow"
        />
      )}
      {maze.gates.map((gate, i) => {
        const [x, y] = at(gate.cell);
        const opened = (run.opened & (1 << i)) !== 0;
        return (
          <g key={gate.cell}>
            <rect x={x + 1.6} y={y + 1.6} width="6.8" height="6.8" rx="1.7" fill={opened ? MAZE.open : MAZE.gold} />
            {!opened && (
              <>
                {/* A padlock. */}
                <path d={`M${x + 3.8} ${y + 4.6}V${y + 3.9}a1.2 1.2 0 0 1 2.4 0V${y + 4.6}`} fill="none" stroke="#7a4b00" strokeWidth="0.7" />
                <rect x={x + 3.3} y={y + 4.5} width="3.4" height="2.6" rx="0.5" fill="#7a4b00" />
              </>
            )}
          </g>
        );
      })}
      {(() => {
        const [x, y] = at(maze.exit);
        return (
          <g>
            <circle cx={x + 5} cy={y + 5} r="4.5" fill={MAZE.gold} fillOpacity={0.45} />
            <circle cx={x + 5} cy={y + 5} r="2.4" fill={MAZE.gold} />
          </g>
        );
      })()}
      <g className="transition-transform duration-150" style={{ transform: `translate(${px}px, ${py}px)` }}>
        <circle cx="5" cy="5" r="4.7" fill="#fff" fillOpacity={0.25} />
        <circle cx="5" cy="5" r="3.4" fill={MAZE.you} />
        <circle cx="5" cy="5" r="2.7" fill="none" stroke="#fff" strokeWidth="0.6" />
        <circle cx="4" cy="4.55" r="0.45" fill="#fff" />
        <circle cx="6" cy="4.55" r="0.45" fill="#fff" />
      </g>
    </svg>
  );
}
