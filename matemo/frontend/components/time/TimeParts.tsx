"use client";

import { useEffect, useRef, useState } from "react";
import { CheckIcon } from "@/components/icons";
import { t } from "@/lib/i18n";
import { addDays, clock, dateCode, dateParts, daysInMonth, weekday, type DateCode, type Event, type Task } from "@/lib/time/engine";
import { dateName, monthName, say, TIME } from "@/lib/time/store";

export type Hand = "hour" | "minute";

/** The finger's direction from the face's middle, in degrees clockwise from 12. */
const fingerAngle = (x: number, y: number) => ((Math.atan2(y, x) * 180) / Math.PI + 90 + 360) % 360;
/** `to` minus `from` the short way round, in -180..180. */
const turn = (from: number, to: number) => ((((to - from) % 360) + 540) % 360) - 180;
const DAY = 24 * 60;
const wrapDay = (m: number) => ((Math.round(m) % DAY) + DAY) % DAY;
/** How far each hand reaches from the middle (face units), to tell which one a finger took hold of. */
const HOUR_REACH = 54;
const MINUTE_REACH = 76;

/**
 * A hand's angle for the screen: the same direction as `deg`, but the turn nearest the angle drawn last, so the hand
 * swings the short way when it settles instead of going round.
 */
function useNearAngle(deg: number): number {
  const last = useRef(deg);
  const near = last.current + turn(last.current, deg);
  useEffect(() => {
    last.current = near;
  });
  return near;
}

/**
 * The hand being held: which one, and the time it shows as a fractional minute of the day, unwrapped (it can pass
 * midnight either way while held). The minute hand carries the hour with it past 12, as a real clock's does; the
 * hour hand alone moves the hour.
 */
interface Held {
  hand: Hand;
  value: number;
}

/**
 * The tower's clock (Kotlin: ClockFace): a pale face in a gold rim, 60 ticks, the numbers, the short dark hour hand
 * set between the numbers as the minutes go on, the long blue minute hand. When `onChange` is given, a hand can be
 * taken and turned (Selim, 7 December 2026: "tutup oynatma olsun … benle birlikte hareket etsin ama doğru yere atsın
 * kendini"): it follows the finger smoothly and, let go, springs to the nearest step. Taking a hand by itself picks it
 * (`onHand`); a tap elsewhere on the face sets the chosen hand there.
 */
