"use client";

import { useState } from "react";
import { Button } from "@/components/Button";
import { t, type MessageKey } from "@/lib/i18n";
import type { Topic } from "@/lib/learn/catalog";
import {
  angleDegrees,
  angleKind,
  areaRows,
  chanceRed,
  dataBars,
  EXPLORER_STEPS,
  explorerFor,
  explorerStart,
  factorNumber,
  factorsOf,
  fractionParts,
  lineLabel,
  lineNumerator,
  lineTicks,
  linearY,
  multiplesPerGroup,
  pointX,
  ratioAmounts,
  reflectAcrossY,
  squareSide,
  volumeCubes,
  volumeLayers,
  type ExplorerKind,
} from "@/lib/learn/explorer";
import { sounds } from "@/lib/sound";

/**
 * The topic's concept explorer (Kotlin's LearningConceptExplorer / UpperGradeConceptExplorer), between what the topic
 * teaches and its lessons: a picture the child moves. Its values and steps are Kotlin's (`lib/learn/explorer.ts`); the
 * look is the app's (card, gold title, the lesson pictures' colours). Left out from Kotlin: the capital "KONU KEŞİF
 * LABORATUVARI" label, the explanation sentence under each picture and the "not a lesson, no Premium" notes. Free, as
 * in Kotlin: it never finishes a lesson or opens one. (Selim, 7 December 2026.)
 */
const CYAN = "#8ce7df";
const BLUE = "#84aeff";
const GOLD = "#ffd775";
const RED = "#f3a191";
const TILE_OFF = "#0e3652";
const LINE = "#b8ddec";

export function ConceptExplorer({ topic }: { topic: Topic }) {
  const kind = explorerFor(topic);
  const [step, setStep] = useState(() => (kind ? explorerStart(kind) : 0));
  if (!kind) return null;
  const total = EXPLORER_STEPS[kind];
  const go = (next: number) => {
    const clamped = Math.min(total - 1, Math.max(0, next));
    if (clamped === step) return;
    sounds.tap();
    setStep(clamped);
  };
  const title = kind === "signedLine" && topic.grade === 7 ? "learn.explore.signedLine.7" : `learn.explore.${kind}`;

  return (
    <section className="mt-5 flex flex-col gap-3 rounded-[20px] border border-line bg-card p-4">
      <h2 className="leading-tight font-black text-gold">{t(title as MessageKey)}</h2>
      {kind === "line" ? (
        <CountingLine value={step} onPick={go} />
      ) : kind === "shape" ? (
        <ShapeSwap rectangle={step === 1} onSwap={() => go(1 - step)} />
      ) : (
        <>
          <Diagram kind={kind} grade={topic.grade} step={step} onPick={go} />
          <p className="text-xs text-ink-soft tabular-nums">{t("learn.explore.example", { n: step + 1, all: total })}</p>
          <div className="grid grid-cols-2 gap-2.5">
            <Button kind="quiet" size="md" disabled={step === 0} onClick={() => go(step - 1)}>
              {t("learn.explore.prev")}
            </Button>
            <Button kind="quiet" size="md" disabled={step === total - 1} onClick={() => go(step + 1)}>
              {t("learn.explore.next")}
            </Button>
          </div>
        </>
      )}
    </section>
  );
}

function Formula({ children }: { children: React.ReactNode }) {
  return <p className="text-lg leading-7 font-black text-gold tabular-nums">{children}</p>;
}

function Tile({ on = true, className = "" }: { on?: boolean; className?: string }) {
  return (
    <span
      className={`block rounded-md border border-[#3b6ea5] transition-colors duration-300 ${className}`}
      style={{ background: on ? CYAN : TILE_OFF }}
    />
  );
}

/**
 * A number line with a gold mark that slides to the picked point. `labels` under the ticks are buttons too: a tap moves
 * the mark there.
 */
