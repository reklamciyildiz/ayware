import type { ReactNode } from "react";
import type { Cevian, Prim, Stone, Tone } from "@/lib/geometry/content";
import { cornerAngle, corners, near, sideLength, type Flat, type Pt, type Solid } from "@/lib/geometry/shapes";
import { GEO, say, SHAPE_TINT, SOLID_TINT } from "@/lib/geometry/store";

/**
 * The castle's drawings: a stone in a 100 × 100 box (a flat shape, a solid, an angle, cells, a triangle's special
 * line, a small figure), and a figure in a 200 × 140 box made of simple parts. Shapes come from lib/geometry/shapes.ts,
 * so a stone is drawn as the task says it is: equal sides get the same ticks, right angles their square.
 */

const TONE: Record<Tone, string> = { ink: GEO.ink, gold: GEO.gold, mint: GEO.mint, soft: "#a9cfdc", rose: "#ffa5cb", sky: "#73ecf4" };
const FILL = "#2e729b";

const add = (a: Pt, b: Pt): Pt => [a[0] + b[0], a[1] + b[1]];
const sub = (a: Pt, b: Pt): Pt => [a[0] - b[0], a[1] - b[1]];
const mul = (a: Pt, k: number): Pt => [a[0] * k, a[1] * k];
const unit = (a: Pt): Pt => mul(a, 1 / (Math.hypot(a[0], a[1]) || 1));
const pts = (ps: Pt[]) => ps.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(" ");

/** Ticks across the middle of a side: n short strokes. */
function Ticks({ a, b, n, color }: { a: Pt; b: Pt; n: number; color: string }) {
  const m = mul(add(a, b), 0.5);
  const along = unit(sub(b, a));
  const across: Pt = [-along[1], along[0]];
  return (
    <>
      {Array.from({ length: n }, (_, i) => {
        const c = add(m, mul(along, (i - (n - 1) / 2) * 4.6));
        const p = add(c, mul(across, 6.5));
        const q = add(c, mul(across, -6.5));
        return <line key={i} x1={p[0]} y1={p[1]} x2={q[0]} y2={q[1]} stroke={color} strokeWidth="2.8" strokeLinecap="round" />;
      })}
    </>
  );
}

/** The little square in a right angle. */
function RightMark({ c, a, b, s = 10, color }: { c: Pt; a: Pt; b: Pt; s?: number; color: string }) {
  const u = mul(unit(sub(a, c)), s);
  const v = mul(unit(sub(b, c)), s);
  return <polyline points={pts([add(c, u), add(add(c, u), v), add(c, v)])} fill="none" stroke={color} strokeWidth="2.4" />;
}

/**
 * A flat shape in a 100 × 100 box: filled in its tint, or only its outline (a bridge slot waiting for its stone). The
 * circle (çember) is a ring, the disc (daire) is filled. `marks` puts ticks on equal sides and squares in right angles.
 */
