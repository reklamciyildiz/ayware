import type { Ball, Board } from "@/lib/space/content";
import { say, sayLabel } from "@/lib/space/text";

/** The balls' colours, bright on the night panel. */
export const BALL_COLOR: Record<Ball, string> = {
  red: "#ff6b6b",
  blue: "#5aa9ff",
  green: "#5ee08f",
  yellow: "#ffd24d",
  purple: "#b98cff",
};

/**
 * What a question shows besides its words (lib/space/content.ts): a tally of dots in fives, a small table, the steps of
 * an algorithm, balls in a bag (or two bags), number cards.
 */
export function TaskBoard({ board }: { board: Board }) {
  switch (board.kind) {
    case "tally":
      return (
        <div className="mt-1.5 flex flex-col gap-1">
          {board.rows.map((row, i) => (
            <div key={i} className="flex items-center gap-2">
              <span className="w-28 shrink-0 truncate text-sm font-bold text-ink-soft">{say(row.name)}</span>
              <span className="flex flex-wrap gap-1.5" aria-label={String(row.n)}>
                {Array.from({ length: Math.ceil(row.n / 5) }, (_, g) => (
                  <span key={g} className="flex gap-0.75">
                    {Array.from({ length: Math.min(5, row.n - g * 5) }, (_, d) => (
                      <span key={d} className="size-2.5 rounded-full bg-gold" />
                    ))}
                  </span>
                ))}
              </span>
            </div>
          ))}
        </div>
      );
    case "table":
      return (
        <table className="mt-1.5 text-sm tabular-nums">
          <thead>
            <tr>
              {board.head.map((h, i) => (
                <th key={i} className="border-b border-white/15 px-2 py-0.5 text-left font-bold text-ink-soft">
                  {sayLabel(h)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {board.rows.map((row, i) => (
              <tr key={i}>
                {row.name !== undefined && <td className="px-2 py-0.5 font-bold">{sayLabel(row.name)}</td>}
                {row.cells.map((c, j) => (
                  <td key={j} className="px-2 py-0.5 font-black">
                    {c < 0 ? `−${-c}` : c}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      );
    case "flow":
      return (
        <ol className="mt-1.5 flex flex-col gap-1 text-sm font-bold">
          {board.steps.map((s, i) => (
            <li key={i} className="flex items-center gap-2">
              <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-[#69e9dc]/20 text-xs text-[#69e9dc]">{i + 1}</span>
              <span className="rounded-lg bg-white/8 px-2 py-0.5">{say(s)}</span>
            </li>
          ))}
        </ol>
      );
    case "bag":
      return (
        <div className="mt-1.5 flex flex-wrap gap-3">
          {board.bags.map((bag, i) => (
            <div key={i} className="flex items-center gap-2 rounded-2xl border border-white/15 bg-white/6 px-2.5 py-1.5">
              {bag.name && <span className="text-lg font-black text-gold">{bag.name}</span>}
              <span className="flex max-w-56 flex-wrap gap-1">
                {bag.balls.flatMap((b) =>
                  Array.from({ length: b.n }, (_, j) => (
                    <span key={`${b.ball}${j}`} className="size-3.5 rounded-full shadow-[inset_-2px_-2px_0_rgba(0,0,0,0.25)]" style={{ background: BALL_COLOR[b.ball] }} />
                  )),
                )}
              </span>
            </div>
          ))}
        </div>
      );
    case "list":
      return (
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {board.values.map((v, i) => (
            <span key={i} className="min-w-8 rounded-lg border border-white/20 bg-white/8 px-1.5 py-0.5 text-center font-black tabular-nums">
              {v}
            </span>
          ))}
        </div>
      );
  }
}
