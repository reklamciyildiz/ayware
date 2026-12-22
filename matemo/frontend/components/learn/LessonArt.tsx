"use client";

import { useState } from "react";
import { ArrowRightIcon, CheckIcon } from "@/components/icons";
import { t, type MessageKey } from "@/lib/i18n";
import type { Lesson } from "@/lib/learn/catalog";

/**
 * A lesson's teaching picture (Kotlin's LessonTeachingIllustration and AdvancedLessonIllustration): the example's
 * numbers drawn, one more part with each worked step, the whole picture once the steps are read. Same colours and the
 * same shapes; the small sentences Kotlin wrote under the pictures ("Her ok aynı büyüklükte bir adımı gösterir") are
 * gone, the labels stay. A fraction's parts can be painted by touch, as there.
 */
export const ART = {
  ink: "#f6faff",
  sea: "#84e2df",
  amber: "#ffd78a",
  base: "#0d2b4f",
  outline: "#3b6ea5",
  gold: "#ffd78b",
  cyan: "#8ce7df",
};

/** The Kotlin app's apple (ic_apple.xml), for the youngest. */
export function Apple({ size = 29 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      <path d="M12,3.5C9,3.5 7.5,5 7.5,6.5C6,6.5 4,8 4,11.5C4,15 6,20 8.5,20.5C11,21 13,21 15.5,20.5C18,20 20,15 20,11.5C20,8 18,6.5 16.5,6.5C16.5,5 15,3.5 12,3.5Z" fill="#bdbdbd" fillOpacity={0.1} />
      <path d="M12,4C9,4 7.5,5.5 7.5,7C6,7 4,8.5 4,12C4,15.5 6,20 8.5,20.5C11,21 13,21 15.5,20.5C18,20 20,15.5 20,12C20,8.5 18,7 16.5,7C16.5,5.5 15,4 12,4Z" fill="#e53935" />
      <path d="M12,4C9,4 7.5,5.5 7.5,7C6,7 4,8.5 4,12C4,13.5 4.5,15.5 5.5,17.2C7.5,15.2 10.5,17 12,17.5C13.5,18 16.5,15.2 18.5,17.2C19.5,15.5 20,13.5 20,12C20,8.5 18,7 16.5,7C16.5,5.5 15,4 12,4Z" fill="#ef5350" />
      <path d="M12,4C12,4 11.8,2 12.5,1.5C13.2,1 14,1.5 14,2.5C14,3.5 13.8,4 13,4.2" fill="none" stroke="#5d4037" strokeWidth={1.2} strokeLinecap="round" />
      <path d="M14,2.5C14,2.5 14.5,1.5 15.5,2C16.5,2.5 16,3.5 15,3.8C14,4.1 14,2.5 14,2.5Z" fill="#4caf50" />
    </svg>
  );
}

/** The frame every lesson picture sits in. */
export function ArtFrame({ children, onClick, label }: { children: React.ReactNode; onClick?: () => void; label?: string }) {
  const className =
    "flex w-full flex-col items-center gap-3 rounded-[20px] border border-[#2c5a8c] bg-linear-to-b from-[#11365f] to-[#0a2540] px-3 py-4";
  return onClick ? (
    <button type="button" onClick={onClick} aria-label={label} className={`press ${className}`}>
      {children}
    </button>
  ) : (
    <div className={className}>{children}</div>
  );
}

const Label = ({ children, strong }: { children: React.ReactNode; strong?: boolean }) => (
  <p className={`text-center text-sm ${strong ? "font-black" : "font-bold"}`} style={{ color: ART.amber }}>
    {children}
  </p>
);

export function NumberSteps({ sequence, visible, early }: { sequence: number[]; visible: number; early: boolean }) {
  return (
    <div className="flex max-w-full flex-wrap items-center justify-center gap-y-2">
      {sequence.slice(0, visible).map((n, i) => {
        const last = i === visible - 1;
        return (
          <span key={i} className="flex items-center">
            {i > 0 && <ArrowRightIcon size={early ? 20 : 16} className="text-gold" />}
            <span
              className={`mx-0.5 flex items-center justify-center rounded-full border font-black tabular-nums ${early ? "size-12 text-lg" : "size-11 text-base"}`}
              style={{ background: last ? "#2c649e" : "#173a66", borderColor: last ? ART.gold : "#3b6ea5", color: last ? ART.gold : "#fff" }}
            >
              {n}
            </span>
          </span>
        );
      })}
    </div>
  );
}

