"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { WAVE_SECONDS, type BalloonQuestion, type BalloonRun } from "@/lib/balloon/engine";
import { formatNumber } from "@/lib/operations/curriculum";
import { t } from "@/lib/i18n";
import { ArenaSky, BALLOON_INK, BALLOON_TINTS, BalloonBurst, BalloonShape } from "./BalloonArt";

/** Where each of the four balloons starts, as parts of the arena (Kotlin: BalloonSkyArena xF / yF). */
const X = [0.035, 0.91, 0.09, 0.87];
const Y = [0.16, 0.19, 0.52, 0.56];
const HEIGHT = 124;

interface Props {
  run: BalloonRun;
  question: BalloonQuestion;
  paused: boolean;
  onChoose: (value: number) => void;
  onEscape: () => void;
}

/** The number's size on the balloon: 27 px up to three characters, smaller for 87.100 or −0,125 to stay inside. */
const balloonFont = (text: string) => (text.length <= 3 ? 27 : text.length === 4 ? 24 : text.length === 5 ? 21 : text.length === 6 ? 18 : 16);

/**
 * The sky the balloons rise through (Kotlin: `BalloonSkyArena`). A wave takes `WAVE_SECONDS` to leave the top; then
 * `onEscape`, and the same question comes back as a new wave (a new key, so the flight starts again from below).
 */
export function SkyArena(props: Props) {
  return (
    <div className="absolute inset-0">
      <ArenaSky realm={props.run.realm} />
      <Wave key={`${props.run.seed}:${props.run.index}:${props.run.wave}`} {...props} />
    </div>
  );
}

function Wave({ run, question, paused, onChoose, onEscape }: Props) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [progress, setProgress] = useState(0);
  const progressRef = useRef(0);
  const escapeRef = useRef(onEscape);
  useLayoutEffect(() => {
    escapeRef.current = onEscape;
  });

  useLayoutEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const measure = () => setSize({ w: box.clientWidth, h: box.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(box);
    return () => observer.disconnect();
  }, []);

  // The flight. A stalled frame counts as 80 ms at most, so a hiccup doesn't steal time (as in the Kotlin app).
  useEffect(() => {
    if (run.resolved || paused || progressRef.current >= 1) return;
    const seconds = WAVE_SECONDS[run.pace];
    let previous = 0;
    let frame = requestAnimationFrame(function step(now) {
      if (previous) {
        const elapsed = Math.min(now - previous, 80);
        progressRef.current = Math.min(1, progressRef.current + elapsed / (seconds * 1000));
        setProgress(progressRef.current);
        if (progressRef.current >= 1) {
          escapeRef.current();
          return;
        }
      }
      previous = now;
      frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [run.resolved, run.pace, paused]);

  const width = Math.min(101, (size.w - 25) / 2);
  const travel = Math.max(0, size.w - width);

  return (
    <div ref={boxRef} className="absolute inset-0 overflow-hidden">
      {size.w > 0 &&
        question.choices.map((value, i) => {
          const wrong = (run.wrongMask & (1 << i)) !== 0;
          const solved = run.resolved && value === question.answer;
          const tint = BALLOON_TINTS[i % BALLOON_TINTS.length];
          const sway = Math.sin((progress * 2.6 + i * 1.6) * Math.PI) * 8;
          const left = Math.min(travel, Math.max(0, travel * X[i] + sway));
          const top = size.h * Y[i] - progress * (size.h * 0.83 + HEIGHT * 0.72);
          return (
            <button
              key={i}
              type="button"
              disabled={wrong || run.resolved || paused}
              onPointerDown={(e) => {
                // Pointer-down, not click: a rising balloon may move out from under the finger before it lifts.
                e.preventDefault();
                onChoose(value);
              }}
              aria-label={t("balloon.balloon", { n: formatNumber(value) })}
              className="absolute top-0 left-0 touch-manipulation"
              style={{ width, height: HEIGHT, transform: `translate(${left}px, ${top}px)` }}
            >
              {wrong || solved ? (
                <BalloonBurst tint={tint} right={solved} />
              ) : (
                <>
                  <BalloonShape tint={tint} />
                  <span
                    className="absolute inset-x-0 top-12.25 -translate-y-1/2 text-center leading-none font-black tabular-nums"
                    style={{ color: BALLOON_INK, fontSize: balloonFont(formatNumber(value)) }}
                  >
                    {formatNumber(value)}
                  </span>
                </>
              )}
              {solved && (
                <svg viewBox="0 0 24 24" className="anim-pop absolute top-12.25 left-1/2 size-11 -translate-1/2" aria-hidden>
                  <path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="#ffd888" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              )}
            </button>
          );
        })}
    </div>
  );
}
