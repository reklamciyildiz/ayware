"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/Button";
import { BulbIcon, PauseIcon, ShieldIcon } from "@/components/icons";
import { Dialog } from "@/components/Sheet";
import { Arena, type Meteors } from "@/components/space/Arena";
import { TaskBoard } from "@/components/space/TaskBoard";
import { t } from "@/lib/i18n";
import { useBackLayer } from "@/lib/back-layers";
import { goBack } from "@/lib/nav";
import { sounds } from "@/lib/sound";
import { currentTask, hint, MAX_SHIELDS, planetById, shoot, STAGES, type SpaceRun } from "@/lib/space/engine";
import { spaceStore } from "@/lib/space/store";
import { planetName, say, sayLabel, tierName } from "@/lib/space/text";

/** The question line's size: a short sum large, a long equation smaller, on one line. */
function showSize(text: string): string {
  if (text.length <= 13) return "text-[2.2rem]";
  if (text.length <= 20) return "text-[1.7rem]";
  if (text.length <= 30) return "text-[1.35rem]";
  return "text-lg";
}

type Phase = "ready" | "playing" | "paused" | "done";

/**
 * One tour: 15 questions on top, the arena under them. The run is saved after every hit, so leaving (or the app being
 * closed) keeps the place; the map offers to continue. A finished tour goes to the result page (its own address).
 */