export function Groups({ groups, count, equal, grade }: { groups: number[]; count: number; equal: boolean; grade: number }) {
  const early = grade <= 2;
  const middle = grade <= 4;
  return (
    <div className="flex w-full flex-col gap-2">
      {groups.slice(0, count).map((items, i) => (
        <div key={i} className="flex items-center gap-2.5">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-[10px] bg-[#1e4a7a] font-bold" style={{ color: ART.gold }}>
            {equal ? i + 1 : i === 0 ? "1" : "+"}
          </span>
          <span className="flex min-w-0 flex-1 flex-wrap gap-1 rounded-[13px] border border-[#2c5585] bg-[#0d2b4f] px-2 py-2">
            {Array.from({ length: items }, (_, k) =>
              early ? (
                <Apple key={k} />
              ) : (
                <span
                  key={k}
                  className={`rounded-md border border-[#295f68] ${middle ? "size-5.75" : "size-4.5"}`}
                  style={{ background: i === 0 ? ART.gold : ART.cyan }}
                />
              ),
            )}
          </span>
          <span className="w-6 text-right font-black tabular-nums">{items}</span>
        </div>
      ))}
    </div>
  );
}

function TakeAway({ total, removed, crossed, grade }: { total: number; removed: number; crossed: boolean; grade: number }) {
  const size = grade <= 2 ? 36 : 29;
  return (
    <>
      <div className="grid grid-cols-5 gap-2 rounded-[14px] p-2.5" style={{ background: ART.base }}>
        {Array.from({ length: total }, (_, i) => (
          <span key={i} className="relative flex items-center justify-center" style={{ width: size + 6, height: size + 6 }}>
            <Apple size={size} />
            {crossed && i < removed && (
              <svg className="absolute inset-0" viewBox="0 0 10 10" aria-hidden>
                <line x1={1} y1={9} x2={9} y2={1} stroke="#ffb495" strokeWidth={1.2} strokeLinecap="round" />
              </svg>
            )}
          </span>
        ))}
      </div>
      <Label>{crossed ? t("learn.art.left", { n: total - removed }) : t("learn.art.have", { n: total })}</Label>
    </>
  );
}

export function PlaceValue({ tens, ones, showOnes, grade }: { tens: number; ones: number; showOnes: boolean; grade: number }) {
  const early = grade <= 2;
  return (
    <>
      <p className="text-xs font-black" style={{ color: ART.amber }}>
        {t("learn.art.tens")}
      </p>
      <div className="flex flex-wrap justify-center gap-1.5">
        {Array.from({ length: tens }, (_, i) => (
          <span
            key={i}
            className={`flex items-center justify-center rounded-[9px] border bg-[#226f8d] text-[15px] font-bold ${early ? "h-17.25 w-8.5" : "h-14.5 w-6.25"}`}
            style={{ borderColor: ART.sea }}
          >
            10
          </span>
        ))}
      </div>
      {showOnes && ones > 0 && (
        <>
          <p className="text-xs font-black" style={{ color: ART.amber }}>
            {t("learn.art.ones")}
          </p>
          <div className="flex flex-wrap justify-center gap-1.5">
            {Array.from({ length: ones }, (_, i) => (
              <span key={i} className={`rounded-full ${early ? "size-6.25" : "size-5"}`} style={{ background: ART.sea }} />
            ))}
          </div>
        </>
      )}
    </>
  );
}

function FractionBar({ chosen, denominator, complete, grade }: { chosen: number; denominator: number; complete: boolean; grade: number }) {
  const [painted, setPainted] = useState<Set<number>>(new Set());
  const toggle = (part: number) =>
    setPainted((before) => {
      const next = new Set(before);
      if (next.has(part)) next.delete(part);
      else next.add(part);
      return next;
    });
  return (
    <>
      <div className="flex w-full gap-0.75 rounded-xl p-1.75" style={{ background: ART.base }}>
        {Array.from({ length: denominator }, (_, part) => {
          const on = complete ? part < chosen : painted.has(part);
          return (
            <button
              key={part}
              type="button"
              disabled={complete}
              aria-pressed={on}
              aria-label={`${part + 1}/${denominator}`}
              onClick={(e) => {
                e.stopPropagation();
                toggle(part);
              }}
              className={`flex flex-1 items-center justify-center rounded-[7px] border ${grade <= 3 ? "h-22" : "h-16.25"}`}
              style={{ background: on ? ART.sea : "#24497a", borderColor: on ? ART.amber : ART.outline }}
            >
              {!complete && on && <CheckIcon size={18} className="text-[#123953]" />}
            </button>
          );
        })}
      </div>
      <Label>{complete ? `${chosen}/${denominator}` : t("learn.art.paint", { painted: painted.size, n: chosen, d: denominator })}</Label>
    </>
  );
}

export function ShapePair({ showQuad }: { showQuad: boolean }) {
  return (
    <div className="flex w-full items-center justify-evenly">
      <figure className="flex flex-col items-center gap-1">
        <svg width={103} height={103} viewBox="0 0 100 100" aria-hidden>
          <path d="M50 10 L8 90 L92 90 Z" fill="#65cfcb" stroke={ART.amber} strokeWidth={3} strokeLinejoin="round" />
        </svg>
        <figcaption className="text-xs font-bold">{t("learn.art.triangle")}</figcaption>
      </figure>
      {showQuad && (
        <figure className="anim-pop flex flex-col items-center gap-1">
          <svg width={103} height={103} viewBox="0 0 100 100" aria-hidden>
            <rect x={10} y={14} width={80} height={72} fill="#397db1" stroke={ART.amber} strokeWidth={3} />
          </svg>
          <figcaption className="text-xs font-bold">{t("learn.art.quad")}</figcaption>
        </figure>
      )}
    </div>
  );
}

export function Clock({ hour, size = 170 }: { hour: number; size?: number }) {
  const hand = (deg: number, length: number) => {
    const a = ((deg - 90) * Math.PI) / 180;
    return { x2: 50 + Math.cos(a) * length, y2: 50 + Math.sin(a) * length };
  };
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden>
      <circle cx={50} cy={50} r={46} fill="#173a66" stroke={ART.amber} strokeWidth={2} />
      {Array.from({ length: 12 }, (_, h) => {
        const a = ((h * 30 - 90) * Math.PI) / 180;
        return (
          <line key={h} x1={50 + Math.cos(a) * 35} y1={50 + Math.sin(a) * 35} x2={50 + Math.cos(a) * 42} y2={50 + Math.sin(a) * 42} stroke={ART.ink} strokeWidth={1.3} />
        );
      })}
      <line x1={50} y1={50} {...hand(hour * 30, 25)} stroke={ART.sea} strokeWidth={4} strokeLinecap="round" />
      <line x1={50} y1={50} {...hand(0, 37)} stroke={ART.amber} strokeWidth={2} strokeLinecap="round" />
      <circle cx={50} cy={50} r={2.6} fill={ART.ink} />
    </svg>
  );
}

