"use client";

import { t } from "@/lib/i18n";
import type { QuestionVisual } from "@/lib/learn/questions";
import {
  Angle,
  Apple,
  AreaGrid,
  ART,
  Balance,
  Bars,
  Clock,
  Groups,
  Perimeter,
  PlaceValue,
  PowerChain,
  RightTriangle,
  VolumeStack,
} from "./LessonArt";

/**
 * A practice question's picture (Kotlin's PracticeQuestionIllustration): the question's own numbers drawn, never its
 * answer. Small enough to leave the four choices on screen.
 */
const Dot = ({ color = ART.sea, size = 16 }: { color?: string; size?: number }) => (
  <span className="inline-block shrink-0 rounded-full" style={{ width: size, height: size, background: color }} />
);

function Counters({ n, color, label, grade }: { n: number; color?: string; label?: string; grade: number }) {
  return (
    <div className="flex w-full items-center gap-2.5">
      {label && <span className="w-14 shrink-0 text-xs font-bold text-ink-soft">{label}</span>}
      <span className="flex min-w-0 flex-1 flex-wrap gap-1 rounded-[13px] border border-[#2c5585] bg-[#0d2b4f] p-2">
        {Array.from({ length: n }, (_, i) => (grade <= 2 && !color ? <Apple key={i} size={22} /> : <Dot key={i} color={color} />))}
      </span>
      <span className="w-6 text-right font-black tabular-nums">{n}</span>
    </div>
  );
}

/** A bar of `d` equal parts, `n` of them painted. */
function FractionStrip({ n, d, label }: { n: number; d: number; label?: string }) {
  return (
    <div className="flex w-full items-center gap-2.5">
      {label && <span className="w-12 shrink-0 text-sm font-black tabular-nums">{label}</span>}
      <span className="flex h-10 flex-1 gap-0.75 rounded-[10px] p-1.25" style={{ background: ART.base }}>
        {Array.from({ length: d }, (_, i) => (
          <span key={i} className="flex-1 rounded-[5px] border" style={{ background: i < n ? ART.sea : "#24497a", borderColor: i < n ? ART.amber : ART.outline }} />
        ))}
      </span>
    </div>
  );
}

/** A number line from `from` to `to`, ticks every `step`, with marks. */
function NumberLine({ from, to, step, marks }: { from: number; to: number; step: number; marks: { at: number; color: string; label?: string }[] }) {
  const x = (n: number) => 12 + ((n - from) / (to - from)) * 176;
  const ticks: number[] = [];
  for (let n = from; n <= to; n += step) ticks.push(n);
  return (
    <svg viewBox="0 0 200 64" className="h-20 w-full" aria-hidden>
      <line x1={8} y1={34} x2={192} y2={34} stroke={ART.ink} strokeWidth={1.5} />
      {ticks.map((n) => (
        <g key={n}>
          <line x1={x(n)} y1={29} x2={x(n)} y2={39} stroke={n === 0 ? ART.amber : ART.ink} strokeWidth={n === 0 ? 2 : 1} />
          {((ticks.length <= 11 && Math.abs(to) < 100) || n === from || n === to || n === 0) && (
            <text x={x(n)} y={54} textAnchor="middle" fontSize={8} fill={n === 0 ? ART.amber : ART.ink}>
              {n}
            </text>
          )}
        </g>
      ))}
      {marks.map((m, i) => (
        <g key={i}>
          <circle cx={x(m.at)} cy={34} r={5} fill={m.color} />
          {m.label && (
            <text x={x(m.at)} y={18} textAnchor="middle" fontSize={9} fontWeight={700} fill={m.color}>
              {m.label}
            </text>
          )}
        </g>
      ))}
    </svg>
  );
}