export function ShapeIcon({
  shape,
  color,
  outline = false,
  turn = 0,
  size = 1,
  marks = false,
  diag = false,
}: {
  shape: Flat;
  color?: string;
  outline?: boolean;
  turn?: number;
  size?: number;
  marks?: boolean;
  diag?: boolean;
}) {
  const tint = color ?? SHAPE_TINT[shape];
  const transform = `rotate(${turn} 50 50) translate(50 50) scale(${size}) translate(-50 -50)`;
  const ink = outline ? tint : "#ffffff";
  if (shape === "circle" || shape === "disc") {
    const ring = shape === "circle";
    return (
      <g transform={transform}>
        {outline ? (
          <circle cx="50" cy="50" r="34" fill={ring ? "none" : tint} fillOpacity={ring ? 0 : 0.22} stroke={tint} strokeWidth={ring ? 6 : 3.5} strokeDasharray="7 5" />
        ) : ring ? (
          <circle cx="50" cy="50" r="33" fill="none" stroke={tint} strokeWidth="8" />
        ) : (
          <circle cx="50" cy="50" r="34" fill={tint} stroke="#fff" strokeOpacity={0.55} strokeWidth="2.5" />
        )}
        {(diag || marks) && <circle cx="50" cy="50" r="2.6" fill={ink} />}
      </g>
    );
  }
  const unitPts = corners(shape);
  const p = unitPts.map(([x, y]): Pt => [x * 100, y * 100]);
  const lengths = unitPts.map((_, i) => sideLength(unitPts, i));
  // Equal sides share a number of ticks; a side equal to no other has none.
  const groups: number[][] = [];
  lengths.forEach((l, i) => {
    const g = groups.find((xs) => near(lengths[xs[0]], l));
    if (g) g.push(i);
    else groups.push([i]);
  });
  const tickOf = new Map<number, number>();
  groups.filter((g) => g.length > 1).forEach((g, k) => g.forEach((i) => tickOf.set(i, k + 1)));
  return (
    <g transform={transform}>
      <polygon
        points={pts(p)}
        fill={outline ? tint : tint}
        fillOpacity={outline ? 0.16 : 1}
        stroke={outline ? tint : "#fff"}
        strokeOpacity={outline ? 1 : 0.55}
        strokeWidth={outline ? 3.5 : 2.5}
        strokeDasharray={outline ? "7 5" : undefined}
        strokeLinejoin="round"
      />
      {diag && p.length === 4 && (
        <>
          <line x1={p[0][0]} y1={p[0][1]} x2={p[2][0]} y2={p[2][1]} stroke={GEO.ink} strokeWidth="2" strokeDasharray="4 3" />
          <line x1={p[1][0]} y1={p[1][1]} x2={p[3][0]} y2={p[3][1]} stroke={GEO.ink} strokeWidth="2" strokeDasharray="4 3" />
        </>
      )}
      {marks &&
        p.map((pt, i) => {
          const next = p[(i + 1) % p.length];
          const prev = p[(i + p.length - 1) % p.length];
          return (
            <g key={i}>
              {tickOf.has(i) && <Ticks a={pt} b={next} n={tickOf.get(i)!} color={GEO.ink} />}
              {Math.abs(cornerAngle(unitPts, i) - 90) < 1.5 && <RightMark c={pt} a={prev} b={next} color={GEO.ink} />}
            </g>
          );
        })}
    </g>
  );
}