export function Bars({ values, labels }: { values: number[]; labels?: string[] }) {
  const max = Math.max(1, ...values);
  return (
    <div className="flex h-41 w-full items-end justify-evenly">
      {values.map((v, i) => (
        <div key={i} className="flex flex-col items-center gap-1">
          <span className="text-[13px] font-bold tabular-nums" style={{ color: ART.amber }}>
            {v}
          </span>
          <span
            className={`block rounded-t-lg ${values.length > 3 ? "w-8.25" : "w-11.25"}`}
            style={{ height: Math.max(14, (v / max) * 103), background: i % 2 === 0 ? ART.sea : "#6c9be5" }}
          />
          <span className="text-xs">{labels?.[i] ?? String.fromCharCode(65 + i)}</span>
        </div>
      ))}
    </div>
  );
}

export function AreaGrid({ columns, rows, shownRows, grade }: { columns: number; rows: number; shownRows: number; grade: number }) {
  const cell = columns > 10 ? 16 : grade <= 5 ? 30 : 23;
  return (
    <>
      <div className="flex flex-col gap-0.75">
        {Array.from({ length: shownRows }, (_, r) => (
          <div key={r} className="flex gap-0.75">
            {Array.from({ length: columns }, (_, c) => (
              <span
                key={c}
                className="rounded border border-[#24637d]"
                style={{ width: cell, height: cell, background: (r + c) % 2 === 0 ? ART.sea : "#59bfcb" }}
              />
            ))}
          </div>
        ))}
      </div>
      <Label>{t("learn.art.grid", { c: columns, r: rows, n: columns * rows })}</Label>
    </>
  );
}

