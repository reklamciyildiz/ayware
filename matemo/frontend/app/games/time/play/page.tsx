"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/Button";
import { Lives } from "@/components/game/Board";
import { TopBar } from "@/components/game/GameParts";
import { BulbIcon } from "@/components/icons";
import { CalendarBoard, ClockControls, ClockFace, RouteBoard, Tile, TrainRail, type Hand } from "@/components/time/TimeParts";
import { t, type MessageKey } from "@/lib/i18n";
import { livesLeft } from "@/lib/endless";
import { buzz, sounds } from "@/lib/sound";
import {
  advance,
  check,
  clock,
  clock12,
  currentTask,
  explanation,
  hint,
  isChoice,
  lapIndex,
  nextDay,
  partOfDay,
  pushEvent,
  ready,
  setCursor,
  setDate,
  setPick,
  STOPS_PER_WORLD,
  undoEvent,
  WORLDS,
  type Task,
  type TimeRun,
} from "@/lib/time/engine";
import { dateName, say, TIME, timeStore } from "@/lib/time/store";

/** How long a solved stop stays, with its explanation, before the next (the Kotlin app moves on by itself too). */
const NEXT_AFTER = 1600;

/**
 * One stop at a time, as the Kotlin app's tower screen: the five worlds on top, the task in one panel with its clock,
 * rail, calendar or plan, "check" under it, the hint below. No clock pressure. Every move is saved.
 */
export default function TimePlayPage() {
  const router = useRouter();
  const [run, setRun] = useState<TimeRun | null>(null);
  const [feedback, setFeedback] = useState<"right" | "wrong" | "hint" | null>(null);
  const [done, setDone] = useState(false);
  const runRef = useRef<TimeRun | null>(null);

  useEffect(() => {
    const saved = timeStore.readRun();
    if (!saved) {
      router.replace("/games/time");
      return;
    }
    runRef.current = saved;
    setRun(saved);
    if (saved.solved) setFeedback("right");
  }, [router]);

  const update = (next: TimeRun) => {
    runRef.current = next;
    setRun(next);
    timeStore.saveRun(next);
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
        timeStore.finish(after);
        setDone(true);
        window.setTimeout(() => router.replace("/games/time/result"), 1100);
      } else timeStore.saveRun(after);
    }, NEXT_AFTER);
    return () => window.clearTimeout(timer);
  }, [solved, router]);

  const task = useMemo(() => (run ? currentTask(run) : null), [run?.seed, run?.index, run?.grade, run?.difficulty, run?.completed]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!run) return <main className="time world min-h-dvh" />;

  /** A move on the board: a tap sounds, and a wrong note goes away. */
  const move = (after: TimeRun) => {
    if (after === run) return;
    sounds.unlock();
    if (feedback === "wrong") setFeedback(null);
    update(after);
  };
  const submit = () => {
    const after = check(run);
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
      // An endless run ends on the wrong check that took its last life.
      runRef.current = after;
      setRun(after);
      timeStore.finish(after);
      setDone(true);
      window.setTimeout(() => router.replace("/games/time/result"), 1100);
      return;
    }
    update(after);
  };
  // A round stays on its own world, also in the moment after its last task (lapIndex would point at the next).
  const world = run.endless ? Math.floor(lapIndex(run) / STOPS_PER_WORLD) : (run.world ?? 0);

  return (
    <main className="time world flex min-h-dvh flex-col">
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col gap-3 px-3.5 pb-8">
        <TopBar
          title={t("time.name")}
          back="/games/time"
          right={
            run.endless ? (
              <span className="flex shrink-0 items-center gap-2">
                <span className="text-sm font-black text-gold tabular-nums">{t("endless.count", { n: run.index })}</span>
                <Lives left={livesLeft(run.errors)} size={18} />
              </span>
            ) : (
              <span className="shrink-0 text-sm font-black text-gold tabular-nums">{t("time.task", { n: Math.min(STOPS_PER_WORLD, run.index + 1), total: STOPS_PER_WORLD })}</span>
            )
          }
        />
        {!run.endless && (
          <span className="h-2.5 overflow-hidden rounded-full bg-[#3a6596]">
            <span className="block h-full rounded-full bg-gold transition-[width]" style={{ width: `${(run.index / STOPS_PER_WORLD) * 100}%` }} />
          </span>
        )}
        <ol className="grid grid-cols-5 gap-1.5">
          {WORLDS.map((w, i) => (
            <li
              key={w}
              aria-current={i === world ? "step" : undefined}
              className="rounded-[11px] px-1 py-1.5 text-center text-[11px] leading-tight font-bold"
              style={{
                background: run.endless && i < world ? "#246c84" : i === world ? "#325d99" : "#152a54",
                border: `1px solid ${(run.endless ? i <= world : i === world) ? TIME.gold : "#48668c"}`,
                color: (run.endless ? i <= world : i === world) ? TIME.white : TIME.soft,
              }}
            >
              {t(`time.world.${w}` as MessageKey)}
            </li>
          ))}
        </ol>

        {task && (
          <section key={run.index} className="anim-fade flex flex-col items-center gap-3 rounded-3xl border border-line bg-card p-4 text-center">
            <p className="text-sm font-black text-gold">{t(`time.world.${task.world}` as MessageKey)}</p>
            <h2 className="text-lg leading-snug font-black">{ask(task)}</h2>
            <Board task={task} run={run} onMove={move} />
            {!run.solved && (
              <Button className="w-full" disabled={!ready(run)} onClick={submit}>
                {t("time.check")}
              </Button>
            )}
          </section>
        )}

        {task && feedback === "right" && (
          <div className="anim-fade rounded-2xl border p-4" style={{ background: TIME.right, borderColor: TIME.ice }}>
            <p className="font-black text-gold">{t("time.right")}</p>
            <p className="mt-1 text-sm">{say(explanation(task))}</p>
          </div>
        )}
        {task && feedback === "wrong" && (
          <p className="anim-fade rounded-2xl border p-4 text-sm font-bold" style={{ background: "#694568", borderColor: TIME.lilac }}>
            {t("time.wrong")} {way(task)}
          </p>
        )}
        {task && feedback === "hint" && (
          <p className="anim-fade rounded-2xl border p-4 text-sm font-bold" style={{ background: "#136a6b", borderColor: TIME.ice }}>
            {way(task)}
          </p>
        )}

        {task && !run.solved && !run.usedHint && (
          <button
            type="button"
            onClick={() => {
              update(hint(run));
              setFeedback("hint");
            }}
            className="press flex min-h-12 items-center justify-center gap-2 rounded-2xl border font-bold"
            style={{ borderColor: TIME.ice }}
          >
            <BulbIcon size={20} />
            {t("play.hint")}
          </button>
        )}

        {done && <p className="anim-pop mt-2 text-center text-3xl font-bold text-gold">{run.endless ? t("endless.over") : t("time.done")}</p>}
      </div>
    </main>
  );
}