export function ClockFace({
  time,
  hand = "minute",
  step = 1,
  onChange,
  onHand,
  roman = false,
}: {
  time: number;
  hand?: Hand;
  step?: number;
  onChange?: (minute: number) => void;
  onHand?: (hand: Hand) => void;
  /** The dial in Roman numerals, as a tower clock's (third grade: MAT.3.1.12). */
  roman?: boolean;
}) {
  const [held, setHeld] = useState<Held | null>(null);
  // The minute hand shows the held time only while it is the one held; the hour hand always follows the held value.
  const minuteDeg = useNearAngle(((held?.hand === "minute" ? held.value : time) * 6) % 360);
  const hourDeg = useNearAngle(((held ? held.value : time) * 0.5) % 360);

  const finger = (e: React.PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - box.left - box.width / 2;
    const y = e.clientY - box.top - box.height / 2;
    return { angle: fingerAngle(x, y), reach: (Math.hypot(x, y) * 200) / box.width };
  };

  const take = (e: React.PointerEvent<SVGSVGElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const { angle, reach } = finger(e);
    const near = (deg: number) => Math.abs(turn(deg, angle)) < 22;
    // A hand under the finger is the one taken; the short one first, it lies over the long one.
    const which: Hand =
      reach <= HOUR_REACH && near((time * 0.5) % 360) ? "hour" : reach <= MINUTE_REACH && near((time * 6) % 360) ? "minute" : hand;
    if (which !== hand) onHand?.(which);
    // The hand jumps to the finger in its own hour (or its own half of the day), as a tap always did.
    const value = which === "minute" ? Math.floor(time / 60) * 60 + angle / 6 : (time >= 720 ? 720 : 0) + angle * 2;
    setHeld({ hand: which, value });
  };

  const move = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!held) return;
    const { angle } = finger(e);
    const perDegree = held.hand === "minute" ? 1 / 6 : 2;
    const deg = held.hand === "minute" ? held.value * 6 : held.value * 0.5;
    setHeld({ ...held, value: held.value + turn(deg, angle) * perDegree });
  };

  const letGo = () => {
    if (!held) return;
    setHeld(null);
    // The minute hand settles on the nearest step; the hour hand on the hour the minutes put it nearest to.
    const minutes = time % 60;
    const next = held.hand === "minute" ? wrapDay(Math.round(held.value / step) * step) : wrapDay(Math.round((held.value - minutes) / 60) * 60 + minutes);
    if (next !== time) onChange?.(next);
  };

  const shown = held ? wrapDay(held.hand === "minute" ? Math.round(held.value / step) * step : held.value) : time;
  // Free while held, a short spring when it settles (and on the buttons).
  const swing = held ? "" : "transition-transform duration-200 ease-[cubic-bezier(0.34,1.56,0.64,1)] motion-reduce:transition-none";
  const pivot = { transformOrigin: "100px 100px", transformBox: "view-box" } as const;

  return (
    <svg
      viewBox="0 0 200 200"
      className={`mx-auto block w-full max-w-60 select-none ${onChange ? `touch-none ${held ? "cursor-grabbing" : "cursor-grab"}` : ""}`}
      role="img"
      aria-label={t("time.clockFace", { time: clock(shown) })}
      onPointerDown={onChange && take}
      onPointerMove={onChange && move}
      onPointerUp={onChange && letGo}
      onPointerCancel={() => setHeld(null)}
    >
      <circle cx="100" cy="100" r="98" fill={TIME.ice} opacity="0.14" />
      <circle cx="100" cy="100" r="90" fill="#f6fbf2" />
      <circle cx="100" cy="100" r="88" fill="none" stroke={TIME.gold} strokeWidth="7" />
      <circle cx="100" cy="100" r="77" fill="none" stroke="#315888" strokeOpacity="0.6" strokeWidth="1.4" />
      {Array.from({ length: 60 }, (_, i) => {
        const a = (i * 6 * Math.PI) / 180;
        const big = i % 5 === 0;
        const from = big ? 65 : 70;
        return (
          <line
            key={i}
            x1={100 + Math.sin(a) * from}
            y1={100 - Math.cos(a) * from}
            x2={100 + Math.sin(a) * 76}
            y2={100 - Math.cos(a) * 76}
            stroke={big ? "#204e81" : "#5e91ae"}
            strokeWidth={big ? 2.6 : 1}
            strokeLinecap="round"
          />
        );
      })}
      {Array.from({ length: 12 }, (_, i) => {
        const a = ((i + 1) * 30 * Math.PI) / 180;
        return (
          <text
            key={i}
            x={100 + Math.sin(a) * 54}
            y={100 - Math.cos(a) * 54 + (roman ? 4.5 : 5.5)}
            textAnchor="middle"
            fontSize={roman ? (ROMAN[i].length > 3 ? 10.5 : 13) : 16}
            fontWeight="800"
            fontFamily={roman ? "Georgia, 'Times New Roman', serif" : undefined}
            fill="#164169"
          >
            {roman ? ROMAN[i] : i + 1}
          </text>
        );
      })}
      <line x1="100" y1="100" x2="100" y2="58" stroke="#142c65" strokeWidth="8" strokeLinecap="round" className={swing} style={{ ...pivot, transform: `rotate(${hourDeg}deg)` }} />
      <line x1="100" y1="100" x2="100" y2="38" stroke="#2bb3d6" strokeWidth="5" strokeLinecap="round" className={swing} style={{ ...pivot, transform: `rotate(${minuteDeg}deg)` }} />
      <circle cx="100" cy="100" r="9" fill={TIME.gold} />
      <circle cx="100" cy="100" r="4" fill="#fff" />
      <circle cx="100" cy="100" r="2.2" fill="#2f5385" />
    </svg>
  );
}

const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];

/**
 * The tower's buttons (Kotlin: TimeTile): rounded, a gold edge when chosen. `right`: the choice that opened the door,
 * lit and ticked while the others fade, so the answer stays in sight with its explanation.
 */
export function Tile({
  children,
  chosen = false,
  right = false,
  disabled = false,
  onClick,
  label,
  className = "",
}: {
  children: React.ReactNode;
  chosen?: boolean;
  right?: boolean;
  disabled?: boolean;
  onClick: () => void;
  label?: string;
  className?: string;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={chosen || undefined}
      disabled={disabled}
      onClick={onClick}
      className={`press flex min-h-13 items-center justify-center gap-2 rounded-2xl px-3 text-center font-black tabular-nums ${right ? "anim-pop" : "disabled:opacity-45"} ${className}`}
      style={{
        background: right ? TIME.right : chosen ? TIME.chosen : TIME.tile,
        border: `${chosen || right ? 2 : 1}px solid ${right ? TIME.ice : chosen ? TIME.gold : `${TIME.ice}73`}`,
        boxShadow: right ? `0 0 18px ${TIME.ice}59` : undefined,
      }}
    >
      {right && (
        <span className="shrink-0" style={{ color: TIME.ice }}>
          <CheckIcon size={20} />
        </span>
      )}
      {children}
    </button>
  );
}

