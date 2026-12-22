"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/Button";
import { Lives } from "@/components/game/Board";
import { TopBar } from "@/components/game/GameParts";
import { BulbIcon } from "@/components/icons";
import {
  advance,
  CHAPTERS,
  chapterOf,
  choose,
  currentTask,
  dialValue,
  hint,
  match,
  pickStone,
  TASKS_PER_CHAPTER,
  turn,
  unlock,
  type HuntRun,
  type Task,
} from "@/lib/hunt/engine";
import { HUNT, huntStore, say } from "@/lib/hunt/store";
import { t, type MessageKey } from "@/lib/i18n";
import { livesLeft } from "@/lib/endless";
import { buzz, sounds } from "@/lib/sound";

/** How long a solved task stays, with its explanation, before the next one (the Kotlin app waits 1.45 s). */
const NEXT_AFTER = 1450;

/**
 * One task at a time, as the Kotlin app's hunt screen: the chapter and the task in one panel, the puzzle in the next,
 * hint below. No clock. Every right move is saved, so leaving keeps the place, even halfway through a task.
 */
export default function HuntPlayPage() {
  const router = useRouter();
  const [run, setRun] = useState<HuntRun | null>(null);
  const [feedback, setFeedback] = useState<"right" | "wrong" | "hint" | null>(null);
  const [done, setDone] = useState(false);
  const runRef = useRef<HuntRun | null>(null);

  useEffect(() => {
    const saved = huntStore.readRun();
    if (!saved) {
      router.replace("/games/hunt");
      return;
    }
    runRef.current = saved;
    setRun(saved);
    if (saved.solved) setFeedback("right");
  }, [router]);

  const update = (next: HuntRun) => {
    runRef.current = next;
    setRun(next);
    huntStore.saveRun(next);
  };

  const solved = run?.solved ?? false;
  useEffect(() => {
    if (!solved) return;
    const timer = window.setTimeout(() => {
      const before = runRef.current;
      if (!before) return;
      const after = advance(before);
      runRef.current = after;
      setRun(after);
      setFeedback(null);
      window.scrollTo({ top: 0 });
      if (after.completed) {
        sounds.victory();
        huntStore.finish(after);
        setDone(true);
        window.setTimeout(() => router.replace("/games/hunt/result"), 1100);
      } else huntStore.saveRun(after);
    }, NEXT_AFTER);
    return () => window.clearTimeout(timer);
  }, [solved, router]);

  const task = useMemo(() => (run ? currentTask(run) : null), [run]);
  if (!run) return <main className="hunt world min-h-dvh" />;

  /** A move: right, wrong, or the last right one that solves the task. */
  const act = (after: HuntRun) => {
    if (after === run) return;
    sounds.unlock();
    if (after.solved) {
      sounds.correct();
      setFeedback("right");
    } else if (after.errors > run.errors) {
      sounds.wrong();
      buzz(60);
      setFeedback("wrong");
    } else {
      // A right step of a longer task chimes; turning the dial does not.
      if (after.steps.length > run.steps.length) sounds.correct();
      if (feedback === "wrong") setFeedback(null);
    }
    if (after.completed) {
      // An endless run ends on the wrong move that took its last life.
      runRef.current = after;
      setRun(after);
      huntStore.finish(after);
      setDone(true);
      window.setTimeout(() => router.replace("/games/hunt/result"), 1100);
      return;
    }
    update(after);
  };
  const chapter = chapterOf(run);

  return (
    <main className="hunt world flex min-h-dvh flex-col">
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col gap-3 px-3.5 pb-8">
        <TopBar
          title={t("hunt.name")}
          back="/games/hunt"
          right={
            run.endless ? (
              <span className="flex shrink-0 items-center gap-2">
                <span className="text-sm font-black text-gold tabular-nums">{t("endless.count", { n: run.index })}</span>
                <Lives left={livesLeft(run.errors)} size={18} />
              </span>
            ) : (
              <span className="shrink-0 text-sm font-black text-gold tabular-nums">{t("hunt.task", { n: Math.min(TASKS_PER_CHAPTER, run.index + 1), total: TASKS_PER_CHAPTER })}</span>
            )
          }
        />
        {!run.endless && (
          <span className="h-2.5 overflow-hidden rounded-full bg-[#123f5e]">
            <span className="block h-full rounded-full bg-gold transition-[width]" style={{ width: `${(run.index / TASKS_PER_CHAPTER) * 100}%` }} />
          </span>
        )}

        {task && (
          <>
            <section key={`q${run.index}`} className="anim-fade rounded-[22px] border border-line bg-card p-4">
              <div className="mb-2 grid grid-cols-4 gap-1.5" aria-hidden>
                {Array.from({ length: CHAPTERS }, (_, c) => (
                  <span key={c} className="h-1.5 rounded-full" style={{ background: (run.endless ? c <= chapter : c === chapter) ? HUNT.mint : HUNT.ocean }} />
                ))}
              </div>
              <p className="text-sm font-black text-gold">{t("hunt.chapterOf", { n: chapter + 1, title: t(`hunt.chapter.${chapter}` as MessageKey) })}</p>
              <h2 className="text-xl font-black">{t(`hunt.mechanic.${task.mechanic}` as MessageKey)}</h2>
              <p className="mt-1 text-lg leading-snug font-bold">{say(task.prompt)}</p>
            </section>

            <section key={`p${run.index}`} className="anim-fade flex flex-col gap-2.5 rounded-[22px] border border-line bg-card p-4">
              <Puzzle key={run.index} task={task} run={run} onMove={act} />
            </section>
          </>
        )}

        {task && feedback === "right" && (
          <div className="anim-fade rounded-2xl border border-line bg-[#17765e] p-4">
            <p className="font-black text-gold">{t("hunt.right")}</p>
            <p className="mt-1 text-sm">{say(task.explanation)}</p>
          </div>
        )}
        {task && feedback === "wrong" && <p className="anim-fade rounded-2xl border border-line bg-[#72425a] p-4 text-sm font-bold">{t("hunt.wrong")}</p>}
        {task && feedback === "hint" && <p className="anim-fade rounded-2xl border border-line bg-[#17765e] p-4 text-sm font-bold">{say(task.hint)}</p>}

        {task && !run.solved && !run.usedHint && (
          <button
            type="button"
            onClick={() => {
              update(hint(run));
              setFeedback("hint");
            }}
            className="press flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-[#ffd075] font-bold"
          >
            <BulbIcon size={20} />
            {t("play.hint")}
          </button>
        )}

        {done && <p className="anim-pop mt-2 text-center text-3xl font-bold text-gold">{run.endless ? t("endless.over") : t("hunt.done")}</p>}
      </div>
    </main>
  );
}

