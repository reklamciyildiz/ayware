"use client";

import { useId } from "react";
import type { Area } from "@/lib/learn/catalog";

/**
 * The topic covers, drawn: the Kotlin app's atlas (learn_topic_atlas.webp, six 240×148 frames) redrawn as SVG with the
 * same scenes and colours, so they stay sharp at any size and nothing is cut off at the bottom (the atlas was a small
 * bitmap with an empty capsule under each frame; cropped, it was blurry and cut the shapes; user, 7 December 2026).
 */
const SCENE: Record<Area, { from: string; to: string; glow: string }> = {
  numbers: { from: "#1b56b8", to: "#2c84d8", glow: "#7fd0ff" },
  operations: { from: "#2643a6", to: "#3a5ccc", glow: "#c7c9e0" },
  geometry: { from: "#4645bd", to: "#6b59d8", glow: "#b49cff" },
  data: { from: "#0f6f86", to: "#22a184", glow: "#a8f0d6" },
  algebra: { from: "#6d3a9e", to: "#b2509b", glow: "#f3a6d8" },
  review: { from: "#2459a8", to: "#3b7bc8", glow: "#9fd6ff" },
};

const INK = "#16264d";
const SHADOW = "#0d1a3f";

function Sparkles({ points }: { points: [number, number, number][] }) {
  return (
    <g fill="#fff">
      {points.map(([x, y, r], i) => (
        <path key={i} d={`M${x} ${y - r * 2}Q${x} ${y} ${x + r * 2} ${y}Q${x} ${y} ${x} ${y + r * 2}Q${x} ${y} ${x - r * 2} ${y}Q${x} ${y} ${x} ${y - r * 2}Z`} opacity={0.85} />
      ))}
    </g>
  );
}

/** A rounded tile with a dark shadow under it and a mark on it. */
function Tile({ x, y, size, fill, children }: { x: number; y: number; size: number; fill: string; children: React.ReactNode }) {
  return (
    <g>
      <rect x={x + 3} y={y + 7} width={size} height={size} rx={size * 0.22} fill={SHADOW} opacity={0.55} />
      <rect x={x} y={y} width={size} height={size} rx={size * 0.22} fill={fill} stroke="#fff" strokeOpacity={0.85} strokeWidth={1.6} />
      <g transform={`translate(${x + size / 2} ${y + size / 2})`}>{children}</g>
    </g>
  );
}

const Num = ({ n }: { n: string }) => (
  <text y={5.5} textAnchor="middle" fontSize={15} fontWeight={800} fill={INK} fontFamily="system-ui, sans-serif">
    {n}
  </text>
);

function Numbers() {
  const tiles: [number, number, string, string][] = [
    [58, 14, "#79e0ee", "1"],
    [86, 24, "#f8c86a", "2"],
    [114, 30, "#f59ab5", "3"],
    [142, 38, "#b8a6ff", "4"],
  ];
  return (
    <>
      {tiles.map(([x, y, fill, n]) => (
        <Tile key={n} x={x} y={y} size={24} fill={fill}>
          <Num n={n} />
        </Tile>
      ))}
      <line x1={36} y1={86} x2={204} y2={86} stroke="#e8f6ff" strokeWidth={2.4} strokeLinecap="round" />
      {[1, 2, 3, 4, 5, 6].map((n, i) => {
        const x = 46 + i * 30;
        return (
          <g key={n}>
            <line x1={x} y1={80} x2={x} y2={92} stroke="#e8f6ff" strokeWidth={2} strokeLinecap="round" />
            <text x={x} y={104} textAnchor="middle" fontSize={9} fontWeight={700} fill="#e8f6ff" fontFamily="system-ui, sans-serif">
              {n}
            </text>
          </g>
        );
      })}
      {[46, 106, 166].map((x) => (
        <circle key={x} cx={x} cy={70} r={7} fill="#f8c86a" stroke="#fff" strokeOpacity={0.7} strokeWidth={1.2} />
      ))}
    </>
  );
}