/**
 * ±1 hour, ± the step, morning or afternoon (Kotlin: ClockAdjustControls). The day wraps. On a `twelve` task only the
 * dial counts, so there is no morning or afternoon to pick; a step of one minute gets ±10 too.
 */
export function ClockControls({
  minute,
  step,
  disabled,
  onChange,
  twelve = false,
}: {
  minute: number;
  step: number;
  disabled: boolean;
  onChange: (m: number) => void;
  twelve?: boolean;
}) {
  const go = (delta: number) => onChange((((minute + delta) % 1440) + 1440) % 1440);
  return (
    <div className="grid w-full grid-cols-2 gap-2">
      <Tile disabled={disabled} onClick={() => go(-60)}>{t("time.hourMinus")}</Tile>
      <Tile disabled={disabled} onClick={() => go(60)}>{t("time.hourPlus")}</Tile>
      {step < 60 && (
        <>
          <Tile disabled={disabled} onClick={() => go(-step)}>{t("time.minMinus", { n: step })}</Tile>
          <Tile disabled={disabled} onClick={() => go(step)}>{t("time.minPlus", { n: step })}</Tile>
        </>
      )}
      {step === 1 && (
        <>
          <Tile disabled={disabled} onClick={() => go(-10)}>{t("time.minMinus", { n: 10 })}</Tile>
          <Tile disabled={disabled} onClick={() => go(10)}>{t("time.minPlus", { n: 10 })}</Tile>
        </>
      )}
      {!twelve && (
        <>
          <Tile disabled={disabled} chosen={minute < 720} onClick={() => minute >= 720 && onChange(minute - 720)}>
            {t("time.am")}
          </Tile>
          <Tile disabled={disabled} chosen={minute >= 720} onClick={() => minute < 720 && onChange(minute + 720)}>
            {t("time.pm")}
          </Tile>
        </>
      )}
    </div>
  );
}

/** The rail with the train on it (Kotlin: TrainTimeline): the station on the left, the tower on the right. */
export function TrainRail({ progress }: { progress: number }) {
  const x = 22 + Math.min(1, Math.max(0, progress)) * 256;
  return (
    <div className="w-full">
      <svg viewBox="0 0 300 80" className="block w-full" aria-hidden>
        <line x1="14" y1="64" x2="286" y2="64" stroke={TIME.gold} strokeWidth="3.5" strokeLinecap="round" />
        <line x1="14" y1="52" x2="286" y2="52" stroke="#64bfe3" strokeWidth="3.5" />
        {Array.from({ length: 17 }, (_, i) => (
          <line key={i} x1={14 + i * 17} y1="48" x2={14 + i * 17} y2="67" stroke="#eacf9a" strokeWidth="2.5" />
        ))}
        <g className="transition-transform duration-200" style={{ transform: `translateX(${x}px)` }}>
          <circle cx="0" cy="30" r="30" fill={TIME.ice} opacity="0.18" />
          <rect x="-26" y="22" width="52" height="22" rx="5" fill="#7654b7" />
          <rect x="-21" y="13" width="30" height="11" rx="4" fill={TIME.gold} />
          <rect x="-15" y="16" width="12" height="7" fill="#9ef5fa" />
          <circle cx="-15" cy="46" r="5.5" fill="#102b54" />
          <circle cx="16" cy="46" r="5.5" fill="#102b54" />
        </g>
      </svg>
      <div className="flex justify-between text-sm font-bold">
        <span style={{ color: TIME.ice }}>{t("time.station")}</span>
        <span style={{ color: TIME.gold }}>{t("time.tower")}</span>
      </div>
    </div>
  );
}