/** What helps: the grade's own hint, or the world's. */
const way = (task: Task) => (task.way ? say(task.way) : t(`time.hint.${task.world}` as MessageKey));

/** The clock's reading under it: the dial alone ("3:05") when morning and afternoon don't count. */
const reading = (task: Task, minute: number) => (task.twelve ? clock12(minute) : clock(minute));

function ask(task: Task): string {
  if (task.ask) return say(task.ask);
  if (task.world === "clock") return t("time.ask.clock", { time: clock(task.answer) });
  if (task.world === "train") return t("time.ask.train", { start: clock(task.start), n: task.elapsed });
  if (task.world === "calendar") return t("time.ask.calendar", { date: dateName(task.firstDate), n: task.days });
  return t(`time.ask.${task.world}` as MessageKey);
}

function Board({ task, run, onMove }: { task: Task; run: TimeRun; onMove: (after: TimeRun) => void }) {
  const [hand, setHand] = useState<Hand>("minute");
  const off = run.solved;

  if (task.world === "clock") {
    return (
      <>
        {task.ask ? (
          task.target && <p className="text-2xl font-black text-gold tabular-nums">{say(task.target)}</p>
        ) : (
          <p className="text-2xl font-black text-gold tabular-nums">{t("time.target", { time: clock(task.answer) })}</p>
        )}
        <div className="grid w-full grid-cols-2 gap-2">
          <Tile chosen={hand === "hour"} disabled={off} onClick={() => setHand("hour")}>
            {t("time.hourHand")}
          </Tile>
          <Tile chosen={hand === "minute"} disabled={off} onClick={() => setHand("minute")}>
            {t("time.minuteHand")}
          </Tile>
        </div>
        <p className="text-xs text-ink-soft">{t("time.hand")}</p>
        <ClockFace time={run.cursor} hand={hand} step={task.step} roman={task.roman} onHand={setHand} onChange={off ? undefined : (m) => onMove(setCursor(run, m))} />
        <p className="text-xl font-black tabular-nums" style={{ color: TIME.ice }}>
          {t("time.now", { time: reading(task, run.cursor) })}
        </p>
        <ClockControls minute={run.cursor} step={task.step} twelve={task.twelve} disabled={off} onChange={(m) => onMove(setCursor(run, m))} />
      </>
    );
  }
  if (task.world === "read") {
    // A run saved before the grade's own tasks shows the answer on the dial, with the part of the day.
    const shown = task.ask ? task.show : task.answer;
    const part = task.ask ? task.part : true;
    if (isChoice(task)) {
      const long = task.choices.some((c) => say(c).length > 14);
      return (
        <>
          {part && <p className="text-sm font-bold text-gold">{t(`time.part.${partOfDay(shown)}` as MessageKey)}</p>}
          <ClockFace time={shown} roman={task.roman} />
          <div className={`grid w-full gap-2 ${long ? "grid-cols-1" : "grid-cols-2"}`}>
            {task.choices.map((c, i) => (
              <Tile key={i} chosen={run.pick === i} right={off && i === task.right} disabled={off} onClick={() => onMove(setPick(run, i))} className="py-2">
                {say(c)}
              </Tile>
            ))}
          </div>
        </>
      );
    }
    return (
      <>
        {part && shown >= 0 && <p className="text-sm font-bold text-gold">{t(`time.part.${partOfDay(shown)}` as MessageKey)}</p>}
        {shown >= 0 && <ClockFace time={shown} roman={task.roman} />}
        <p className="text-sm font-bold" style={{ color: TIME.ice }}>
          {t("time.yourAnswer")}
        </p>
        <p className="text-4xl font-black text-gold tabular-nums">{reading(task, run.cursor)}</p>
        <ClockControls minute={run.cursor} step={task.step} twelve={task.twelve} disabled={off} onChange={(m) => onMove(setCursor(run, m))} />
      </>
    );
  }
  if (task.world === "train") {
    const ticks = task.range / task.step;
    const at = (run.cursor - task.start) / task.step;
    return (
      <>
        <p className="font-black tabular-nums" style={{ color: TIME.ice }}>
          {t("time.departure", { time: clock(task.start) })}
        </p>
        {task.ask ? (
          task.trip && <p className="text-xl font-black text-gold">{say(task.trip)}</p>
        ) : (
          <p className="text-xl font-black text-gold">{t("time.trip", { n: task.elapsed })}</p>
        )}
        <TrainRail progress={at / ticks} />
        <p className="text-xl font-black text-gold tabular-nums">
          {t("time.arrival", { time: clock(run.cursor) })}
          {nextDay(run.cursor) && <span className="ml-1.5 text-sm text-ink-soft">({t("time.nextDay")})</span>}
        </p>
        <input
          type="range"
          min={0}
          max={ticks}
          step={1}
          value={at}
          disabled={off}
          aria-label={t("time.trainSlider")}
          aria-valuetext={clock(run.cursor)}
          onChange={(e) => onMove(setCursor(run, task.start + Number(e.target.value) * task.step))}
          className="level w-full"
          style={{ "--fill": `${(at / Math.max(1, ticks)) * 100}%`, "--level-on": "#ffd98a" } as React.CSSProperties}
        />
        <div className="grid w-full grid-cols-2 gap-2">
          <Tile disabled={off || run.cursor <= task.start} onClick={() => onMove(setCursor(run, run.cursor - task.step))}>
            {t("time.minMinus", { n: task.step })}
          </Tile>
          <Tile disabled={off || run.cursor >= task.start + task.range} onClick={() => onMove(setCursor(run, run.cursor + task.step))}>
            {t("time.minPlus", { n: task.step })}
          </Tile>
          {/* Long journeys to the minute: bigger steps too. */}
          {task.step < 60 &&
            [10, 60]
              .filter((n) => n > task.step && task.range >= n * 2)
              .flatMap((n) => [
                <Tile key={`-${n}`} disabled={off || run.cursor <= task.start} onClick={() => onMove(setCursor(run, Math.max(task.start, run.cursor - n)))}>
                  {t("time.minMinus", { n })}
                </Tile>,
                <Tile key={`+${n}`} disabled={off || run.cursor >= task.start + task.range} onClick={() => onMove(setCursor(run, Math.min(task.start + task.range, run.cursor + n)))}>
                  {t("time.minPlus", { n })}
                </Tile>,
              ])}
        </div>
      </>
    );
  }
  if (task.world === "calendar") {
    return <CalendarBoard task={task} chosen={run.date} disabled={off} onPick={(code) => onMove(setDate(run, code))} />;
  }
  return <RouteBoard events={task.events} route={run.route} disabled={off} onAdd={(id) => onMove(pushEvent(run, id))} onUndo={() => onMove(undoEvent(run))} />;
}