/** A stone of the hunt (Kotlin: HuntTile): amber edge; mint when found; dim when spent. */
function Stone({
  children,
  found = false,
  disabled = false,
  onClick,
  className = "",
}: {
  children: React.ReactNode;
  found?: boolean;
  disabled?: boolean;
  onClick?: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`press flex min-h-14.5 items-center justify-center rounded-2xl px-1.5 py-2 text-center text-lg leading-tight font-black tabular-nums ${className}`}
      style={{
        background: found ? HUNT.found : disabled ? HUNT.spent : HUNT.tile,
        border: `${found ? 2 : 1}px solid ${found ? HUNT.mint : `${HUNT.amber}8a`}`,
        color: disabled && !found ? "#9bbeca" : HUNT.cream,
      }}
    >
      {children}
    </button>
  );
}

const Status = ({ children }: { children: React.ReactNode }) => <p className="text-sm font-bold text-[#83efcb] tabular-nums">{children}</p>;

/** Four little slots that fill as the bridge or the portals are done. */
function Track({ done }: { done: number }) {
  return (
    <div className="grid grid-cols-4 gap-1.5" aria-hidden>
      {[0, 1, 2, 3].map((i) => (
        <span
          key={i}
          className="flex h-10 items-center justify-center rounded-xl text-base font-black"
          style={{ background: i < done ? "#147a67" : HUNT.ocean, border: `1px solid ${HUNT.amber}59` }}
        >
          {i < done ? <CheckMark /> : i + 1}
        </span>
      ))}
    </div>
  );
}

const CheckMark = () => (
  <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </svg>
);

