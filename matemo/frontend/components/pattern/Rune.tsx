import { useId } from "react";
import type { Tile } from "@/lib/pattern/engine";
import { FOREST, tileLabel } from "@/lib/pattern/store";

/** A stone's accent (Kotlin: RuneTile): its colour, its shape's colour one along, gold numbers, jade arrows, violet sizes. */
export function runeAccent(tile: Tile): string {
  if (tile.kind === "color" || tile.kind === "dual") return FOREST.colors[tile.value % 6];
  if (tile.kind === "shape") return FOREST.colors[(tile.value + 1) % 6];
  if (tile.kind === "number" || tile.kind === "dots") return FOREST.gold;
  if (tile.kind === "direction" || tile.kind === "arrow") return FOREST.jade;
  return FOREST.violet;
}

/** The six shapes in a 48 box, radius ~17 around (24, 24) (Kotlin: RuneGem). */
function shapePath(shape: number): string {
  const c = 24;
  const r = 17.3;
  const pts = (n: number, inner?: number) =>
    Array.from({ length: inner ? n * 2 : n }, (_, i) => {
      const radius = inner && i % 2 === 1 ? r * inner : r;
      const a = (i * Math.PI * 2) / (inner ? n * 2 : n) - Math.PI / 2;
      return `${(c + Math.cos(a) * radius).toFixed(2)} ${(c + Math.sin(a) * radius).toFixed(2)}`;
    });
  switch (shape % 6) {
    case 0:
      return `M${c - r} ${c}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
    case 1:
      return `M${c} ${c - r}L${c + r} ${c + r * 0.9}L${c - r} ${c + r * 0.9}Z`;
    case 2: {
      const k = r * 0.19;
      return `M${c - r + k} ${c - r}H${c + r - k}Q${c + r} ${c - r} ${c + r} ${c - r + k}V${c + r - k}Q${c + r} ${c + r} ${c + r - k} ${c + r}H${c - r + k}Q${c - r} ${c + r} ${c - r} ${c + r - k}V${c - r + k}Q${c - r} ${c - r} ${c - r + k} ${c - r}Z`;
    }
    case 3:
      return `M${pts(5, 0.45).join("L")}Z`;
    case 4:
      return `M${pts(6).join("L")}Z`;
    default:
      return `M${c} ${c + r}C${c - r * 1.3} ${c + r * 0.1} ${c - r * 0.95} ${c - r * 0.8} ${c} ${c - r * 0.27}C${c + r * 0.95} ${c - r * 0.8} ${c + r * 1.3} ${c + r * 0.1} ${c} ${c + r}Z`;
  }
}

/** A stone's picture alone, in a 48 box. */
export function RuneGlyph({ tile, size = 48 }: { tile: Tile; size?: number }) {
  const id = useId();
  const accent = runeAccent(tile);
  if (tile.kind === "number") {
    // Long numbers (12.500, −0,25, 1.080°) get smaller to stay inside the stone.
    const text = tile.label ?? String(tile.value);
    return (
      <span className="font-black whitespace-nowrap tabular-nums" style={{ color: FOREST.cream, fontSize: Math.min(size * 0.48, (size * 1.2) / (0.62 * text.length)) }}>
        {text}
      </span>
    );
  }
  if (tile.kind === "dots") return <DotFigure count={tile.value} cols={tile.accent} size={size} />;
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" style={{ maxWidth: "100%", height: "auto" }} aria-hidden>
      {tile.kind === "color" && (
        <>
          <defs>
            <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor={accent} stopOpacity={0.85} />
              <stop offset="0.5" stopColor="#fff" stopOpacity={0.85} />
              <stop offset="1" stopColor={accent} />
            </linearGradient>
          </defs>
          <path d="M24 6.7L38.5 21.6L34.4 35.6L24 41.3L13.6 35.6L9.5 21.6Z" fill={`url(#${id})`} stroke={FOREST.cream} strokeOpacity={0.8} strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M17.1 20.2L24 11.1L26.1 21.1Z" fill="#fff" fillOpacity={0.65} />
        </>
      )}
      {(tile.kind === "shape" || tile.kind === "dual") && (
        <>
          <path
            d={shapePath(tile.kind === "dual" ? tile.accent : tile.value)}
            fill={accent}
            stroke="#fff"
            strokeOpacity={(tile.kind === "dual" ? tile.accent : tile.value) % 6 === 0 || (tile.kind === "dual" ? tile.accent : tile.value) % 6 === 2 ? 0 : 0.68}
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
          {tile.kind === "dual" && <circle cx="36.1" cy="12.2" r="2.9" fill={FOREST.gold} />}
        </>
      )}
      {tile.kind === "direction" && (
        <g transform={`rotate(${(tile.value % 4) * 90} 24 24)`}>
          <path d="M24 9V39M24 9L13 20M24 9L35 20" fill="none" stroke={accent} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      )}
      {tile.kind === "arrow" && (
        <g transform={`rotate(${(tile.value % 8) * 45} 24 24) translate(24 24) scale(${tile.accent >= 3 ? 1 : [0.55, 0.78, 1][tile.accent]}) translate(-24 -24)`}>
          <path d="M24 9V39M24 9L13 20M24 9L35 20" fill="none" stroke={accent} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      )}
      {tile.kind === "size" && (
        <g transform={`translate(24 24) scale(${[0.49, 0.76, 1][tile.value % 3]})`}>
          <path d="M0 -20L16 0L0 20L-16 0Z" fill={accent} />
        </g>
      )}
    </svg>
  );
}