function Polygon({ sides, wide }: { sides: number; wide?: boolean }) {
  if (sides === 4)
    return (
      <svg width={wide ? 150 : 110} height={100} viewBox={wide ? "0 0 150 100" : "0 0 110 100"} aria-hidden>
        <rect x={8} y={12} width={wide ? 134 : 94} height={wide ? 70 : 80} fill="#397db1" stroke={ART.amber} strokeWidth={3} />
      </svg>
    );
  const points = Array.from({ length: sides }, (_, i) => {
    const a = (i / sides) * Math.PI * 2 - Math.PI / 2;
    return `${50 + Math.cos(a) * 42},${54 + Math.sin(a) * 42}`;
  }).join(" ");
  return (
    <svg width={110} height={104} viewBox="0 0 100 100" aria-hidden>
      <polygon points={points} fill="#65cfcb" stroke={ART.amber} strokeWidth={3} strokeLinejoin="round" />
    </svg>
  );
}

function Picture({ visual, grade }: { visual: QuestionVisual; grade: number }) {
  switch (visual.kind) {
    case "add":
      return <Groups groups={[visual.a, visual.b]} count={2} equal={false} grade={grade} />;
    case "takeAway":
      return (
        <div className="grid grid-cols-5 gap-1.5">
          {Array.from({ length: visual.total }, (_, i) => (
            <span key={i} className="relative">
              <Apple size={30} />
              {i < visual.removed && (
                <svg className="absolute inset-0" viewBox="0 0 10 10" aria-hidden>
                  <line x1={1} y1={9} x2={9} y2={1} stroke="#ffb495" strokeWidth={1.2} strokeLinecap="round" />
                </svg>
              )}
            </span>
          ))}
        </div>
      );
    case "compare":
      return (
        <div className="flex w-full flex-col gap-2">
          <Counters n={visual.a} label={visual.labels ? t(visual.labels[0]) : "A"} grade={grade} color={visual.labels ? ART.gold : undefined} />
          <Counters n={visual.b} label={visual.labels ? t(visual.labels[1]) : "B"} grade={grade} color={visual.labels ? ART.cyan : undefined} />
        </div>
      );
    case "bars":
    case "data":
      return <Bars values={visual.values} />;
    case "tens":
      return <PlaceValue tens={visual.tens} ones={visual.ones} showOnes grade={grade} />;
    case "hundreds":
      return (
        <div className="flex flex-wrap items-end justify-center gap-3">
          <div className="flex gap-1">
            {Array.from({ length: visual.hundreds }, (_, i) => (
              <span key={i} className="grid size-12 grid-cols-5 gap-px rounded-md border bg-[#226f8d] p-0.5" style={{ borderColor: ART.amber }} aria-label={t("learn.art.hundreds")}>
                {Array.from({ length: 25 }, (_, k) => (
                  <span key={k} className="rounded-[1px] bg-[#84e2df]/60" />
                ))}
              </span>
            ))}
          </div>
          <div className="flex gap-0.5">
            {Array.from({ length: visual.tens }, (_, i) => (
              <span key={i} className="h-12 w-2.5 rounded-sm border bg-[#226f8d]" style={{ borderColor: ART.sea }} />
            ))}
          </div>
          <div className="flex max-w-16 flex-wrap gap-0.5">
            {Array.from({ length: visual.ones }, (_, i) => (
              <Dot key={i} size={10} />
            ))}
          </div>
        </div>
      );
    case "parts":
      return (
        <div className="flex w-full flex-col items-center gap-2.5">
          <div className="flex max-w-full flex-wrap justify-center gap-1">
            {Array.from({ length: visual.total }, (_, i) => (grade <= 2 ? <Apple key={i} size={20} /> : <Dot key={i} />))}
          </div>
          <div className="flex w-full gap-1.5">
            {Array.from({ length: visual.parts }, (_, i) => (
              <span key={i} className="flex h-12 flex-1 items-center justify-center rounded-xl border-2 border-dashed text-xs font-bold text-ink-soft" style={{ borderColor: ART.outline }}>
                {t("learn.art.box", { n: i + 1 })}
              </span>
            ))}
          </div>
        </div>
      );
    case "fractionOf":
      return (
        <div className="flex w-full flex-col items-center gap-2">
          <FractionStrip n={visual.n} d={visual.d} label={`${visual.n}/${visual.d}`} />
          <p className="text-sm font-bold" style={{ color: ART.amber }}>
            {t("learn.art.have", { n: visual.whole })}
          </p>
        </div>
      );
    case "fractionCompare":
      return (
        <div className="flex w-full flex-col gap-2">
          <FractionStrip n={visual.a} d={visual.d} label={`${visual.a}/${visual.d}`} />
          <FractionStrip n={visual.b} d={visual.d} label={`${visual.b}/${visual.d}`} />
        </div>
      );
    case "unitFractions":
      return (
        <div className="flex w-full flex-col gap-2">
          <FractionStrip n={1} d={visual.small} label={`1/${visual.small}`} />
          <FractionStrip n={1} d={visual.large} label={`1/${visual.large}`} />
        </div>
      );
    case "clock":
      return <Clock hour={visual.hour} size={130} />;
    case "shape":
      return <Polygon sides={visual.sides} wide={visual.wide} />;
    case "polygon":
      return <Polygon sides={visual.sides} />;
    case "tenFrame":
      return (
        <div className="grid grid-cols-5 gap-1 rounded-xl p-1.5" style={{ background: ART.base }}>
          {Array.from({ length: 10 }, (_, i) => (
            <span key={i} className="flex size-9 items-center justify-center rounded-md border" style={{ borderColor: ART.outline }}>
              {i < visual.filled && <Dot color={ART.gold} size={22} />}
            </span>
          ))}
        </div>
      );
    case "twoStep":
      return (
        <div className="flex w-full flex-col gap-2">
          <Groups groups={Array.from({ length: visual.groups }, () => visual.each)} count={visual.groups} equal grade={grade} />
          {visual.added > 0 && (
            <div className="flex items-center gap-2.5">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-[10px] bg-[#1e4a7a] font-bold" style={{ color: ART.gold }}>
                +
              </span>
              <span className="flex flex-1 flex-wrap gap-1 rounded-[13px] border border-dashed border-gold/60 p-2">
                {Array.from({ length: visual.added }, (_, i) => (
                  <Dot key={i} color={ART.amber} size={14} />
                ))}
              </span>
              <span className="w-6 text-right font-black tabular-nums">{visual.added}</span>
            </div>
          )}
        </div>
      );
    case "perimeter":
      return <Perimeter a={visual.a} b={visual.b} lit />;
    case "area":
      return <AreaGrid columns={visual.columns} rows={visual.rows} shownRows={visual.rows} grade={grade} />;
    case "chance":
      return (
        <div className="flex w-full flex-col gap-2">
          <Counters n={visual.wanted} label={t(visual.labels[0])} color="#ef5350" grade={grade} />
          <Counters n={visual.other} label={t(visual.labels[1])} color="#6c9be5" grade={grade} />
        </div>
      );
    case "signed": {
      const to = Math.max(4, visual.start + visual.rise + 2);
      return <NumberLine from={visual.start - 1} to={to} step={1} marks={[{ at: visual.start, color: ART.sea, label: t("learn.art.start", { n: visual.start }) }]} />;
    }
    case "balance":
      return <Balance left={visual.left} right={visual.right} />;
    case "power":
      return <PowerChain values={Array.from({ length: visual.exponent }, () => visual.base)} />;
    case "rightTriangle":
      return <RightTriangle a={visual.a} b={visual.b} />;
    case "volume":
      return <VolumeStack columns={visual.a} rows={visual.b} layers={visual.h} shownLayers={visual.h} />;
    case "mirror":
      return (
        <svg viewBox="0 0 200 70" className="h-20 w-full" aria-hidden>
          <line x1={100} y1={4} x2={100} y2={66} stroke={ART.amber} strokeWidth={2.5} />
          <line x1={100 - Math.min(13, visual.distance) * 6.5} y1={36} x2={100} y2={36} stroke={ART.ink} strokeWidth={1} strokeDasharray="3 3" />
          <circle cx={100 - Math.min(13, visual.distance) * 6.5} cy={36} r={6} fill={ART.sea} />
          <text x={100 - Math.min(13, visual.distance) * 3.25} y={28} textAnchor="middle" fontSize={10} fontWeight={700} fill={ART.ink}>
            {visual.distance}
          </text>
          <text x={150} y={41} textAnchor="middle" fontSize={16} fontWeight={800} fill={ART.amber}>
            ?
          </text>
        </svg>
      );
    case "coordinate": {
      const s = 6.5;
      return (
        <svg viewBox="-100 -70 200 140" className="h-36 w-full" aria-hidden>
          <line x1={-96} y1={0} x2={96} y2={0} stroke={ART.ink} strokeWidth={1} />
          <line x1={0} y1={-68} x2={0} y2={68} stroke={ART.amber} strokeWidth={2} />
          <circle cx={visual.x * s} cy={-visual.y * s} r={5} fill={ART.sea} />
          <text x={visual.x * s} y={-visual.y * s - 9} textAnchor="middle" fontSize={10} fontWeight={700} fill={ART.ink}>
            A({visual.x}, {visual.y})
          </text>
          <text x={-visual.x * s} y={-visual.y * s + 4} textAnchor="middle" fontSize={14} fontWeight={800} fill={ART.amber}>
            ?
          </text>
        </svg>
      );
    }
    case "ratio":
      return (
        <div className="grid w-full grid-cols-2 gap-1.5 text-center font-black tabular-nums">
          <span className="rounded-xl bg-tone py-2.5">{visual.a}</span>
          <span className="rounded-xl bg-tone py-2.5">{visual.b}</span>
          <span className="rounded-xl bg-tone py-2.5">{visual.c}</span>
          <span className="rounded-xl border-2 border-dashed py-2 text-gold" style={{ borderColor: ART.amber }}>
            ?
          </span>
        </div>
      );
    case "angle":
      return <Angle degrees={visual.degrees} />;
    case "chain":
      return (
        <div className="flex flex-wrap items-center justify-center gap-1.5">
          {[...visual.values, null].map((n, i) => (
            <span
              key={i}
              className={`flex size-11 items-center justify-center rounded-full border font-black tabular-nums ${n === null ? "border-dashed text-gold" : "bg-[#173a66]"}`}
              style={{ borderColor: n === null ? ART.gold : "#3b6ea5" }}
            >
              {n ?? "?"}
            </span>
          ))}
        </div>
      );
    case "inverse":
      return (
        <div className="flex w-full flex-col gap-1 text-center font-black tabular-nums">
          <span className="rounded-xl bg-tone py-2">{visual.sum}</span>
          <div className="flex gap-1">
            <span className="rounded-xl bg-tone py-2" style={{ flex: visual.a }}>
              {visual.a}
            </span>
            <span className="rounded-xl border-2 border-dashed py-1.5 text-gold" style={{ flex: Math.max(visual.sum - visual.a, visual.sum / 5), borderColor: ART.amber }}>
              ?
            </span>
          </div>
        </div>
      );
    case "round": {
      const low = Math.floor(visual.value / 10) * 10;
      return <NumberLine from={low} to={low + 10} step={1} marks={[{ at: visual.value, color: ART.amber, label: String(visual.value) }]} />;
    }
  }
}

export function QuestionArt({ visual, grade }: { visual: QuestionVisual; grade: number }) {
  return (
    <div className="flex w-full flex-col items-center gap-2 rounded-[18px] border border-[#2c5a8c]/70 bg-[#0d2b4f] px-3 py-3">
      <Picture visual={visual} grade={grade} />
    </div>
  );
}
