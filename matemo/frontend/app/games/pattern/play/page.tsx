"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/Button";
import { Lives } from "@/components/game/Board";
import { TopBar } from "@/components/game/GameParts";
import { BulbIcon } from "@/components/icons";
import { ChapterStrip } from "@/components/pattern/ChapterStrip";
import { Rune, RuneSlot } from "@/components/pattern/Rune";
import { t, type MessageKey } from "@/lib/i18n";
import {
  advance,
  choose,
  clear,
  currentTask,
  hint,
  lapIndex,
  ready,
  submit,
  TASKS_PER_WORLD,
  undo,
  WORLDS,
  type PatternRun,
} from "@/lib/pattern/engine";
import { FOREST, patternStore, say } from "@/lib/pattern/store";
import { livesLeft } from "@/lib/endless";
import { buzz, sounds } from "@/lib/sound";

/** How long a solved task stays, with its rule, before the next one (the Kotlin app waits 0.9 s; the rule needs reading). */
const NEXT_AFTER = 1600;
const STONE = "w-full min-w-0";

/**
 * The row's columns: up to six stones in one line, a longer row (up to eight stones and three places) in two even
 * lines, so the whole pattern and its empty places show without scrolling sideways (user, 6 December 2026).
 */
const rowColumns = (stones: number) => (stones <= 6 ? stones : Math.ceil(stones / 2));

/**
 * One task at a time, as the Kotlin app's forest screen: the worlds on top (a round lights only its own world, Selim,
 * 7 December 2026; the endless round walks the road), a panel with the task's name, the row of
 * stones, the choices, check. No clock. Every move is saved, so leaving keeps the place.
 */