/** A solid, shaded: the front in its tint, the top lighter, the side darker. */
export function SolidIcon({ solid, ghost = false }: { solid: Solid; ghost?: boolean }) {
  const c = SOLID_TINT[solid];
  const face = { fill: c, stroke: "#fff", strokeOpacity: 0.6, strokeWidth: 2, strokeLinejoin: "round" as const };
  const light = { fill: "#fff", fillOpacity: 0.32 };
  const dark = { fill: "#000", fillOpacity: 0.22 };
  const box = (x: number, y: number, w: number, h: number, d: number) => {
    const front: Pt[] = [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
    const top: Pt[] = [[x, y], [x + d, y - d], [x + w + d, y - d], [x + w, y]];
    const side: Pt[] = [[x + w, y], [x + w + d, y - d], [x + w + d, y + h - d], [x + w, y + h]];
    return (
      <>
        <polygon points={pts(front)} {...face} />
        <polygon points={pts(top)} {...face} />
        <polygon points={pts(top)} {...light} />
        <polygon points={pts(side)} {...face} />
        <polygon points={pts(side)} {...dark} />
      </>
    );
  };
  let art: ReactNode;
  switch (solid) {
    case "cube":
      art = box(18, 38, 46, 46, 20);
      break;
    case "squarePrism":
      art = box(30, 30, 30, 62, 15);
      break;
    case "rectPrism":
      art = box(10, 46, 62, 34, 22);
      break;
    case "triPrism": {
      const front: Pt[] = [[10, 82], [56, 82], [33, 42]];
      const back = front.map(([x, y]): Pt => [x + 32, y - 22]);
      // Seen from the front, a little from the right: the triangle in front, the right slope going back.
      art = (
        <>
          <polygon points={pts([front[1], back[1], back[2], front[2]])} {...face} />
          <polygon points={pts([front[1], back[1], back[2], front[2]])} {...dark} />
          <polygon points={pts(front)} {...face} />
        </>
      );
      break;
    }
    case "pyramid": {
      const base: Pt[] = [[16, 78], [62, 78], [84, 62], [38, 62]];
      const apex: Pt = [50, 14];
      art = (
        <>
          <polygon points={pts([base[1], base[2], apex])} {...face} />
          <polygon points={pts([base[1], base[2], apex])} {...dark} />
          <polygon points={pts([base[0], base[1], apex])} {...face} />
        </>
      );
      break;
    }
    case "cylinder":
      art = (
        <>
          <path d="M22 26 L22 76 A28 10 0 0 0 78 76 L78 26 Z" {...face} />
          <ellipse cx="50" cy="26" rx="28" ry="10" {...face} />
          <ellipse cx="50" cy="26" rx="28" ry="10" {...light} />
        </>
      );
      break;
    case "cone":
      art = (
        <>
          <path d="M50 12 L20 76 A30 10 0 0 0 80 76 Z" {...face} />
          <path d="M20 76 A30 10 0 0 1 80 76" fill="none" stroke="#fff" strokeOpacity={0.45} strokeWidth="1.6" strokeDasharray="3 3" />
        </>
      );
      break;
    case "sphere":
      art = (
        <>
          <circle cx="50" cy="52" r="34" {...face} />
          <ellipse cx="50" cy="52" rx="34" ry="10" fill="none" stroke="#fff" strokeOpacity={0.45} strokeWidth="1.6" strokeDasharray="3 3" />
          <circle cx="38" cy="38" r="9" fill="#fff" fillOpacity={0.35} />
        </>
      );
      break;
  }
  return <g opacity={ghost ? 0.5 : 1}>{art}</g>;
}

/** An angle: two rays from the middle, its mark (a square when it is right). */
export function AngleIcon({ deg, turn = 0, color = GEO.gold }: { deg: number; turn?: number; color?: string }) {
  const o: Pt = [50, 50];
  const ray = (a: number, l: number): Pt => [o[0] + Math.cos((a * Math.PI) / 180) * l, o[1] - Math.sin((a * Math.PI) / 180) * l];
  const a = ray(turn, 42);
  const b = ray(turn + deg, 42);
  const p = ray(turn, 14);
  const q = ray(turn + deg, 14);
  return (
    <g>
      {deg === 90 ? (
        <RightMark c={o} a={a} b={b} s={11} color={GEO.mint} />
      ) : (
        <path d={`M${p[0]} ${p[1]} A14 14 0 ${deg > 180 ? 1 : 0} 0 ${q[0]} ${q[1]}`} fill="none" stroke={GEO.mint} strokeWidth="2.6" />
      )}
      <line x1={o[0]} y1={o[1]} x2={a[0]} y2={a[1]} stroke={color} strokeWidth="5" strokeLinecap="round" />
      <line x1={o[0]} y1={o[1]} x2={b[0]} y2={b[1]} stroke={color} strokeWidth="5" strokeLinecap="round" />
      <circle cx={o[0]} cy={o[1]} r="4" fill="#fff" />
    </g>
  );
}

/** Cells on their own grid, in a 100 × 100 box. */
export function CellsIcon({ cols, rows, cells, color = GEO.mint }: { cols: number; rows: number; cells: number[]; color?: string }) {
  const s = Math.min(84 / cols, 84 / rows);
  const x0 = 50 - (cols * s) / 2;
  const y0 = 50 - (rows * s) / 2;
  const lit = new Set(cells);
  return (
    <g>
      {Array.from({ length: cols * rows }, (_, i) => (
        <rect
          key={i}
          x={x0 + (i % cols) * s}
          y={y0 + Math.floor(i / cols) * s}
          width={s}
          height={s}
          fill={lit.has(i) ? color : "none"}
          stroke={lit.has(i) ? GEO.ink : "#fff"}
          strokeOpacity={lit.has(i) ? 0.8 : 0.22}
          strokeWidth={lit.has(i) ? 1.6 : 1}
        />
      ))}
    </g>
  );
}

/** A triangle with one special line from its top corner (MAT.7.3): median, bisector, height, or a side's perpendicular bisector. */
export function CevianIcon({ which }: { which: Cevian }) {
  const A: Pt = [22, 16];
  const B: Pt = [94, 86];
  const C: Pt = [6, 86];
  const M: Pt = [50, 86];
  const ab = Math.hypot(B[0] - A[0], B[1] - A[1]);
  const ac = Math.hypot(C[0] - A[0], C[1] - A[1]);
  const D: Pt = [B[0] + (C[0] - B[0]) * (ab / (ab + ac)), 86];
  const H: Pt = [A[0], 86];
  const line = (p: Pt, q: Pt) => <line x1={p[0]} y1={p[1]} x2={q[0]} y2={q[1]} stroke={GEO.gold} strokeWidth="3.5" strokeLinecap="round" />;
  const arcAt = (v: Pt, from: Pt, to: Pt, r: number) => {
    const p = add(v, mul(unit(sub(from, v)), r));
    const q = add(v, mul(unit(sub(to, v)), r));
    return <path d={`M${p[0]} ${p[1]} A${r} ${r} 0 0 0 ${q[0]} ${q[1]}`} fill="none" stroke={GEO.mint} strokeWidth="2" />;
  };
  return (
    <g>
      <polygon points={pts([A, B, C])} fill={FILL} stroke="#fff" strokeOpacity={0.6} strokeWidth="2" strokeLinejoin="round" />
      {which === "median" && (
        <>
          {line(A, M)}
          <Ticks a={C} b={M} n={1} color={GEO.mint} />
          <Ticks a={M} b={B} n={1} color={GEO.mint} />
        </>
      )}
      {which === "bisector" && (
        <>
          {line(A, D)}
          {arcAt(A, C, D, 16)}
          {arcAt(A, D, B, 20)}
        </>
      )}
      {which === "altitude" && (
        <>
          {line(A, H)}
          <RightMark c={H} a={A} b={B} color={GEO.mint} />
        </>
      )}
      {which === "perpendicular" && (
        <>
          {line([50, 96], [50, 40])}
          <RightMark c={M} a={[50, 40]} b={B} color={GEO.mint} />
          <Ticks a={C} b={M} n={1} color={GEO.mint} />
          <Ticks a={M} b={B} n={1} color={GEO.mint} />
        </>
      )}
      <circle cx={A[0]} cy={A[1]} r="3" fill="#fff" />
    </g>
  );
}

/** A stone's drawing in a 100 × 100 box (a text stone is written, not drawn: see StoneFace). */
export function StoneArt({ stone, outline = false }: { stone: Stone; outline?: boolean }) {
  switch (stone.k) {
    case "flat":
      return <ShapeIcon shape={stone.shape} turn={stone.turn} size={stone.size} marks={stone.marks} diag={stone.diag} outline={outline} color={outline ? GEO.gold : undefined} />;
    case "solid":
      return <SolidIcon solid={stone.solid} ghost={outline} />;
    case "angle":
      return <AngleIcon deg={stone.deg} turn={stone.turn} />;
    case "cells":
      return <CellsIcon cols={stone.cols} rows={stone.rows} cells={stone.cells} />;
    case "cevian":
      return <CevianIcon which={stone.which} />;
    case "figure":
      return <Prims prims={stone.prims} />;
    case "text":
      return (
        <text x="50" y="54" textAnchor="middle" dominantBaseline="middle" fontSize="16" fontWeight="900" fill="#fff">
          {say(stone.text)}
        </text>
      );
  }
}

/** A stone as it sits on the shelf or in a slot: drawn, or written when it is a text. */
export function StoneFace({ stone, outline = false, className = "size-20" }: { stone: Stone; outline?: boolean; className?: string }) {
  if (stone.k === "text") {
    const s = say(stone.text);
    return <span className={`flex items-center justify-center px-1 text-center leading-tight font-black ${s.length > 14 ? "text-sm" : s.length > 7 ? "text-base" : "text-2xl"} ${className.replace(/size-\S+/, "min-h-16")}`}>{s}</span>;
  }
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden>
      <StoneArt stone={stone} outline={outline} />
    </svg>
  );
}

