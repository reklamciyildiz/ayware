"use client";

import { useId } from "react";
import { t } from "@/lib/i18n";
import type { Mode } from "@/lib/fractions/engine";
import { CRYSTAL } from "@/lib/fractions/store";

/**
 * The crystal pieces of Kesir Kristalleri, after the Kotlin app's CrystalDisc and PortionBar: a round crystal cut into
 * equal parts that light up, a bar of equal cells, a fraction written one number over the other.
 */

const point = (angle: number, r: number) => [100 + r * Math.sin(angle), 100 - r * Math.cos(angle)] as const;

function sector(i: number, parts: number, r: number) {
  const a0 = (i / parts) * 2 * Math.PI;
  const a1 = ((i + 1) / parts) * 2 * Math.PI;
  const [x0, y0] = point(a0, r);
  const [x1, y1] = point(a1, r);
  return `M100 100L${x0.toFixed(2)} ${y0.toFixed(2)}A${r} ${r} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}Z`;
}

/** The crystal: `parts` equal sectors, the lit ones glowing. With `onToggle` each part is a button. */
export function CrystalDisc({
  parts,
  lit,
  onToggle,
  disabled,
  className,
}: {
  parts: number;
  lit: (i: number) => boolean;
  onToggle?: (i: number) => void;
  disabled?: boolean;
  className?: string;
}) {
  const id = useId();
  return (
    <svg viewBox="0 0 200 200" className={className} role={onToggle ? "group" : "img"}>
      <defs>
        <radialGradient id={`${id}on`} cx="50%" cy="50%" r="55%">
          <stop offset="0" stopColor="#cbfdff" />
          <stop offset="0.55" stopColor="#38d7e4" />
          <stop offset="1" stopColor="#1e75e7" />
        </radialGradient>
        <radialGradient id={`${id}off`} cx="50%" cy="50%" r="55%">
          <stop offset="0" stopColor="#53428d" />
          <stop offset="0.6" stopColor="#202e75" />
          <stop offset="1" stopColor="#182457" />
        </radialGradient>
      </defs>
      <circle cx="100" cy="100" r="97" fill="none" stroke={CRYSTAL.gold} strokeOpacity={0.62} strokeWidth="4" />
      {Array.from({ length: parts }, (_, i) => {
        const on = lit(i);
        const shape = (
          <path
            d={sector(i, parts, 92)}
            fill={`url(#${id}${on ? "on" : "off"})`}
            stroke={CRYSTAL.navy}
            strokeWidth="2.5"
            strokeLinejoin="round"
            className="transition-[fill]"
          />
        );
        if (!onToggle) return <g key={i}>{shape}</g>;
        return (
          <g
            key={i}
            role="button"
            tabIndex={disabled ? -1 : 0}
            aria-pressed={on}
            aria-label={t("fractions.part", { n: i + 1 })}
            aria-disabled={disabled}
            className={disabled ? undefined : "cursor-pointer outline-none focus-visible:opacity-80"}
            onPointerDown={(e) => {
              if (disabled || e.button !== 0) return;
              e.preventDefault();
              onToggle(i);
            }}
            onKeyDown={(e) => {
              if (disabled || (e.key !== "Enter" && e.key !== " ")) return;
              e.preventDefault();
              onToggle(i);
            }}
          >
            {shape}
          </g>
        );
      })}
      <circle cx="100" cy="100" r="7" fill={CRYSTAL.pearl} fillOpacity={0.85} />
    </svg>
  );
}

/** A bar of `parts` equal cells, the first `filled` lit in `tint`. */
export function PortionBar({
  parts,
  filled,
  tint = CRYSTAL.teal,
  small = false,
  className,
}: {
  parts: number;
  filled: number;
  tint?: string;
  small?: boolean;
  className?: string;
}) {
  return (
    <span
      className={`flex overflow-hidden border-2 ${small ? "h-4 gap-px rounded-md p-px" : "h-11.25 gap-0.75 rounded-[13px] p-0.75"} ${className ?? ""}`}
      style={{ borderColor: `${CRYSTAL.gold}99`, background: CRYSTAL.navy }}
      role="img"
      aria-label={`${filled}/${parts}`}
    >
      {Array.from({ length: parts }, (_, i) => (
        <span
          key={i}
          className={`flex-1 transition-colors ${small ? "rounded-[3px]" : "rounded-[7px]"}`}
          style={{ background: i < filled ? tint : CRYSTAL.empty }}
        />
      ))}
    </span>
  );
}