export default function PatternPlayPage() {
  const router = useRouter();
  const [run, setRun] = useState<PatternRun | null>(null);
  const [feedback, setFeedback] = useState<"right" | "wrong" | "hint" | null>(null);
  const [done, setDone] = useState(false);
  const runRef = useRef<PatternRun | null>(null);

  useEffect(() => {
    const saved = patternStore.readRun();
    if (!saved) {
      router.replace("/games/pattern");
      return;
    }
    runRef.current = saved;
    setRun(saved);
    if (saved.solved) setFeedback("right");
  }, [router]);

  const update = (next: PatternRun) => {
    runRef.current = next;
    setRun(next);
    patternStore.saveRun(next);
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
        patternStore.finish(after);
        setDone(true);
        window.setTimeout(() => router.replace("/games/pattern/result"), 1100);
      } else patternStore.saveRun(after);
    }, NEXT_AFTER);
    return () => window.clearTimeout(timer);
  }, [solved, router]);

  const task = useMemo(() => (run ? currentTask(run) : null), [run]);
  if (!run) return <main className="forest world min-h-dvh" />;

  /** An endless run ends on the wrong check that took its last life. */
  const end = (after: PatternRun) => {
    patternStore.finish(after);
    setDone(true);
    window.setTimeout(() => router.replace("/games/pattern/result"), 1100);
  };

  const pickAt = (index: number) => {
    const after = choose(run, index);
    if (after === run) return;
    sounds.unlock();
    if (feedback === "wrong") setFeedback(null);
    update(after);
  };
  const check = () => {
    const after = submit(run);
    if (after === run) return;
    if (after.solved) {
      sounds.correct();
      setFeedback("right");
    } else {
      sounds.wrong();
      buzz(60);
      setFeedback("wrong");
    }
    if (after.completed) {
      runRef.current = after;
      setRun(after);
      end(after);
      return;
    }
    update(after);
  };

  const builds = task?.mechanic === "order" || task?.mechanic === "create";
  const chosenOption = task && run.picked >= 0 && !builds && task.mechanic !== "rule" && task.mechanic !== "spot" ? task.options[run.picked] : null;

  return (
    <main className="forest world flex min-h-dvh flex-col">
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col gap-3 px-3.5 pb-8">
        <TopBar
          title={t("pattern.name")}
          back="/games/pattern"
          right={
            run.endless ? (
              <span className="flex shrink-0 items-center gap-2">
                <span className="text-sm font-black text-gold tabular-nums">{t("endless.count", { n: run.index })}</span>
                <Lives left={livesLeft(run.errors)} size={18} />
              </span>
            ) : (
              <span className="shrink-0 text-sm font-black text-gold tabular-nums">{t("pattern.task", { n: Math.min(TASKS_PER_WORLD, run.index + 1), total: TASKS_PER_WORLD })}</span>
            )
          }
        />
        {!run.endless && (
          <span className="h-2.5 overflow-hidden rounded-full bg-[#2e6777]">
            <span className="block h-full rounded-full bg-gold transition-[width]" style={{ width: `${(run.index / TASKS_PER_WORLD) * 100}%` }} />
          </span>
        )}
        <ChapterStrip index={lapIndex(run)} world={run.endless ? undefined : (run.world ?? 0)} />

        {task && (
          <section key={run.index} className="anim-fade flex flex-col items-center gap-3 rounded-[23px] border border-line bg-card p-4 text-center">
            <p className="text-sm font-black text-gold">{t(`pattern.world.${task.world}` as MessageKey)}</p>
            <h2 className="-mt-2 text-xl font-black">{t(`pattern.mechanic.${task.mechanic}` as MessageKey)}</h2>
            <p className="-mt-1 text-ink-soft">
              {say(task.ask)}
            </p>

            {/* The row of stones; empty places glow. */}
            <div className="w-full py-1.5">
              <div
                className="grid justify-center gap-1.5"
                style={{
                  gridTemplateColumns: `repeat(${rowColumns(task.shown.length + (task.mechanic === "complete" ? 1 : 0) + (builds ? 3 : 0))}, minmax(0, 4rem))`,
                }}
              >
                {task.shown.map((stone, position) => {
                  if (position === task.missingIndex) {
                    return chosenOption ? (
                      <Rune key={position} tile={chosenOption} selected className={STONE} />
                    ) : (
                      <RuneSlot key={position} className={STONE} />
                    );
                  }
                  if (task.mechanic === "spot") {
                    const isPicked = run.picked === position;
                    return (
                      <button
                        key={position}
                        type="button"
                        disabled={run.solved}
                        onClick={() => pickAt(position)}
                        className={`press ${STONE}`}
                      >
                        <Rune tile={stone} selected={isPicked} wrong={isPicked && feedback === "wrong"} className="w-full" />
                      </button>
                    );
                  }
                  return <Rune key={position} tile={stone} className={STONE} />;
                })}
                {task.mechanic === "complete" &&
                  (chosenOption ? <Rune tile={chosenOption} selected className={STONE} /> : <RuneSlot className={STONE} />)}
                {builds &&
                  [0, 1, 2].map((i) => {
                    const option = run.selected[i] !== undefined ? task.options[run.selected[i]] : null;
                    return option ? (
                      <Rune key={`s${i}`} tile={option} selected className={STONE} />
                    ) : (
                      <RuneSlot key={`s${i}`} text={String(i + 1)} className={STONE} />
                    );
                  })}
              </div>
            </div>

            {task.mechanic === "rule" && task.ruleChoices.length > 0 ? (
              <div className="flex w-full flex-col gap-2">
                {task.ruleChoices.map((choice, i) => {
                  const isPicked = run.picked === i;
                  return (
                    <button
                      key={i}
                      type="button"
                      disabled={run.solved}
                      onClick={() => pickAt(i)}
                      className="press flex min-h-12 items-center gap-3 rounded-[14px] px-3.5 py-2.5 text-left font-bold"
                      style={{
                        background: isPicked ? "#367a8a" : "#1d4c69",
                        border: `${isPicked ? 2 : 1}px solid ${isPicked ? FOREST.gold : `${FOREST.jade}73`}`,
                      }}
                    >
                      <span className="text-xl font-black text-gold">{"ABCD"[i]}</span>
                      {say(choice)}
                    </button>
                  );
                })}
              </div>
            ) : task.mechanic !== "spot" ? (
              <div className="grid w-full grid-cols-3 gap-2">
                {task.options.map((option, i) => {
                  const isPicked = builds ? run.selected.includes(i) : run.picked === i;
                  const used = task.mechanic === "order" && run.selected.includes(i);
                  return (
                    <button
                      key={i}
                      type="button"
                      disabled={run.solved || used}
                      onClick={() => pickAt(i)}
                      className="press disabled:opacity-60"
                    >
                      <Rune tile={option} selected={isPicked} label className="w-full" />
                    </button>
                  );
                })}
              </div>
            ) : null}

            {!run.solved && (
              <div className="flex w-full flex-col gap-2">
                {(run.selected.length > 0 || run.picked >= 0) && (
                  <div className="flex gap-2">
                    {run.selected.length > 0 && (
                      <Button kind="quiet" size="md" className="flex-1" onClick={() => update(undo(run))}>
                        {t("pattern.undo")}
                      </Button>
                    )}
                    <Button kind="quiet" size="md" className="flex-1" onClick={() => update(clear(run))}>
                      {t("pattern.clear")}
                    </Button>
                  </div>
                )}
                <Button disabled={!ready(run)} onClick={check}>
                  {t("pattern.check")}
                </Button>
              </div>
            )}
          </section>
        )}

        {task && feedback === "right" && (
          <div className="anim-fade rounded-2xl border border-line bg-[#156a66] p-4">
            <p className="font-black text-gold">{t("pattern.right")}</p>
            <p className="mt-1 text-sm">
              {task.explanation.map((part) => (part.key === "explain.rule" ? t("pattern.explain.rule", { rule: say(task.rule) }) : say(part))).join(" ")}
            </p>
          </div>
        )}
        {task && feedback === "wrong" && (
          <p className="anim-fade rounded-2xl border border-line bg-[#784766] p-4 text-sm font-bold">
            {t(`pattern.wrong.${task.world}` as MessageKey)}
          </p>
        )}
        {task && feedback === "hint" && (
          <p className="anim-fade rounded-2xl border border-line bg-[#156a66] p-4 text-sm font-bold">
            {task.way ? say(task.way) : t(`pattern.hint.${task.world}` as MessageKey)}
          </p>
        )}

        {task && !run.solved && !run.usedHint && (
          <button
            type="button"
            onClick={() => {
              update(hint(run));
              setFeedback("hint");
            }}
            className="press flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-[#69e5c6] font-bold"
          >
            <BulbIcon size={20} />
            {t("play.hint")}
          </button>
        )}

        {done && <p className="anim-pop mt-2 text-center text-3xl font-bold text-gold">{run.endless ? t("endless.over") : (run.world ?? 0) === WORLDS.length - 1 ? t("pattern.done") : t("pattern.worldDone")}</p>}
      </div>
    </main>
  );
}