export function Perimeter({ a, b, lit }: { a: number; b: number; lit: boolean }) {
  const cm = (n: number) => t("learn.art.cm", { n });
  return (
    <div className="flex flex-col items-center gap-1 text-xs font-bold" style={{ color: ART.amber }}>
      <span className="text-sm">{cm(a)}</span>
      <div className="flex items-center gap-2">
        <span>{cm(b)}</span>
        <span className="block h-28 w-44.5 rounded-[5px] border-4 bg-[#1c5f78]" style={{ borderColor: lit ? ART.amber : ART.sea }} />
        <span>{cm(b)}</span>
      </div>
      <span className="text-sm">{cm(a)}</span>
    </div>
  );
}

function Decimal({ wholes, tenths, lit }: { wholes: number; tenths: number; lit: boolean }) {
  return (
    <>
      <div className="flex gap-1.5">
        {Array.from({ length: wholes }, (_, i) => (
          <span key={i} className="flex size-10.5 items-center justify-center rounded-lg border bg-[#267f85] font-black" style={{ borderColor: ART.amber }}>
            1
          </span>
        ))}
      </div>
      <div className="flex w-full gap-0.5">
        {Array.from({ length: 10 }, (_, i) => (
          <span key={i} className="h-13.25 flex-1 rounded" style={{ background: lit && i < tenths ? ART.sea : "#24497a" }} />
        ))}
      </div>
      <Label>{t("learn.art.tenths", { n: tenths })}</Label>
    </>
  );
}

export function Balance({ left, right }: { left: string; right: string }) {
  const side = "flex h-23.75 min-w-0 flex-1 items-center justify-center rounded-xl bg-tone px-2 text-center text-lg font-bold";
  return (
    <div className="flex w-full items-center gap-2">
      <span className={side}>{left}</span>
      <span className="text-2xl font-black" style={{ color: ART.amber }}>
        =
      </span>
      <span className={side}>{right}</span>
    </div>
  );
}

const multiplesOf = (n: number, count: number) => Array.from({ length: count }, (_, i) => n * (i + 1));
const divisorsOf = (n: number) => Array.from({ length: n }, (_, i) => i + 1).filter((d) => n % d === 0);

export function Multiples({ a, b, phase }: { a: number; b: number; phase: number }) {
  const first = multiplesOf(a, 5);
  const second = multiplesOf(b, 5);
  const common = first.find((n) => second.includes(n));
  return (
    <div className="flex w-full flex-col gap-3 text-left text-[13px] leading-5">
      <p>{t("learn.art.multiples", { n: a, list: first.slice(0, phase >= 1 ? 5 : 3).join(" · ") })}</p>
      {phase >= 1 && <p style={{ color: ART.sea }}>{t("learn.art.multiples", { n: b, list: second.join(" · ") })}</p>}
      {phase >= 2 && common !== undefined && (
        <p className="text-sm font-bold" style={{ color: ART.amber }}>
          {t("learn.art.firstCommon", { n: common })}
        </p>
      )}
    </div>
  );
}