/** One fraction in a written amount, with what stands around it: "(2/3)²", "√(9/16)", "|−3/4|", "−5/12". */
const PIECE = /^([^\d]*?)(\d+)\/(\d+)(.*)$/;

function Piece({ text }: { text: string }) {
  const m = PIECE.exec(text);
  if (!m) return <span>{text}</span>;
  const [, before, n, d, after] = m;
  return (
    <span className="inline-flex items-center">
      {before && <span>{before}</span>}
      <span className="inline-flex flex-col items-center leading-none tabular-nums">
        <span>{n}</span>
        <span className="my-[0.12em] h-[0.1em] min-h-0.5 w-[1.3em] rounded-full bg-current" />
        <span>{d}</span>
      </span>
      {after && <span>{after}</span>}
    </span>
  );
}

/**
 * An amount as it is written on paper: every "3/4" in it stacked, the numerator over a bar over the denominator; a
 * mixed number's whole beside it (1 3/4), an expression's signs between (1/2 + 1/3). Anything else stays as it is.
 */
export function Stacked({ value, className }: { value: string; className?: string }) {
  if (!value.includes("/")) return <span className={className}>{value}</span>;
  return (
    <span className={`inline-flex items-center gap-[0.22em] ${className ?? ""}`} aria-label={value}>
      {value.split(" ").map((part, i) => (
        <Piece key={i} text={part} />
      ))}
    </span>
  );
}

/**
 * Two amounts on a number line (after a comparison from 5th grade: the numbers first, the picture as the answer): the
 * whole numbers around them marked, each amount a dot in its side's colour.
 */
export function NumberLine({ a, b, className }: { a: number; b: number; className?: string }) {
  const lo = Math.floor(Math.min(a, b, 0));
  const hi = Math.max(lo + 1, Math.ceil(Math.max(a, b, 1)));
  const x = (v: number) => 18 + ((v - lo) / (hi - lo)) * 284;
  const ticks = Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);
  return (
    <svg viewBox="0 0 320 56" className={className} role="img" aria-label={`${a} · ${b}`}>
      <line x1="10" y1="30" x2="310" y2="30" stroke={CRYSTAL.pearl} strokeOpacity={0.55} strokeWidth="2" />
      {ticks.map((v) => (
        <g key={v}>
          <line x1={x(v)} y1="23" x2={x(v)} y2="37" stroke={CRYSTAL.pearl} strokeOpacity={0.8} strokeWidth="2" />
          <text x={x(v)} y="53" textAnchor="middle" fontSize="12" fontWeight="800" fill={CRYSTAL.pearl}>
            {v < 0 ? `−${-v}` : v}
          </text>
        </g>
      ))}
      <circle cx={x(a)} cy="30" r="8" fill={CRYSTAL.teal} stroke={CRYSTAL.navy} strokeWidth="2" />
      <circle cx={x(b)} cy={a === b ? 14 : 30} r="8" fill={CRYSTAL.violet} stroke={CRYSTAL.navy} strokeWidth="2" />
    </svg>
  );
}

/** A small picture of what a kind of task asks, for the lobby. */
export function ModeArt({ mode, className }: { mode: Mode; className?: string }) {
  if (mode === "fill") {
    return (
      <span className={`flex justify-center ${className ?? ""}`} aria-hidden>
        <CrystalDisc parts={4} lit={(i) => i < 3} className="size-12" />
      </span>
    );
  }
  if (mode === "bridge") {
    return (
      <span className={`flex flex-col gap-1 ${className ?? ""}`} aria-hidden>
        <PortionBar parts={5} filled={3} tint={CRYSTAL.gold} small />
        <span className="text-center text-xs font-black text-gold">+ 1/5</span>
      </span>
    );
  }
  if (mode === "compare") {
    return (
      <span className={`flex flex-col gap-1 ${className ?? ""}`} aria-hidden>
        <PortionBar parts={4} filled={3} small />
        <PortionBar parts={3} filled={1} tint={CRYSTAL.violet} small />
      </span>
    );
  }
  return (
    <span className={`flex items-center justify-center gap-1 text-lg font-black ${className ?? ""}`} aria-hidden>
      <Stacked value="1/2" />
      <span className="text-gold">=</span>
      <Stacked value="2/4" />
    </span>
  );
}