/** A figure in a 200 × 140 box. */
export function Figure({ prims, className = "mx-auto block h-48 w-full" }: { prims: Prim[]; className?: string }) {
  if (prims.length === 0) return null;
  return (
    <svg viewBox="0 0 200 140" className={className} aria-hidden>
      <Prims prims={prims} />
    </svg>
  );
}

function Prims({ prims }: { prims: Prim[] }) {
  return (
    <>
      {prims.map((x, i) => (
        <PrimArt key={i} x={x} />
      ))}
    </>
  );
}

function PrimArt({ x }: { x: Prim }) {
  const tone = (t: Tone | undefined, fallback: string) => (t ? TONE[t] : fallback);
  switch (x.p) {
    case "poly":
      return (
        <polygon
          points={pts(x.pts)}
          fill={x.fill && !x.open ? (x.tone ? tone(x.tone, FILL) : FILL) : "none"}
          fillOpacity={x.fill && x.tone ? 0.55 : 1}
          stroke={x.fill && x.tone ? "#fff" : tone(x.tone, GEO.gold)}
          strokeOpacity={x.fill && x.tone ? 0.6 : 1}
          strokeWidth="2.4"
          strokeDasharray={x.dash ? "5 4" : undefined}
          strokeLinejoin="round"
        />
      );
    case "line":
      return <line x1={x.a[0]} y1={x.a[1]} x2={x.b[0]} y2={x.b[1]} stroke={tone(x.tone, "#fff")} strokeWidth={x.w ?? 2} strokeDasharray={x.dash ? "5 4" : undefined} strokeLinecap="round" />;
    case "circle":
      return <circle cx={x.c[0]} cy={x.c[1]} r={x.r} fill={x.fill ? (x.tone ? tone(x.tone, FILL) : FILL) : "none"} fillOpacity={x.fill && x.tone ? 0.7 : 1} stroke={x.tone && x.fill ? "#fff" : tone(x.tone, GEO.gold)} strokeOpacity={x.tone && x.fill ? 0.6 : 1} strokeWidth="2.4" strokeDasharray={x.dash ? "5 4" : undefined} />;
    case "ellipse":
      return <ellipse cx={x.c[0]} cy={x.c[1]} rx={x.rx} ry={x.ry} fill={x.fill ? tone(x.tone, FILL) : "none"} stroke="#fff" strokeOpacity={0.6} strokeWidth="2" />;
    case "sector": {
      const at = (deg: number): Pt => [x.c[0] + Math.cos((deg * Math.PI) / 180) * x.r, x.c[1] - Math.sin((deg * Math.PI) / 180) * x.r];
      const [p, q] = [at(x.from), at(x.to)];
      const big = (((x.to - x.from) % 360) + 360) % 360 > 180 ? 1 : 0;
      const full = x.to - x.from >= 360;
      return full ? (
        <circle cx={x.c[0]} cy={x.c[1]} r={x.r} fill={tone(x.tone, GEO.mint)} fillOpacity="0.4" stroke={tone(x.tone, GEO.mint)} strokeWidth="2.2" />
      ) : (
        <path d={`M${x.c[0]} ${x.c[1]} L${p[0]} ${p[1]} A${x.r} ${x.r} 0 ${big} 0 ${q[0]} ${q[1]} Z`} fill={tone(x.tone, GEO.mint)} fillOpacity={x.tone === "soft" ? 0.18 : 0.4} stroke={tone(x.tone, GEO.mint)} strokeWidth="2.2" strokeLinejoin="round" />
      );
    }
    case "arc": {
      const r = x.r ?? 14;
      const ang = (p: Pt) => Math.atan2(p[1] - x.c[1], p[0] - x.c[0]);
      const a1 = ang(x.a);
      let d = ang(x.b) - a1;
      while (d <= -Math.PI) d += 2 * Math.PI;
      while (d > Math.PI) d -= 2 * Math.PI;
      const p: Pt = [x.c[0] + Math.cos(a1) * r, x.c[1] + Math.sin(a1) * r];
      const q: Pt = [x.c[0] + Math.cos(a1 + d) * r, x.c[1] + Math.sin(a1 + d) * r];
      return <path d={`M${p[0]} ${p[1]} A${r} ${r} 0 0 ${d > 0 ? 1 : 0} ${q[0]} ${q[1]}`} fill="none" stroke={tone(x.tone, GEO.mint)} strokeWidth="2" />;
    }
    case "right":
      return <RightMark c={x.c} a={x.a} b={x.b} s={x.s} color={GEO.mint} />;
    case "tick":
      return <Ticks a={x.a} b={x.b} n={x.n} color={GEO.mint} />;
    case "label":
      return (
        <text
          x={x.at[0]}
          y={x.at[1]}
          textAnchor="middle"
          dominantBaseline="middle"
          fontSize={x.size ?? 11}
          fontWeight="800"
          fill={tone(x.tone, "#fff")}
          stroke={GEO.navy}
          strokeWidth="3"
          strokeLinejoin="round"
          paintOrder="stroke"
        >
          {typeof x.s === "string" ? x.s : say(x.s)}
        </text>
      );
    case "dot":
      return <circle cx={x.at[0]} cy={x.at[1]} r="3.4" fill={tone(x.tone, "#fff")} />;
    case "grid":
      return <GridArt x={x} />;
    case "cubes":
      return <CubesArt x={x} />;
    case "stone":
      return (
        <svg x={x.at[0]} y={x.at[1]} width={x.size} height={x.size} viewBox="0 0 100 100" overflow="visible">
          <StoneArt stone={x.stone} />
        </svg>
      );
  }
}