function Operations() {
  const s = 3.2;
  return (
    <>
      <Tile x={52} y={28} size={34} fill="#7fe08a">
        <path d="M-9 0H9M0 -9V9" stroke={INK} strokeWidth={s} strokeLinecap="round" />
      </Tile>
      <Tile x={106} y={14} size={34} fill="#f8c86a">
        <path d="M-9 0H9" stroke={INK} strokeWidth={s} strokeLinecap="round" />
      </Tile>
      <Tile x={80} y={58} size={34} fill="#f39a8c">
        <path d="M-7 -7L7 7M7 -7L-7 7" stroke={INK} strokeWidth={s} strokeLinecap="round" />
      </Tile>
      <Tile x={140} y={50} size={34} fill="#8fd3f5">
        <path d="M-9 0H9" stroke={INK} strokeWidth={s} strokeLinecap="round" />
        <circle cy={-6.5} r={2.3} fill={INK} />
        <circle cy={6.5} r={2.3} fill={INK} />
      </Tile>
    </>
  );
}

function Geometry() {
  return (
    <>
      <path d="M76 18L44 82H108Z" fill="#f7c35e" stroke="#fff" strokeOpacity={0.9} strokeWidth={2} strokeLinejoin="round" />
      {[
        [76, 18],
        [44, 82],
        [108, 82],
      ].map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r={3.2} fill="#fff" />
      ))}
      <circle cx={158} cy={42} r={25} fill="#9b7ff0" stroke="#fff" strokeOpacity={0.9} strokeWidth={2} />
      <path d="M170 56A17 17 0 1 1 158 25" fill="none" stroke="#fff" strokeWidth={2.4} strokeLinecap="round" />
      {/* An isometric cube. */}
      <g stroke="#fff" strokeOpacity={0.9} strokeWidth={1.6} strokeLinejoin="round">
        <path d="M150 72L172 63L194 72L172 81Z" fill="#9ff2ee" />
        <path d="M150 72V92L172 101V81Z" fill="#5ccfd0" />
        <path d="M194 72V92L172 101V81Z" fill="#46b6c4" />
      </g>
    </>
  );
}

function Data() {
  const bars: [number, string][] = [
    [18, "#79e0ee"],
    [34, "#f8c86a"],
    [26, "#8ee1a0"],
    [44, "#b8a6ff"],
  ];
  return (
    <>
      <rect x={40} y={16} width={80} height={72} rx={12} fill="#13305a" stroke="#8ce7df" strokeWidth={2} />
      {bars.map(([h, fill], i) => (
        <rect key={i} x={52 + i * 16} y={78 - h} width={10} height={h} rx={3} fill={fill} />
      ))}
      <g transform="translate(166 54)" stroke="#fff" strokeOpacity={0.9} strokeWidth={1.4} strokeLinejoin="round">
        <circle r={28} fill="#b8a6ff" />
        <path d="M0 0V-28A28 28 0 0 1 27.6 4.9Z" fill="#7fe6e2" />
        <path d="M0 0L27.6 4.9A28 28 0 0 1 14 24.2Z" fill="#f8de7e" />
      </g>
    </>
  );
}

