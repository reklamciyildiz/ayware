"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/Button";
import { CrystalDisc, NumberLine, PortionBar, Stacked } from "@/components/fractions/Crystal";
import { Lives } from "@/components/game/Board";
import { TopBar } from "@/components/game/GameParts";
import { BulbIcon } from "@/components/icons";
import { cmp, type Fraction } from "@/lib/fractions/content";
import {
  advance,
  allParts,
  answer,
  build,
  currentTask,
  hint,
  litCount,
  MODES,
  placeOf,
  submit,
  TASKS_PER_MODE,
  toggle,
  type FractionRun,
  type Task,
} from "@/lib/fractions/engine";
import { CRYSTAL, fractionsStore } from "@/lib/fractions/store";
import { t, type MessageKey } from "@/lib/i18n";
import { livesLeft } from "@/lib/endless";
import { buzz, sounds } from "@/lib/sound";

/** How long a solved task stays, with its explanation, before the next one. */
const NEXT_AFTER = 1600;

/**
 * One task at a time, as the Kotlin app's crystal screen: the task's name and question in a panel, the crystal, the
 * bridge, the two bars or the choices, check. No clock. Every move is saved, so leaving keeps the place.
 */
export default function FractionsPlayPage() {
  const router = useRouter();
  const [run, setRun] = useState<FractionRun | null>(null);
  const [feedback, setFeedback] = useState<"right" | "wrong" | "hint" | null>(null);
  const [done, setDone] = useState(false);
  const runRef = useRef<FractionRun | null>(null);

  useEffect(() => {
    const saved = fractionsStore.readRun();
    if (!saved) {
      router.replace("/games/fractions");
      return;
    }
    runRef.current = saved;
    setRun(saved);
    if (saved.solved) setFeedback("right");
  }, [router]);

  const update = (next: FractionRun) => {
    runRef.current = next;
    setRun(next);
    fractionsStore.saveRun(next);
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
        fractionsStore.finish(after);
        setDone(true);
        window.setTimeout(() => router.replace("/games/fractions/result"), 1100);
      } else fractionsStore.saveRun(after);
    }, NEXT_AFTER);
    return () => window.clearTimeout(timer);
  }, [solved, router]);

  const task = useMemo(() => (run ? currentTask(run) : null), [run]);
  if (!run) return <main className="crystal world min-h-dvh" />;

  /** A move that changes what is on screen; a wrong message goes once the child tries again. */
  const move = (after: FractionRun) => {
    if (after === run) return;
    sounds.unlock();
    if (feedback === "wrong") setFeedback(null);
    update(after);
  };
  const judged = (after: FractionRun) => {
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
      // An endless run ends on the wrong answer that took its last life.
      runRef.current = after;
      setRun(after);
      fractionsStore.finish(after);
      setDone(true);
      window.setTimeout(() => router.replace("/games/fractions/result"), 1100);
      return;
    }
    update(after);
  };

  return (
    <main className="crystal world flex min-h-dvh flex-col">
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col gap-3 px-3.5 pb-8">
        <TopBar
          title={t("fractions.name")}
          back="/games/fractions"
          right={
            run.endless ? (
              <span className="flex shrink-0 items-center gap-2">
                <span className="text-sm font-black text-gold tabular-nums">{t("endless.count", { n: run.index })}</span>
                <Lives left={livesLeft(run.errors)} size={18} />
              </span>
            ) : (
              <span className="shrink-0 text-sm font-black text-gold tabular-nums">{t("fractions.task", { n: Math.min(TASKS_PER_MODE, run.index + 1), total: TASKS_PER_MODE })}</span>
            )
          }
        />
        {!run.endless && (
          <span className="h-2.5 overflow-hidden rounded-full bg-[#22365e]">
            <span className="block h-full rounded-full bg-gold transition-[width]" style={{ width: `${(run.index / TASKS_PER_MODE) * 100}%` }} />
          </span>
        )}

        {task && (
          <section key={run.index} className="anim-fade flex flex-col items-center gap-4 rounded-3xl border border-line bg-card p-4 text-center">
            <div>
              <p className="text-sm font-black text-gold">{t(`fractions.mode.${task.mode}` as MessageKey)}</p>
              <h2 className="mt-1 text-lg leading-snug font-black">{t(`fractions.ask.${task.ask}` as MessageKey, task.vars)}</h2>
            </div>

            {task.mode === "fill" && (
              <>
                {/* One crystal per whole: an improper fraction runs on into the next. */}
                <div className="flex w-full flex-wrap justify-center gap-3">
                  {Array.from({ length: task.wholes }, (_, w) => (
                    <CrystalDisc
                      key={w}
                      parts={task.parts}
                      lit={(i) => (run.lit & (1 << (w * task.parts + i))) !== 0}
                      onToggle={(i) => move(toggle(run, w * task.parts + i))}
                      disabled={run.solved}
                      className={`${task.wholes === 1 ? "size-56.5" : task.wholes === 2 ? "size-37.5" : "size-26"} max-w-full touch-manipulation select-none`}
                    />
                  ))}
                </div>
                <p className="font-bold text-ink-soft tabular-nums">{t("fractions.lit", { n: litCount(run.lit) })}</p>
              </>
            )}

            {task.mode === "bridge" && (
              <>
                <div className="flex w-full flex-col gap-2">
                  {Array.from({ length: task.wholes }, (_, w) => (
                    <PortionBar key={w} parts={task.parts} filled={Math.min(task.parts, Math.max(0, run.built - w * task.parts))} className="w-full" />
                  ))}
                </div>
                <p className="font-bold text-ink-soft tabular-nums">{t("fractions.built", { n: run.built, piece: task.piece })}</p>
                <div className="flex w-full gap-2">
                  <Button kind="quiet" size="md" className="flex-1" disabled={run.solved || run.built === 0} onClick={() => move(build(run, -1))}>
                    {t("fractions.remove")}
                  </Button>
                  <Button kind="quiet" size="md" className="flex-1" disabled={run.solved || run.built === allParts(task)} onClick={() => move(build(run, 1))}>
                    {t("fractions.add", { piece: task.piece })}
                  </Button>
                </div>
              </>
            )}

            {task.mode === "compare" && task.rival && (
              <>
                <div className="grid w-full grid-cols-2 gap-3">
                  {[
                    { a: task.target, tint: CRYSTAL.teal },
                    { a: task.rival, tint: CRYSTAL.violet },
                  ].map(({ a, tint }, i) => (
                    <div key={i} className="flex flex-col items-center gap-2">
                      <Stacked value={a.label} className={`${a.label.length > 7 ? "text-xl" : "text-3xl"} font-black`} />
                      {task.bars && <Bars value={a.value} tint={tint} />}
                      {!task.bars && <span className="h-1.5 w-10 rounded-full" style={{ background: tint }} />}
                    </div>
                  ))}
                </div>
                {!task.bars && run.solved && <NumberLine a={task.target.value.n / task.target.value.d} b={task.rival.value.n / task.rival.value.d} className="anim-fade w-full" />}
              </>
            )}

            {task.mode === "portal" && (
              <div className="flex w-full flex-col items-center gap-2">
                {task.show ? (
                  <PortionBar parts={task.show.parts} filled={task.show.filled} className="w-full" />
                ) : (
                  BIG.has(task.ask) && <Stacked value={String(task.vars.e ?? task.vars.x)} className={`${String(task.vars.e ?? task.vars.x).length > 9 ? "text-2xl" : "text-4xl"} font-black`} />
                )}
              </div>
            )}

            {(task.mode === "compare" || task.mode === "portal") && (
              <div className={`grid w-full gap-2 ${task.choices.length === 3 ? "grid-cols-3" : "grid-cols-2"}`}>
                {task.choices.map((choice) => {
                  const picked = run.chosen === choice;
                  const wrong = picked && feedback === "wrong";
                  return (
                    <button
                      key={choice}
                      type="button"
                      disabled={run.solved}
                      onClick={() => judged(answer(run, choice))}
                      className="press flex min-h-16.25 items-center justify-center rounded-[17px] px-2 py-2 text-2xl font-black"
                      style={{
                        background: picked ? (wrong ? "#72425a" : "#316da0") : "#203e72",
                        border: `${picked ? 2 : 1}px solid ${picked ? CRYSTAL.gold : `${CRYSTAL.teal}55`}`,
                      }}
                    >
                      {task.mode === "compare" ? (
                        <span className="text-lg">{t(`fractions.side.${choice}` as MessageKey)}</span>
                      ) : (
                        <Stacked value={choice} className={choice.length > 9 ? "text-lg" : choice.length > 6 ? "text-xl" : undefined} />
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            {(task.mode === "fill" || task.mode === "bridge") && !run.solved && (
              <Button className="w-full" disabled={task.mode === "fill" ? run.lit === 0 : run.built === 0} onClick={() => judged(submit(run))}>
                {t("fractions.check")}
              </Button>
            )}
          </section>
        )}

        {task && feedback === "right" && (
          <div className="anim-fade rounded-2xl border border-line bg-[#156c65] p-4">
            <p className="font-black text-gold">{t("fractions.right")}</p>
            <p className="mt-1 text-sm font-bold">{explanation(task)}</p>
            <p className="mt-1 text-sm">{t(`fractions.way.${task.way}` as MessageKey)}</p>
          </div>
        )}
        {task && feedback === "wrong" && (
          <p className="anim-fade rounded-2xl border border-line bg-[#72425a] p-4 text-sm font-bold">{t(`fractions.wrong.${task.mode}` as MessageKey)}</p>
        )}
        {task && feedback === "hint" && (
          <p className="anim-fade rounded-2xl border border-line bg-[#156c65] p-4 text-sm font-bold">
            {t(`fractions.way.${task.way}` as MessageKey)}
          </p>
        )}

        {task && !run.solved && !run.usedHint && (
          <button
            type="button"
            onClick={() => {
              update(hint(run));
              setFeedback("hint");
            }}
            className="press flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-[#64ecf4] font-bold"
          >
            <BulbIcon size={20} />
            {t("play.hint")}
          </button>
        )}

        {done && <p className="anim-pop mt-2 text-center text-3xl font-bold text-gold">{run.endless ? t("endless.over") : placeOf(run) === MODES.length - 1 ? t("fractions.done") : t("fractions.placeDone")}</p>}
      </div>
    </main>
  );
}

/** Portal questions whose amount is shown big over the choices (the others say it in words or show a bar). */
const BIG = new Set(["same", "mixed", "improper", "decimal", "percent", "fraction", "calc", "places", "value"]);

/** A comparison's sides as bars: one bar per whole, its parts the denominator's. */
function Bars({ value, tint }: { value: Fraction; tint: string }) {
  const wholes = Math.max(1, Math.ceil(value.n / value.d));
  return (
    <div className="flex w-full flex-col gap-1">
      {Array.from({ length: wholes }, (_, w) => (
        <PortionBar key={w} parts={value.d} filled={Math.min(value.d, Math.max(0, value.n - w * value.d))} tint={tint} className="w-full" />
      ))}
    </div>
  );
}

/** The worked line under "Doğru!". */
function explanation(task: Task): string {
  if (task.mode === "fill" || task.mode === "bridge") return t("fractions.explain.count", { x: task.target.label, n: task.need, piece: task.piece });
  if (task.mode === "compare") {
    const c = cmp(task.target.value, task.rival!.value);
    return t("fractions.explain.compare", { a: task.target.label, b: task.rival!.label, sign: c > 0 ? ">" : c < 0 ? "<" : "=" });
  }
  return task.solution;
}