function SlidingLine({ labels, value, onPick, label }: { labels: string[]; value: number; onPick: (i: number) => void; label: string }) {
  const W = 300;
  const left = 12;
  const tick = (W - 2 * left) / (labels.length - 1);
  return (
    <div>
      <svg viewBox={`0 0 ${W} 44`} className="w-full" role="img" aria-label={label}>
        <line x1={left} y1={24} x2={W - left} y2={24} stroke={LINE} strokeWidth={3} strokeLinecap="round" />
        {labels.map((_, i) => (
          <line key={i} x1={left + i * tick} y1={18} x2={left + i * tick} y2={30} stroke={LINE} strokeWidth={2} />
        ))}
        <g style={{ transform: `translateX(${left + value * tick}px)`, transition: "transform 280ms ease" }}>
          <circle cx={0} cy={24} r={10} fill={GOLD} />
          <circle cx={0} cy={24} r={4} fill="#194963" />
        </g>
      </svg>
      <div className="-mx-1 flex justify-between">
        {labels.map((text, i) => (
          <button
            key={i}
            type="button"
            onClick={() => onPick(i)}
            aria-pressed={i === value}
            className={`min-h-9 min-w-6 rounded-lg px-0.5 text-xs tabular-nums ${i === value ? "font-black text-gold" : "text-ink-soft"}`}
          >
            {text}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Grades 1-4, numbers and operations: a step back, a step forward on 0-10. */
function CountingLine({ value, onPick }: { value: number; onPick: (n: number) => void }) {
  const marked = t("learn.explore.marked", { n: value });
  return (
    <>
      <SlidingLine labels={Array.from({ length: 11 }, (_, i) => String(i))} value={value} onPick={onPick} label={marked} />
      <Formula>{marked}</Formula>
      <div className="grid grid-cols-2 gap-2.5">
        <Button kind="quiet" size="md" disabled={value === 0} onClick={() => onPick(value - 1)}>
          {t("learn.explore.back")}
        </Button>
        <Button kind="quiet" size="md" disabled={value === 10} onClick={() => onPick(value + 1)}>
          {t("learn.explore.forward")}
        </Button>
      </div>
    </>
  );
}

/** Grades 1-4, geometry: a triangle turned into a rectangle and back, sides and corners counted. */
function ShapeSwap({ rectangle, onSwap }: { rectangle: boolean; onSwap: () => void }) {
  const name = rectangle ? t("learn.explore.rectangle") : t("learn.explore.triangle");
  return (
    <>
      <svg viewBox="0 0 300 135" className="w-full" role="img" aria-label={name}>
        <path
          key={rectangle ? "r" : "t"}
          className="anim-fade"
          d={rectangle ? "M50 18 H250 V118 H50 Z" : "M150 15 L53 121 L247 121 Z"}
          fill="rgb(114 205 225 / 0.33)"
          stroke={GOLD}
          strokeWidth={4}
          strokeLinejoin="round"
        />
      </svg>
      <Formula>{name}</Formula>
      <Button kind="quiet" size="md" onClick={onSwap}>
        {t("learn.explore.otherShape")}
      </Button>
    </>
  );
}

/** Grades 5-8: the example's value on top, its picture under it. */
function Diagram({ kind, grade, step, onPick }: { kind: ExplorerKind; grade: number; step: number; onPick: (n: number) => void }) {
  switch (kind) {
    case "signedLine": {
      const value = t("learn.explore.markedValue", { n: lineLabel(grade, lineNumerator(grade, step)) });
      return (
        <>
          <Formula>{value}</Formula>
          <SlidingLine labels={lineTicks(grade)} value={step} onPick={onPick} label={value} />
        </>
      );
    }
    case "fraction": {
      const { n, d, decimal } = fractionParts(step);
      return (
        <>
          <Formula>{t("learn.explore.fractionValue", { n, d, decimal })}</Formula>
          <div className="grid grid-cols-4 gap-1.5">
            {Array.from({ length: d }, (_, i) => (
              <Tile key={i} on={i < n} className="h-16" />
            ))}
          </div>
        </>
      );
    }
    case "angle": {
      const degrees = angleDegrees(step);
      const name = { acute: "learn.art.acute", right: "learn.art.rightAngle", obtuse: "learn.art.obtuse" }[angleKind(degrees)] as MessageKey;
      const ox = 126;
      const oy = 122;
      const len = 104;
      const rad = (degrees * Math.PI) / 180;
      const r = len * 0.3;
      return (
        <>
          <Formula>{t(name, { d: degrees })}</Formula>
          <svg viewBox="0 0 300 140" className="w-full" role="img" aria-label={t(name, { d: degrees })}>
            <line x1={ox} y1={oy} x2={ox + len} y2={oy} stroke={CYAN} strokeWidth={4} strokeLinecap="round" />
            <line
              x1={ox}
              y1={oy}
              x2={ox + len * Math.cos(rad)}
              y2={oy - len * Math.sin(rad)}
              stroke={GOLD}
              strokeWidth={4}
              strokeLinecap="round"
            />
            <path
              d={`M${ox + r} ${oy} A${r} ${r} 0 0 0 ${ox + r * Math.cos(rad)} ${oy - r * Math.sin(rad)}`}
              fill="none"
              stroke={BLUE}
              strokeWidth={2}
            />
            <circle cx={ox} cy={oy} r={5} fill="#fff" />
          </svg>
        </>
      );
    }
    case "area": {
      const rows = areaRows(step);
      return (
        <>
          <Formula>{t("learn.art.grid", { c: 4, r: rows, n: 4 * rows })}</Formula>
          <div className="grid grid-cols-4 gap-1.5">
            {Array.from({ length: 4 * rows }, (_, i) => (
              <Tile key={i} className="anim-fade h-7" />
            ))}
          </div>
        </>
      );
    }
    case "data": {
      const [a, b] = dataBars(step);
      return (
        <>
          <Formula>{t("learn.explore.dataValue", { a, b, diff: Math.abs(a - b) })}</Formula>
          <div className="flex h-36 items-end justify-evenly">
            {(
              [
                ["A", a, CYAN],
                ["B", b, BLUE],
              ] as const
            ).map(([name, n, color]) => (
              <div key={name} className="flex flex-col items-center gap-1">
                <span className="font-bold tabular-nums">{n}</span>
                <span className="block w-14 rounded-t-lg transition-[height] duration-300" style={{ height: n * 17, background: color }} />
                <span className="text-xs font-bold text-gold">{name}</span>
              </div>
            ))}
          </div>
        </>
      );
    }
    case "chance": {
      const { red, total } = chanceRed(step);
      return (
        <>
          <Formula>{t("learn.explore.chanceValue", { red, total, blue: total - red })}</Formula>
          <div className="flex justify-evenly">
            {Array.from({ length: total }, (_, i) => (
              <span key={i} className="block size-8 rounded-full transition-colors duration-300" style={{ background: i < red ? RED : BLUE }} />
            ))}
          </div>
        </>
      );
    }
    case "linear": {
      const x = step - 2;
      return (
        <>
          <Formula>{t("learn.explore.linearRule")}</Formula>
          <div className="grid grid-cols-5 gap-1.5">
            {[-2, -1, 0, 1, 2].map((i) => (
              <button
                key={i}
                type="button"
                onClick={() => onPick(i + 2)}
                aria-pressed={i === x}
                className="flex flex-col items-center gap-1"
              >
                <span className={`text-xs tabular-nums ${i === x ? "font-bold text-gold" : "text-ink-soft"}`}>x={i}</span>
                <span
                  className="flex h-11 w-full items-center justify-center rounded-xl font-black tabular-nums transition-colors duration-300"
                  style={{ background: i === x ? "#328d8b" : "#24546f" }}
                >
                  {linearY(i)}
                </span>
              </button>
            ))}
          </div>
        </>
      );
    }
    case "ratio": {
      const [a, b] = ratioAmounts(step);
      return (
        <>
          <Formula>{t("learn.explore.ratioValue", { a, b })}</Formula>
          {(
            [
              [a, CYAN],
              [b, BLUE],
            ] as const
          ).map(([n, color], row) => (
            <div key={row} className="flex flex-wrap gap-1">
              {Array.from({ length: n }, (_, i) => (
                <span key={i} className="anim-fade block size-4.25 rounded" style={{ background: color }} />
              ))}
            </div>
          ))}
        </>
      );
    }
    case "reflection": {
      const x = pointX(step);
      const rx = reflectAcrossY(x);
      const unit = 29;
      const ox = 150;
      const oy = 110;
      const y = oy - 2 * unit;
      return (
        <>
          <Formula>{t("learn.explore.reflectionValue", { x: minus(x), r: minus(rx) })}</Formula>
          <svg viewBox="0 0 300 145" className="w-full" role="img" aria-label={t("learn.explore.reflectionValue", { x: minus(x), r: minus(rx) })}>
            <line x1={ox - 3.3 * unit} y1={oy} x2={ox + 3.3 * unit} y2={oy} stroke={LINE} strokeWidth={2} />
            <line x1={ox} y1={5} x2={ox} y2={140} stroke={GOLD} strokeWidth={2} />
            <line x1={ox + x * unit} y1={y} x2={ox + rx * unit} y2={y} stroke={BLUE} strokeWidth={2} />
            <circle cx={ox + x * unit} cy={y} r={9} fill={CYAN} />
            <circle cx={ox + rx * unit} cy={y} r={x === 0 ? 5 : 9} fill={GOLD} />
          </svg>
        </>
      );
    }
    case "factors": {
      const n = factorNumber(step);
      return (
        <>
          <Formula>{t("learn.explore.factorsValue", { n })}</Formula>
          <p key={n} className="anim-fade text-lg leading-7 tabular-nums">
            {factorsOf(n).join(" · ")}
          </p>
        </>
      );
    }
    case "squares": {
      const side = squareSide(step);
      return (
        <>
          <Formula>{t("learn.explore.squaresValue", { s: side, q: side * side })}</Formula>
          <div className="grid w-fit gap-1.5" style={{ gridTemplateColumns: `repeat(${side}, 2rem)` }}>
            {Array.from({ length: side * side }, (_, i) => (
              <Tile key={i} className="anim-fade size-8" />
            ))}
          </div>
        </>
      );
    }
    case "volume": {
      const layers = volumeLayers(step);
      return (
        <>
          <Formula>{t("learn.explore.volumeValue", { k: layers, n: volumeCubes(step) })}</Formula>
          {Array.from({ length: layers }, (_, k) => (
            <div key={k} className="anim-fade flex items-center gap-1.5">
              <span className="w-10 shrink-0 text-xs text-ink-soft tabular-nums">{t("learn.explore.layer", { n: k + 1 })}</span>
              {Array.from({ length: 6 }, (_, i) => (
                <Tile key={i} className="h-6 flex-1" />
              ))}
            </div>
          ))}
        </>
      );
    }
    case "multiples": {
      const k = multiplesPerGroup(step);
      return (
        <>
          <Formula>{t("learn.explore.multiplesValue", { k, n: 3 * k })}</Formula>
          {[0, 1, 2].map((row) => (
            <div key={row} className="flex gap-1.5">
              {Array.from({ length: k }, (_, i) => (
                <Tile key={i} className="anim-fade size-7" />
              ))}
            </div>
          ))}
        </>
      );
    }
    default:
      return null;
  }
}

/** A coordinate written with a real minus sign. */
const minus = (n: number) => (n < 0 ? `−${-n}` : String(n));