export function Factors({ values, phase }: { values: number[]; phase: number }) {
  const common = divisorsOf(Math.min(...values)).filter((d) => values.every((v) => v % d === 0));
  return (
    <div className="flex w-full flex-col gap-2 text-left text-[13px] leading-4.5">
      {values.slice(0, phase >= 1 ? 2 : 1).map((n) => (
        <p key={n}>{t("learn.art.divisors", { n, list: divisorsOf(n).join(", ") })}</p>
      ))}
      {phase >= 2 && (
        <p className="font-bold" style={{ color: ART.amber }}>
          {t("learn.art.commonDivisors", { list: common.join(", ") })}
        </p>
      )}
    </div>
  );
}

export function PowerChain({ values }: { values: number[] }) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-1.5">
      {values.map((n, i) => (
        <span key={i} className="flex items-center gap-1.5">
          {i > 0 && (
            <span className="text-2xl" style={{ color: ART.amber }}>
              ×
            </span>
          )}
          <span className="flex size-13.75 items-center justify-center rounded-[13px] border bg-tone text-2xl font-bold" style={{ borderColor: ART.sea }}>
            {n}
          </span>
        </span>
      ))}
    </div>
  );
}

export function Symmetry({ mirrored }: { mirrored: boolean }) {
  return (
    <svg viewBox="0 0 200 150" className="h-37.5 w-full" aria-hidden>
      <line x1={100} y1={12} x2={100} y2={140} stroke={ART.amber} strokeWidth={2.5} />
      <path d="M70 30 L36 112 L84 112 Z" fill={ART.sea} stroke={ART.ink} strokeWidth={2} strokeLinejoin="round" />
      {mirrored && (
        <>
          <path d="M130 30 L164 112 L116 112 Z" fill="#7e9de3" stroke={ART.ink} strokeWidth={2} strokeLinejoin="round" />
          <line x1={70} y1={30} x2={130} y2={30} stroke={ART.amber} strokeWidth={1.5} strokeDasharray="4 3" />
        </>
      )}
      <text x={100} y={150} textAnchor="middle" fontSize={9} fill={ART.amber}>
        {t("learn.art.axis")}
      </text>
    </svg>
  );
}

export function Angle({ degrees }: { degrees: number }) {
  const a = (degrees * Math.PI) / 180;
  const px = 70;
  const py = 125;
  const arm = 95;
  const name: MessageKey = degrees < 90 ? "learn.art.acute" : degrees === 90 ? "learn.art.rightAngle" : "learn.art.obtuse";
  return (
    <>
      <svg viewBox="0 0 200 150" className="h-38.25 w-full" aria-hidden>
        <line x1={px} y1={py} x2={px + arm} y2={py} stroke={ART.sea} strokeWidth={5} strokeLinecap="round" />
        <line x1={px} y1={py} x2={px + Math.cos(a) * arm} y2={py - Math.sin(a) * arm} stroke={ART.amber} strokeWidth={5} strokeLinecap="round" />
        {degrees === 90 && <path d={`M${px + 18} ${py} V${py - 18} H${px}`} fill="none" stroke={ART.ink} strokeWidth={2} />}
        <circle cx={px} cy={py} r={4} fill={ART.ink} />
      </svg>
      <p className="text-base font-bold" style={{ color: ART.amber }}>
        {t(name, { d: degrees })}
      </p>
    </>
  );
}

export function RightTriangle({ a, b, c }: { a: number; b: number; c?: number }) {
  // The legs keep their ratio, whatever the frame's shape.
  const unit = Math.min(140 / b, 110 / a);
  const ox = 36;
  const oy = 130;
  return (
    <>
      <svg viewBox="0 0 200 150" className="h-42 w-full" aria-hidden>
        <path d={`M${ox} ${oy} L${ox} ${oy - a * unit} L${ox + b * unit} ${oy} Z`} fill="#275a7a" stroke={ART.sea} strokeWidth={4} strokeLinejoin="round" />
        <path d={`M${ox} ${oy - 14} H${ox + 14} V${oy}`} fill="none" stroke={ART.amber} strokeWidth={2} />
      </svg>
      <div className="flex w-full justify-evenly text-[13px]">
        <span>{t("learn.art.leg", { n: a })}</span>
        <span>{t("learn.art.leg", { n: b })}</span>
        {c !== undefined && (
          <span className="font-bold" style={{ color: ART.amber }}>
            {t("learn.art.hyp", { n: c })}
          </span>
        )}
      </div>
    </>
  );
}