/** Unit cells: the lit ones filled with their outline in gold, dots at the lattice points, or numbers (heights). */
function GridArt({ x }: { x: Extract<Prim, { p: "grid" }> }) {
  const { cols, rows, cell } = x;
  const [x0, y0] = x.at;
  const lit = new Set(x.fill ?? []);
  const edges: ReactNode[] = [];
  if (x.fill)
    for (const i of lit) {
      const c = i % cols;
      const r = Math.floor(i / cols);
      const [l, t] = [x0 + c * cell, y0 + r * cell];
      const side = (on: boolean, key: string, a: Pt, b: Pt) =>
        on && edges.push(<line key={`${i}${key}`} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={GEO.gold} strokeWidth="2.6" strokeLinecap="round" />);
      side(r === 0 || !lit.has(i - cols), "t", [l, t], [l + cell, t]);
      side(r === rows - 1 || !lit.has(i + cols), "b", [l, t + cell], [l + cell, t + cell]);
      side(c === 0 || !lit.has(i - 1), "l", [l, t], [l, t + cell]);
      side(c === cols - 1 || !lit.has(i + 1), "r", [l + cell, t], [l + cell, t + cell]);
    }
  return (
    <g>
      {!x.dots &&
        Array.from({ length: cols * rows }, (_, i) => (
          <rect
            key={i}
            x={x0 + (i % cols) * cell}
            y={y0 + Math.floor(i / cols) * cell}
            width={cell}
            height={cell}
            fill={lit.has(i) ? FILL : "#ffffff"}
            fillOpacity={lit.has(i) ? 1 : 0.04}
            stroke={lit.has(i) ? GEO.mint : "#fff"}
            strokeOpacity={lit.has(i) ? 0.75 : 0.28}
            strokeWidth="1"
          />
        ))}
      {x.dots && x.fill &&
        [...lit].map((i) => <rect key={i} x={x0 + (i % cols) * cell} y={y0 + Math.floor(i / cols) * cell} width={cell} height={cell} fill={FILL} stroke={GEO.mint} strokeOpacity={0.75} strokeWidth="1" />)}
      {edges}
      {x.dots &&
        Array.from({ length: (cols + 1) * (rows + 1) }, (_, i) => (
          <circle key={`d${i}`} cx={x0 + (i % (cols + 1)) * cell} cy={y0 + Math.floor(i / (cols + 1)) * cell} r="1.6" fill="#fff" fillOpacity={0.7} />
        ))}
      {x.numbers?.map(
        (n, i) =>
          n !== null && (
            <text key={`n${i}`} x={x0 + (i % cols) * cell + cell / 2} y={y0 + Math.floor(i / cols) * cell + cell / 2} textAnchor="middle" dominantBaseline="central" fontSize={cell * 0.55} fontWeight="900" fill={GEO.gold}>
              {n}
            </text>
          ),
      )}
    </g>
  );
}