/** A month, Monday first (Kotlin: CalendarBoard): the start date marked, the chosen one gold. */
export function CalendarBoard({ task, chosen, disabled, onPick }: { task: Task; chosen: DateCode; disabled: boolean; onPick: (code: DateCode) => void }) {
  const first = dateParts(task.firstDate);
  const [shown, setShown] = useState(dateCode(first.y, first.m, 1));
  const { y, m } = dateParts(shown);
  const offset = weekday(shown);
  const days = daysInMonth(y, m);
  const cells = Array.from({ length: Math.ceil((offset + days) / 7) * 7 }, (_, i) => i - offset + 1);
  const move = (delta: 1 | -1) => {
    const next = delta < 0 ? addDays(shown, -1) : addDays(shown, days);
    const p = dateParts(next);
    setShown(dateCode(p.y, p.m, 1));
  };

  return (
    <div className="flex w-full flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <Tile label={t("time.prevMonth")} disabled={disabled} onClick={() => move(-1)} className="w-14">
          <Chevron flip />
        </Tile>
        <p className="text-lg font-black text-gold">
          {monthName(m)} {y}
        </p>
        <Tile label={t("time.nextMonth")} disabled={disabled} onClick={() => move(1)} className="w-14">
          <Chevron />
        </Tile>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-xs font-bold" style={{ color: TIME.ice }}>
        {t("time.weekdays")
          .split(",")
          .map((d) => (
            <span key={d}>{d}</span>
          ))}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {cells.map((day, i) => {
          if (day < 1 || day > days) return <span key={i} />;
          const code = dateCode(y, m, day);
          const isChosen = code === chosen;
          const isStart = code === task.firstDate;
          return (
            <button
              key={i}
              type="button"
              disabled={disabled}
              aria-label={dateName(code)}
              aria-pressed={isChosen}
              onClick={() => onPick(code)}
              className="press flex h-11 items-center justify-center rounded-[10px] text-sm font-black tabular-nums"
              style={{
                background: isChosen ? TIME.gold : isStart ? "#236d93" : "#173761",
                color: isChosen ? TIME.ink : TIME.white,
                border: `${isStart ? 1.5 : 0.5}px solid ${isStart ? TIME.ice : "#41638e"}`,
              }}
            >
              {day}
            </button>
          );
        })}
      </div>
      <p className="flex gap-4 text-xs font-bold">
        <span className="inline-flex items-center gap-1.5" style={{ color: TIME.ice }}>
          <span className="size-2.5 rounded-full" style={{ background: TIME.ice }} />
          {t("time.legend.start")}
        </span>
        <span className="inline-flex items-center gap-1.5 text-gold">
          <span className="size-2.5 rounded-full bg-gold" />
          {t("time.legend.chosen")}
        </span>
      </p>
      {chosen !== 0 && <p className="text-center font-black text-gold">{t("time.chosenDate", { date: dateName(chosen) })}</p>}
    </div>
  );
}

/** The day's plan (Kotlin: RouteBoard): numbered slots that fill in the order the events are tapped. */
export function RouteBoard({ events, route, disabled, onAdd, onUndo }: { events: Event[]; route: number[]; disabled: boolean; onAdd: (id: number) => void; onUndo: () => void }) {
  return (
    <div className="flex w-full flex-col gap-2.5">
      <p className="text-sm font-black" style={{ color: TIME.ice }}>
        {t("time.plan")}
      </p>
      <ol className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${events.length}, minmax(0, 1fr))` }}>
        {events.map((_, i) => {
          const e = events.find((x) => x.id === route[i]);
          return (
            <li
              key={i}
              className="flex min-h-16 flex-col items-center justify-center rounded-[10px] px-0.5 text-center"
              style={{ background: e ? "#285f89" : "#193864", border: `1px solid ${e ? TIME.gold : "#5079a2"}` }}
            >
              <span className="text-lg font-black text-gold">{i + 1}</span>
              <span className="line-clamp-2 text-[11px] leading-tight tabular-nums">{e ? (e.label ? say(e.shown ?? e.label) : clock(e.minute)) : "–"}</span>
            </li>
          );
        })}
      </ol>
      {events.map((e) => {
        const used = route.includes(e.id);
        return (
          <Tile key={e.id} chosen={used} disabled={disabled || used} onClick={() => onAdd(e.id)} className="w-full justify-between gap-3 py-2">
            <span className="text-left">{e.label ? say(e.label) : t(`time.event.${e.id}` as "time.event.0")}</span>
            {(!e.label || e.shown) && <span className="text-right tabular-nums">{e.label ? say(e.shown!) : clock(e.minute)}</span>}
          </Tile>
        );
      })}
      {route.length > 0 && !disabled && (
        <button type="button" onClick={onUndo} className="press min-h-11 rounded-2xl border font-bold" style={{ borderColor: TIME.ice }}>
          {t("time.undo")}
        </button>
      )}
    </div>
  );
}

function Chevron({ flip = false }: { flip?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" style={flip ? { transform: "scaleX(-1)" } : undefined}>
      <path d="M9 5l7 7-7 7" />
    </svg>
  );
}