export function VolumeStack({ columns, rows, layers, shownLayers }: { columns: number; rows: number; layers: number; shownLayers: number }) {
  return (
    <>
      <div className="flex flex-col items-center gap-2">
        {Array.from({ length: shownLayers }, (_, layer) => (
          <div key={layer} className="flex flex-col gap-0.5">
            {Array.from({ length: rows }, (_, r) => (
              <div key={r} className="flex gap-0.75">
                {Array.from({ length: columns }, (_, c) => (
                  <span key={c} className="size-6.25 rounded border border-[#1d5471]" style={{ background: layer % 2 === 0 ? ART.sea : "#7a99e1" }} />
                ))}
              </div>
            ))}
          </div>
        ))}
      </div>
      <Label>{t("learn.art.volume", { base: columns * rows, layers, n: columns * rows * layers })}</Label>
    </>
  );
}

/** The sides of the caption's equation ("x + 7 = 19 → x = 12" gives "x + 7" and "19"), as Kotlin read them. */
function equationSides(caption: string): [string, string] {
  const [left, right = "?"] = caption.split("→")[0].split("=").map((s) => s.trim());
  return [left, right];
}

export function LessonArt({
  lesson,
  grade,
  step,
  complete,
}: {
  lesson: Lesson;
  grade: number;
  /** The worked step being read (0-based). */
  step: number;
  /** The whole picture (the explore stage and after the steps). */
  complete: boolean;
}) {
  const v = lesson.values;
  const phase = complete ? lesson.steps - 1 : step;
  const early = grade <= 2;
  switch (lesson.visual) {
    case "steps":
      return <NumberSteps sequence={v} visible={complete ? v.length : Math.min(v.length, step + 2)} early={early} />;
    case "groups":
    case "equalGroups":
      return <Groups groups={v} count={complete ? v.length : Math.min(v.length, step + 1)} equal={lesson.visual === "equalGroups"} grade={grade} />;
    case "takeAway":
      return <TakeAway total={v[0]} removed={v[1]} crossed={phase >= 1} grade={grade} />;
    case "place":
      return <PlaceValue tens={v[0]} ones={v[1]} showOnes={phase >= 1} grade={grade} />;
    case "fraction":
      return <FractionBar key={lesson.id} chosen={v[0]} denominator={v[1]} complete={complete} grade={grade} />;
    case "shape":
      return <ShapePair showQuad={phase >= 1} />;
    case "clock": {
      const hour = phase >= 1 ? v[1] : v[0];
      return (
        <>
          <Clock hour={hour} />
          <p className="text-xl font-black" style={{ color: ART.amber }}>
            {t("learn.art.hour", { h: hour })}
          </p>
        </>
      );
    }
    case "bars":
      return <Bars values={v} />;
    case "area":
      return <AreaGrid columns={v[0]} rows={v[1]} shownRows={phase >= 1 ? v[1] : 1} grade={grade} />;
    case "perimeter":
      return <Perimeter a={v[0]} b={v[1]} lit={phase >= 1} />;
    case "decimal":
      return <Decimal wholes={v[0]} tenths={v[1]} lit={phase >= 1} />;
    case "equation": {
      const [left, right] = equationSides(t(lesson.caption, lesson.scriptVars));
      return <Balance left={left} right={right} />;
    }
    case "multiples":
      return <Multiples a={v[0]} b={v[1]} phase={phase} />;
    case "factors":
      return <Factors values={v} phase={phase} />;
    case "power":
      return <PowerChain values={phase >= 1 ? v : v.slice(0, 2)} />;
    case "symmetry":
      return <Symmetry mirrored={phase >= 1} />;
    case "angle":
      return <Angle degrees={phase >= 1 ? v[1] : v[0]} />;
    case "rightTriangle":
      return <RightTriangle a={v[0]} b={v[1]} c={phase >= 1 ? v[2] : undefined} />;
    case "volume":
      return <VolumeStack columns={v[0]} rows={v[1]} layers={v[2]} shownLayers={phase >= 1 ? v[2] : 1} />;
  }
}