/** Unit cubes stacked on a floor of rows (row 0 at the back), seen from the front and a little from above, right. */
function CubesArt({ x }: { x: Extract<Prim, { p: "cubes" }> }) {
  const s = x.size;
  const rows = x.heights.length;
  const cols = Math.max(...x.heights.map((r) => r.length));
  const width = cols * s + (rows - 1) * s * 0.5 + s * 0.5;
  const x0 = x.at[0] - width / 2;
  const out: ReactNode[] = [];
  for (let row = 0; row < rows; row++) {
    const d = rows - 1 - row;
    x.heights[row].forEach((h, c) => {
      for (let level = 0; level < h; level++) {
        const sx = x0 + c * s + d * s * 0.5;
        const sy = x.at[1] - (level + 1) * s - d * s * 0.5;
        const front: Pt[] = [[sx, sy], [sx + s, sy], [sx + s, sy + s], [sx, sy + s]];
        const top: Pt[] = [[sx, sy], [sx + s * 0.5, sy - s * 0.5], [sx + s * 1.5, sy - s * 0.5], [sx + s, sy]];
        const side: Pt[] = [[sx + s, sy], [sx + s * 1.5, sy - s * 0.5], [sx + s * 1.5, sy + s * 0.5], [sx + s, sy + s]];
        out.push(
          <g key={`${row}.${c}.${level}`} stroke={GEO.navy} strokeWidth="1.2" strokeLinejoin="round">
            <polygon points={pts(front)} fill="#5aa9d6" />
            <polygon points={pts(top)} fill="#a6dcf2" />
            <polygon points={pts(side)} fill="#3a7fa8" />
          </g>,
        );
      }
    });
  }
  return <g>{out}</g>;
}