function Puzzle({ task, run, onMove }: { task: Task; run: HuntRun; onMove: (after: HuntRun) => void }) {
  const [left, setLeft] = useState<number | null>(null);
  const solved = run.solved;

  if (task.mechanic === "scan") {
    return (
      <>
        <Status>{t("hunt.status.scan", { n: solved ? 4 : run.steps.length })}</Status>
        <div className="grid grid-cols-3 gap-2">
          {task.options.map((n, i) => {
            const found = run.steps.includes(i) || (solved && task.targets.includes(i));
            return (
              <Stone key={i} found={found} disabled={solved || found} onClick={() => onMove(pickStone(run, i))}>
                {n}
              </Stone>
            );
          })}
        </div>
      </>
    );
  }

  if (task.mechanic === "bridge") {
    return (
      <>
        <Status>{t("hunt.status.bridge", { n: solved ? 4 : run.steps.length })}</Status>
        <div className="grid grid-cols-4 gap-1.5">
          {[0, 1, 2, 3].map((slot) => {
            const laid = run.steps[slot];
            return (
              <span
                key={slot}
                className="flex min-h-11 items-center justify-center rounded-xl px-1 text-center text-sm font-black"
                style={{ background: laid !== undefined ? "#147a67" : HUNT.ocean, border: `1px solid ${HUNT.amber}59` }}
              >
                {laid !== undefined ? task.tokens[laid].label : slot + 1}
              </span>
            );
          })}
        </div>
        <div className="grid grid-cols-2 gap-2">
          {task.tokens.map((token, i) => {
            const laid = run.steps.includes(i);
            return (
              <Stone key={i} found={laid} disabled={solved || laid} onClick={() => onMove(pickStone(run, i))}>
                {token.label}
              </Stone>
            );
          })}
        </div>
      </>
    );
  }

  if (task.mechanic === "dial") {
    const value = dialValue(run, task);
    return (
      <>
        <output
          aria-label={t("hunt.dialValue")}
          className="rounded-3xl border-2 py-4 text-center text-5xl font-black tabular-nums"
          style={{ background: "#133e69", borderColor: HUNT.amber }}
        >
          {value}
        </output>
        <div className="flex items-center gap-2">
          <Stone className="w-14 shrink-0 text-2xl" disabled={solved || value <= task.lower} onClick={() => onMove(turn(run, value - 1))}>
            <span aria-label={t("hunt.less")}>−</span>
          </Stone>
          <input
            type="range"
            min={task.lower}
            max={task.upper}
            step={1}
            value={value}
            disabled={solved}
            onChange={(e) => onMove(turn(run, Number(e.target.value)))}
            aria-label={t("hunt.dialValue")}
            className="level h-11 min-w-0 flex-1"
            style={{ "--fill": `${((value - task.lower) / Math.max(1, task.upper - task.lower)) * 100}%`, "--level-on": "#ffd075" } as React.CSSProperties}
          />
          <Stone className="w-14 shrink-0 text-2xl" disabled={solved || value >= task.upper} onClick={() => onMove(turn(run, value + 1))}>
            <span aria-label={t("hunt.more")}>+</span>
          </Stone>
        </div>
        {!solved && <Button onClick={() => onMove(unlock(run))}>{t("hunt.unlock")}</Button>}
      </>
    );
  }

  if (task.mechanic === "pairs") {
    const rights = [...task.pairs].reverse();
    return (
      <>
        <Status>{t("hunt.status.pairs", { n: solved ? 3 : run.steps.length })}</Status>
        <div className="grid grid-cols-2 gap-2.5">
          <div className="flex flex-col gap-2">
            {task.pairs.map((p) => {
              const joined = solved || run.steps.includes(p.id);
              return (
                <Stone key={p.id} found={joined || left === p.id} disabled={joined} onClick={() => setLeft(p.id)}>
                  {p.left}
                </Stone>
              );
            })}
          </div>
          <div className="flex flex-col gap-2">
            {rights.map((p) => {
              const joined = solved || run.steps.includes(p.id);
              return (
                <Stone
                  key={p.id}
                  found={joined}
                  disabled={joined || left === null}
                  onClick={() => {
                    if (left === null) return;
                    const after = match(run, left, p.id);
                    if (after.errors === run.errors) setLeft(null);
                    onMove(after);
                  }}
                >
                  {p.right}
                </Stone>
              );
            })}
          </div>
        </div>
      </>
    );
  }

  if (task.mechanic === "cipher") {
    return (
      <div className="grid grid-cols-2 gap-2">
        {task.choices.map((c) => (
          <Stone key={c} found={solved && c === task.answer} disabled={solved} onClick={() => onMove(choose(run, c))}>
            {task.sign ? t(`hunt.sign.${c}` as MessageKey) : c}
          </Stone>
        ))}
      </div>
    );
  }

  const opened = solved ? 4 : run.steps.length;
  const portal = task.checkpoints[Math.min(3, opened)];
  return (
    <>
      <Status>{t("hunt.status.trail", { n: opened })}</Status>
      <Track done={opened} />
      <p key={opened} className="anim-fade mt-1 text-lg font-bold">
        <span className="text-gold">{t("hunt.portal", { n: Math.min(4, opened + 1) })}</span> · {say(portal.prompt)}
      </p>
      <div className="grid grid-cols-2 gap-2">
        {portal.choices.map((c) => (
          <Stone key={`${opened}-${c}`} disabled={solved} onClick={() => onMove(choose(run, c))}>
            {c}
          </Stone>
        ))}
      </div>
    </>
  );
}