/**
 * A figure that becomes a number: `count` dots in rows of `cols`, the short row on top, so each step of a growing
 * pattern adds one whole row under it.
 */
function DotFigure({ count, cols, size }: { count: number; cols: number; size: number }) {
  const c = Math.max(1, cols);
  const rows = Math.ceil(count / c);
  const cell = Math.min(44 / Math.max(c, rows, 3), 11);
  const top = (48 - rows * cell) / 2;
  const left = (48 - c * cell) / 2;
  const short = count - (rows - 1) * c;
  const dots = Array.from({ length: count }, (_, k) => {
    const row = k < short ? 0 : 1 + Math.floor((k - short) / c);
    const col = k < short ? k : (k - short) % c;
    return { x: left + (col + 0.5) * cell, y: top + (row + 0.5) * cell };
  });
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" style={{ maxWidth: "100%", height: "auto" }} aria-hidden>
      {dots.map((d, k) => (
        <circle key={k} cx={d.x} cy={d.y} r={cell * 0.36} fill={FOREST.gold} />
      ))}
    </svg>
  );
}

/**
 * A stone (Kotlin: RuneTile): a dark blue tile with its accent as a thin border, gold and a tone lighter when
 * chosen. With `label`, its name under the picture (on the choices, as in the Kotlin app).
 */
export function Rune({
  tile,
  selected = false,
  label = false,
  wrong = false,
  className = "",
}: {
  tile: Tile;
  selected?: boolean;
  label?: boolean;
  wrong?: boolean;
  className?: string;
}) {
  const accent = runeAccent(tile);
  return (
    <span
      className={`flex flex-col items-center justify-center rounded-[15px] px-1 py-1.5 transition-transform ${selected ? "scale-[1.045]" : ""} ${className}`}
      style={{
        background: selected ? "#2b6587" : "#244d79",
        border: `${selected || wrong ? 2 : 1}px solid ${wrong ? "#ff8fa3" : selected ? FOREST.gold : `${accent}a6`}`,
      }}
      aria-label={tileLabel(tile)}
    >
      <span className="flex h-12 items-center justify-center">
        <RuneGlyph tile={tile} />
      </span>
      {label && <span className="mt-0.5 line-clamp-2 text-center text-[10px] leading-tight font-bold text-ink">{tileLabel(tile)}</span>}
    </span>
  );
}

/** An empty place in the row: a glowing frame with `?` or the place's number. */
export function RuneSlot({ text = "?", className = "" }: { text?: string; className?: string }) {
  return (
    <span
      className={`slot-glow flex h-16 items-center justify-center rounded-[15px] border-2 border-[#ffd77c] bg-[#123f64] text-2xl font-black text-[#ffd77c] ${className}`}
    >
      {text}
    </span>
  );
}