export default function SpacePlayPage() {
  const router = useRouter();
  const [run, setRun] = useState<SpaceRun | null>(null);
  const [phase, setPhase] = useState<Phase>("ready");
  // The phone's back pauses a running round, as the pause button does; the pause dialog takes the next one.
  useBackLayer(() => setPhase("paused"), phase === "playing");
  const runRef = useRef<SpaceRun | null>(null);

  useEffect(() => {
    const saved = spaceStore.readRun();
    if (!saved) {
      router.replace("/games/space");
      return;
    }
    runRef.current = saved;
    setRun(saved);
  }, [router]);

  // The app going to the background pauses the game.
  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === "hidden") setPhase((p) => (p === "playing" ? "paused" : p));
    };
    document.addEventListener("visibilitychange", onHide);
    return () => document.removeEventListener("visibilitychange", onHide);
  }, []);

  const update = (next: SpaceRun) => {
    runRef.current = next;
    setRun(next);
  };

  const onHit = useCallback(
    (index: number) => {
      const before = runRef.current;
      if (!before) return;
      const next = shoot(before, index);
      if (next === before) return;
      if (next.stage > before.stage) sounds.correct();
      else sounds.wrong();
      update(next);
      if (next.completed) {
        sounds.victory();
        spaceStore.finish(next);
        setPhase("done");
        window.setTimeout(() => router.replace("/games/space/result"), 1100);
      } else spaceStore.saveRun(next);
    },
    [router],
  );

  const task = useMemo(() => (run ? currentTask(run) : null), [run]);
  const meteors = useMemo<Meteors | null>(
    () =>
      task && {
        labels: task.options.map(sayLabel),
        right: task.right,
        question: [task.ask ? say(task.ask) : "", task.show ?? ""].filter(Boolean).join(" "),
      },
    [task],
  );
  if (!run || !task || !meteors) return <main className="space world min-h-dvh" />;

  const showHint = () => {
    const next = hint(run);
    if (next === run) return;
    update(next);
    spaceStore.saveRun(next);
  };

  const hintText = say(task.way);
  // Words alone are the question: said larger than over a sum or a board.
  const askOnly = !task.show && !task.board;

  return (
    <main className="space world flex h-dvh flex-col overflow-hidden">
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col overflow-hidden">
        <header className="pt-safe-2 flex items-center gap-3 px-4 pb-2">
          <button
            type="button"
            onClick={() => setPhase("paused")}
            aria-label={t("play.pause")}
            className="press -ml-1 flex size-11 items-center justify-center rounded-xl bg-card"
          >
            <PauseIcon size={22} />
          </button>
          {run.endless ? (
            <div className="flex flex-1 flex-col">
              <span className="text-lg leading-tight font-black tabular-nums">{t("space.endless.count", { n: run.stage })}</span>
              <span className="flex justify-between text-xs font-bold text-ink-soft">
                <span>{`${tierName(run.tier)} · ${planetName(run.planet)}`}</span>
                {run.combo >= 3 && <span className="text-gold">{t("play.combo", { n: run.combo })}</span>}
              </span>
            </div>
          ) : (
            <div className="flex flex-1 flex-col gap-1">
              <div className="flex gap-0.75" aria-label={`${run.stage}/${STAGES}`}>
                {Array.from({ length: STAGES }, (_, i) => (
                  <span key={i} className={`h-2 flex-1 rounded-full ${i < run.stage ? "bg-gold" : "bg-white/12"}`} />
                ))}
              </div>
              <div className="flex justify-between text-xs font-bold text-ink-soft">
                <span>{`${run.stage}/${STAGES}`}</span>
                {run.combo >= 3 && <span className="text-gold">{t("play.combo", { n: run.combo })}</span>}
              </div>
            </div>
          )}
          <div className="flex" aria-label={`${run.shields}/${MAX_SHIELDS}`}>
            {Array.from({ length: MAX_SHIELDS }, (_, i) => (
              <ShieldIcon key={i} size={22} on={i < run.shields} />
            ))}
          </div>
        </header>

        {/* The question, written large; the hint under it once asked for. */}
        <section className="mx-3 mb-2 flex items-center gap-3 rounded-xl bg-tone px-3 py-2">
          <div className="min-w-0 flex-1">
            <div key={run.stage} className="anim-pop">
              {task.ask && (
                <p className={askOnly ? "text-lg leading-snug font-black" : task.show ? "text-sm font-bold text-ink-soft" : "text-base leading-snug font-bold"}>
                  {say(task.ask)}
                </p>
              )}
              {task.show && <p className={`${showSize(task.show)} leading-tight font-black tabular-nums`}>{task.show}</p>}
              {task.board && <TaskBoard board={task.board} />}
            </div>
            {run.hintVisible && <p className="anim-fade text-sm text-[#69e9dc]">{hintText}</p>}
          </div>
          <button
            type="button"
            onClick={showHint}
            disabled={run.hintVisible || phase !== "playing"}
            aria-label={t("play.hint")}
            className="press flex size-12 shrink-0 items-center justify-center rounded-xl border border-[#69e9dc] text-ink disabled:opacity-40"
          >
            <BulbIcon size={24} />
          </button>
        </section>

        <div
          className="relative mx-3 flex-1 overflow-hidden rounded-[23px] border-2"
          style={{ borderColor: planetById(run.planet)?.color, marginBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}
        >
          <Arena run={run} meteors={meteors} paused={phase !== "playing"} onHit={onHit} />

          {phase === "ready" && (
            <div className="anim-fade absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[#070d2c]/80 px-8 text-center">
              <p className="text-3xl font-black text-gold">{t("space.ready")}</p>
              <p className="text-ink-soft">{t("space.how")}</p>
              <p className="hidden text-sm text-ink-soft sm:block">{t("space.howKeys")}</p>
              <Button
                className="mt-3 w-48"
                onClick={() => {
                  sounds.unlock();
                  setPhase("playing");
                }}
              >
                {run.stage > 0 ? t("play.continue") : t("space.launch")}
              </Button>
            </div>
          )}

          {phase === "done" && (
            <div className="anim-fade absolute inset-0 flex items-center justify-center bg-[#070d2c]/60">
              <p className="anim-pop text-3xl font-bold text-gold">{run.endless ? t("space.endless.over") : t("space.done")}</p>
            </div>
          )}
        </div>
      </div>

      <Dialog
        open={phase === "paused"}
        onClose={() => setPhase("playing")}
        title={t("play.paused")}
        actions={
          <>
            <Button onClick={() => setPhase("playing")}>{t("play.continue")}</Button>
            <Button kind="quiet" onClick={() => goBack(router, "/games/space")}>
              {t("play.leave")}
            </Button>
          </>
        }
      >
        {t("play.leaveNote")}
      </Dialog>
    </main>
  );
}