function Algebra() {
  return (
    <>
      <text x={120} y={22} textAnchor="middle" fontSize={18} fontWeight={800} fill="#f8c86a" fontFamily="system-ui, sans-serif">
        =
      </text>
      <line x1={120} y1={30} x2={120} y2={84} stroke="#f8c86a" strokeWidth={4} strokeLinecap="round" />
      <path d="M108 92L120 78L132 92Z" fill="#f8c86a" />
      <line x1={50} y1={34} x2={190} y2={34} stroke="#f8c86a" strokeWidth={4} strokeLinecap="round" />
      <path d="M56 34V52M86 34V52M154 34V52M184 34V52" stroke="#f8c86a" strokeWidth={1.4} opacity={0.8} />
      <rect x={50} y={50} width={42} height={28} rx={8} fill="#79e0ee" stroke="#fff" strokeWidth={1.6} />
      <text x={71} y={70} textAnchor="middle" fontSize={17} fontWeight={800} fill={INK} fontFamily="system-ui, sans-serif">
        x
      </text>
      <rect x={148} y={50} width={42} height={28} rx={8} fill="#f8c86a" stroke="#fff" strokeWidth={1.6} />
      <text x={169} y={70} textAnchor="middle" fontSize={17} fontWeight={800} fill={INK} fontFamily="system-ui, sans-serif">
        7
      </text>
      <line x1={44} y1={94} x2={196} y2={94} stroke="#e8f6ff" strokeWidth={2} strokeLinecap="round" opacity={0.7} />
    </>
  );
}

function Star({ x, y, r }: { x: number; y: number; r: number }) {
  const points = Array.from({ length: 10 }, (_, i) => {
    const a = (Math.PI / 5) * i - Math.PI / 2;
    const d = i % 2 === 0 ? r : r * 0.45;
    return `${(x + Math.cos(a) * d).toFixed(1)},${(y + Math.sin(a) * d).toFixed(1)}`;
  }).join(" ");
  return <polygon points={points} fill="#f8c86a" stroke="#fff" strokeOpacity={0.6} strokeWidth={1} strokeLinejoin="round" />;
}

function Review() {
  return (
    <>
      <Star x={42} y={30} r={10} />
      <Star x={196} y={36} r={10} />
      <Star x={186} y={82} r={8} />
      <circle cx={120} cy={54} r={40} fill="#5aa6e8" stroke="#dff4ff" strokeWidth={3} />
      <circle cx={120} cy={54} r={30} fill="none" stroke="#dff4ff" strokeWidth={1.2} opacity={0.6} />
      <circle cx={120} cy={54} r={14} fill="none" stroke="#dff4ff" strokeWidth={1} opacity={0.5} />
      <path d="M120 18L130 54H110Z" fill="#f8c86a" stroke="#fff" strokeWidth={1} strokeLinejoin="round" />
      <path d="M110 54H130L120 90Z" fill="#8ce7df" stroke="#fff" strokeWidth={1} strokeLinejoin="round" />
      <circle cx={120} cy={54} r={3} fill="#fff" />
    </>
  );
}

const DRAW: Record<Area, () => React.ReactNode> = {
  numbers: Numbers,
  operations: Operations,
  geometry: Geometry,
  data: Data,
  algebra: Algebra,
  review: Review,
};

const SPARKLES: [number, number, number][] = [
  [20, 18, 2],
  [214, 14, 1.6],
  [30, 92, 1.4],
  [206, 96, 1.6],
  [132, 8, 1.2],
];

export function TopicArt({ area, className = "" }: { area: Area; className?: string }) {
  const id = useId();
  const scene = SCENE[area];
  const Scene = DRAW[area];
  return (
    <svg viewBox="0 0 240 108" preserveAspectRatio="xMidYMid slice" className={`block aspect-240/108 ${className}`} aria-hidden>
      <defs>
        <linearGradient id={`${id}-bg`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={scene.from} />
          <stop offset="1" stopColor={scene.to} />
        </linearGradient>
        <radialGradient id={`${id}-glow`} cx="0.82" cy="0.22" r="0.42">
          <stop offset="0" stopColor={scene.glow} stopOpacity={0.55} />
          <stop offset="1" stopColor={scene.glow} stopOpacity={0} />
        </radialGradient>
      </defs>
      <rect width={240} height={108} fill={`url(#${id}-bg)`} />
      <rect width={240} height={108} fill={`url(#${id}-glow)`} />
      <Sparkles points={SPARKLES} />
      <Scene />
    </svg>
  );
}
