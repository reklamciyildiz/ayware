"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/Button";
import { Lives } from "@/components/game/Board";
import { TopBar } from "@/components/game/GameParts";
import { Figure, StoneFace } from "@/components/geometry/ShapeArt";
import { BulbIcon } from "@/components/icons";
import type { Stone } from "@/lib/geometry/content";
import {
  advance,
  check,
  choose,
  currentTask,
  hint,
  lapIndex,
  light,
  litOf,
  missed,
  picksOf,
  ROOMS,
  roomOf,
  setMeasure,
  TASKS_PER_ROOM,
  type GeometryRun,
  type Task,
  type Text,
} from "@/lib/geometry/engine";
import { clearWeak, GEO, geometryStore, noteWeak, say } from "@/lib/geometry/store";
import { formatNumber } from "@/lib/operations/curriculum";
import { t, type MessageKey } from "@/lib/i18n";
import { livesLeft } from "@/lib/endless";
import { buzz, sounds } from "@/lib/sound";

/** How long a solved task stays, with its explanation, before the next (the Kotlin app moves on by itself too). */
const NEXT_AFTER = 1500;

type Feedback = "right" | "wrong" | "placed" | "hint" | null;

/**
 * One task at a time, as the Kotlin app's castle screen: the four rooms on top (a round's own lit, the endless round's
 * passed ones too), the task with its stones, window or
 * measure, the hint below. No clock. Every move is saved.
 */
export default function GeometryPlayPage() {
  const router = useRouter();
  const [run, setRun] = useState<GeometryRun | null>(null);
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [done, setDone] = useState(false);
  const runRef = useRef<GeometryRun | null>(null);

  useEffect(() => {
    const saved = geometryStore.readRun();
    if (!saved) {
      router.replace("/games/geometry");
      return;
    }
    runRef.current = saved;
    setRun(saved);
    if (saved.solved) setFeedback("right");
  }, [router]);

  const update = (next: GeometryRun) => {
    runRef.current = next;
    setRun(next);
    geometryStore.saveRun(next);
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
        if (after.errors === 0 && after.hints === 0) clearWeak();
        geometryStore.finish(after);
        setDone(true);
        window.setTimeout(() => router.replace("/games/geometry/result"), 1100);
      } else geometryStore.saveRun(after);
    }, NEXT_AFTER);
    return () => window.clearTimeout(timer);
  }, [solved, router]);

  const task = useMemo(() => (run ? currentTask(run) : null), [run?.seed, run?.index, run?.grade, run?.difficulty, run?.room, run?.completed]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!run) return <main className="geometry world min-h-dvh" />;

  /** An answer: right (the task solved, or a stone in place), or wrong. Setting the window or the meter is quiet. */
  const act = (after: GeometryRun) => {
    if (after === run) return;
    if (after.errors > run.errors) {
      const weak = missed(run, after);
      if (weak) noteWeak(weak);
      sounds.wrong();
      buzz(60);
      setFeedback("wrong");
    } else if (after.solved) {
      sounds.correct();
      setFeedback("right");
    } else if (picksOf(after).length > picksOf(run).length) {
      sounds.correct();
      setFeedback("placed");
    } else {
      sounds.unlock();
      if (feedback === "wrong") setFeedback(null);
    }
    if (after.completed) {
      // An endless run ends on the wrong move that took its last life.
      runRef.current = after;
      setRun(after);
      geometryStore.finish(after);
      setDone(true);
      window.setTimeout(() => router.replace("/games/geometry/result"), 1100);
      return;
    }
    update(after);
  };
  // A round's own room, also once it is done (its index then points past the room's last task).
  const room = run.endless ? roomOf(lapIndex(run)) : (run.room ?? 0);
  // A round ends its room; the last room lights the castle again.
  const roomDone = room === ROOMS.length - 1 ? t("geometry.done") : t("geometry.roomDone");

  return (
    <main className="geometry world flex min-h-dvh flex-col">
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col gap-3 px-3.5 pb-8">
        <TopBar
          title={t("geometry.name")}
          back="/games/geometry"
          right={
            run.endless ? (
              <span className="flex shrink-0 items-center gap-2">
                <span className="text-sm font-black text-gold tabular-nums">{t("endless.count", { n: run.index })}</span>
                <Lives left={livesLeft(run.errors)} size={18} />
              </span>
            ) : (
              <span className="shrink-0 text-sm font-black text-gold tabular-nums">{t("geometry.task", { n: Math.min(TASKS_PER_ROOM, run.index + 1), total: TASKS_PER_ROOM })}</span>
            )
          }
        />
        {!run.endless && (
          <span className="h-2.5 overflow-hidden rounded-full bg-[#457588]">
            <span className="block h-full rounded-full bg-gold transition-[width]" style={{ width: `${(run.index / TASKS_PER_ROOM) * 100}%` }} />
          </span>
        )}
        <ol className="grid grid-cols-4 gap-1.5">
          {ROOMS.map((r, i) => (
            <li
              key={r}
              aria-current={i === room ? "step" : undefined}
              className="rounded-[11px] px-1 py-1.5 text-center text-xs leading-tight font-bold"
              style={{
                background: run.endless && i < room ? "#316d65" : i === room ? "#2e7194" : "#123e62",
                border: `1px solid ${(run.endless ? i <= room : i === room) ? GEO.gold : "#598ea2"}`,
                color: (run.endless ? i <= room : i === room) ? "#fff" : GEO.pale,
              }}
            >
              {t(`geometry.room.${r}` as MessageKey)}
            </li>
          ))}
        </ol>

        {task && (
          <section key={run.index} className="anim-fade flex flex-col gap-3 rounded-[22px] border border-line bg-card p-4">
            <p className="text-sm font-black text-gold">{t(`geometry.room.${ROOMS[room]}` as MessageKey)}</p>
            <h2 className="text-lg leading-snug font-black">{say(task.ask)}</h2>
            <Board task={task} run={run} onMove={act} />
          </section>
        )}

        {task && feedback === "right" && (
          <div className="anim-fade rounded-2xl border p-4" style={{ background: "#245e66", borderColor: GEO.mint }}>
            <p className="font-black text-gold">{t("geometry.right")}</p>
            <p className="mt-1 text-sm">{say(task.explain)}</p>
          </div>
        )}
        {task && feedback === "placed" && (
          <p className="anim-fade rounded-2xl border p-4 text-sm font-bold" style={{ background: "#245e66", borderColor: GEO.mint }}>
            {t("geometry.placed")}
          </p>
        )}
        {task && feedback === "wrong" && (
          <p className="anim-fade rounded-2xl border p-4 text-sm font-bold" style={{ background: "#724c48", borderColor: "#ffa5cb" }}>
            {t(`geometry.wrong.${task.mode}` as MessageKey)}
          </p>
        )}
        {task && run.usedHint && !run.solved && (
          <p className="anim-fade rounded-2xl border p-4 text-sm font-bold" style={{ background: "#245e66", borderColor: GEO.mint }}>
            {say(task.way)}
          </p>
        )}

        {task && !run.solved && !run.usedHint && (
          <button
            type="button"
            onClick={() => update(hint(run))}
            className="press flex min-h-12 items-center justify-center gap-2 rounded-2xl border font-bold"
            style={{ borderColor: GEO.mint }}
          >
            <BulbIcon size={20} />
            {t("play.hint")}
          </button>
        )}

        {done && <p className="anim-pop mt-2 text-center text-3xl font-bold text-gold">{run.endless ? t("endless.over") : roomDone}</p>}
      </div>
    </main>
  );
}

function Board({ task, run, onMove }: { task: Task; run: GeometryRun; onMove: (after: GeometryRun) => void }) {
  const off = run.solved;
  const picks = picksOf(run);

  if (task.mode === "find" || task.mode === "build") {
    const many = task.options.length > 4;
    return (
      <>
        <Figure prims={task.figure} />
        {task.mode === "build" && (
          <>
            <p className="text-sm font-bold" style={{ color: GEO.mint }}>
              {t("geometry.build.slots", { n: picks.length, total: task.slots.length })}
            </p>
            <ol className="grid gap-2" style={{ gridTemplateColumns: `repeat(${task.slots.length}, minmax(0, 1fr))` }}>
              {task.slots.map((slot, i) => {
                const filled = i < picks.length;
                const active = i === picks.length && !off;
                const clue = slot.clue;
                return (
                  <li
                    key={i}
                    className="flex min-w-0 flex-col items-center justify-between gap-1 rounded-[17px] p-1.5"
                    style={{ background: filled ? "#316d65" : "#194c69", border: `${active ? 2 : 1}px solid ${active ? GEO.gold : `${GEO.mint}8c`}` }}
                  >
                    {filled ? (
                      <StoneFace stone={task.options[picks[i]]} className="size-16" />
                    ) : "k" in clue ? (
                      <StoneFace stone={clue as Stone} outline={clue.k === "flat" || clue.k === "solid"} className="size-16" />
                    ) : (
                      <span className="flex min-h-16 items-center px-0.5 text-center text-xs leading-tight font-black text-gold">{say(clue as Text)}</span>
                    )}
                    {filled && !("k" in clue) && <span className="text-center text-[10px] leading-tight font-bold" style={{ color: GEO.mint }}>{say(clue as Text)}</span>}
                    <span className="text-xs font-bold" style={{ color: filled ? GEO.mint : "#fff" }}>
                      {t("geometry.build.slot", { n: i + 1 })}
                    </span>
                  </li>
                );
              })}
            </ol>
          </>
        )}
        <div className={`grid gap-2.5 ${many ? "grid-cols-3" : "grid-cols-2"}`}>
          {task.options.map((stone, i) => {
            const chosen = task.mode === "find" && picks[0] === i;
            const turned = task.turns[i] && stone.k === "flat" ? { ...stone, turn: task.turns[i] } : stone;
            return (
              <button
                key={i}
                type="button"
                disabled={off}
                onClick={() => onMove(choose(run, i))}
                aria-label={stoneName(stone, i)}
                className="press flex min-h-20 flex-col items-center justify-center gap-1 rounded-[18px] px-2 pt-2 pb-2.5"
                style={{
                  background: chosen ? "linear-gradient(180deg, #3b8580, #1a596b)" : "linear-gradient(180deg, #2e7194, #123e62)",
                  border: `${chosen ? 2 : 1}px solid ${chosen ? GEO.gold : `${GEO.mint}73`}`,
                }}
              >
                <StoneFace stone={turned} className={many ? "size-16" : "size-20"} />
              </button>
            );
          })}
        </div>
      </>
    );
  }

  if (task.mode === "mirror") return <GridBoard task={task} run={run} onMove={onMove} />;

  const unit = task.unit ? say(task.unit) : "";
  return (
    <>
      <div className="rounded-[18px] border p-3" style={{ background: "#174966", borderColor: `${GEO.mint}b3` }}>
        <Figure prims={task.figure} />
        <p className="text-center text-xs font-black" style={{ color: GEO.mint }}>
          {t("geometry.meter")}
        </p>
        <p className="text-center text-4xl font-black text-gold tabular-nums">
          {formatNumber(run.measure)}
          {unit.startsWith("°") ? unit : ` ${unit}`}
        </p>
      </div>
      <div className="grid grid-cols-4 gap-1.5">
        {[-task.jump, -task.step, task.step, task.jump].map((delta, k) => {
          const next = Math.min(task.max, Math.max(0, run.measure + delta));
          return (
            <button
              key={k}
              type="button"
              disabled={off || next === run.measure}
              onClick={() => onMove(setMeasure(run, next))}
              className="press min-h-13 rounded-[13px] border font-black tabular-nums disabled:opacity-45"
              style={{ background: GEO.navy, borderColor: `${GEO.mint}b3` }}
            >
              {delta > 0 ? `+${delta}` : `−${-delta}`}
            </button>
          );
        })}
      </div>
      <input
        type="range"
        min={0}
        max={task.max}
        step={task.step}
        value={run.measure}
        disabled={off}
        aria-label={t("geometry.meter")}
        onChange={(e) => onMove(setMeasure(run, Number(e.target.value)))}
        className="level w-full"
        style={{ "--fill": `${(run.measure / Math.max(1, task.max)) * 100}%`, "--level-on": "#ffd78a" } as React.CSSProperties}
      />
      {!off && (
        <Button className="w-full" onClick={() => onMove(check(run))}>
          {t("geometry.check")}
        </Button>
      )}
    </>
  );
}

/** A stone's name for a screen reader: a shape or solid by its name, anything else by its place. */
function stoneName(stone: Stone, i: number) {
  if (stone.k === "flat") return t(`geometry.shape.${stone.shape}` as MessageKey);
  if (stone.k === "solid") return t(`geometry.solid.${stone.solid}` as MessageKey);
  if (stone.k === "text") return say(stone.text);
  return t("geometry.stone", { n: i + 1 });
}

/**
 * The mirror tower's grid: the pattern (gold, not to be touched), the cells that can't be lit (dim), marks (★), the
 * lines of symmetry or the axes, and the child's lit cells.
 */
function GridBoard({ task, run, onMove }: { task: Task; run: GeometryRun; onMove: (after: GeometryRun) => void }) {
  const g = task.grid!;
  const off = run.solved;
  const lit = new Set(litOf(run));
  const given = new Set(g.given);
  const locked = new Set(g.locked);
  const marks = new Map(g.marks.map((m) => [m.cell, m.s]));
  const gap = 4;
  return (
    <>
      <Figure prims={task.figure} className="mx-auto block h-40 w-full" />
      <div className="relative mx-auto w-full" style={{ maxWidth: g.cols >= g.rows ? "100%" : `${(g.cols / g.rows) * 100}%` }}>
        <div className="grid" style={{ gridTemplateColumns: `repeat(${g.cols}, minmax(0, 1fr))`, gap }}>
          {Array.from({ length: g.cols * g.rows }, (_, i) => {
            const isGiven = given.has(i);
            const fixed = isGiven || locked.has(i);
            const on = lit.has(i);
            const style = {
              background: isGiven ? GEO.gold : on ? GEO.mint : fixed ? "#2a4b60" : "#235a75",
              border: `1px solid ${isGiven || on ? "#fff" : "#598ea2"}`,
              color: GEO.ink,
            };
            const mark = marks.get(i);
            return fixed ? (
              <span key={i} className="flex aspect-square items-center justify-center rounded-md text-lg font-black" style={{ ...style, color: GEO.gold }}>
                {mark}
              </span>
            ) : (
              <button
                key={i}
                type="button"
                disabled={off}
                aria-pressed={on}
                aria-label={t("geometry.mirror.tile", { row: Math.floor(i / g.cols) + 1, col: (i % g.cols) + 1 })}
                onClick={() => onMove(light(run, i))}
                className="press flex aspect-square items-center justify-center rounded-md text-lg font-black"
                style={style}
              >
                {mark}
              </button>
            );
          })}
        </div>
        {g.axes.x !== undefined && (
          <span
            aria-hidden
            className="pointer-events-none absolute -top-1.5 -bottom-1.5 w-0.75 rounded-full"
            style={{ left: `calc(${(g.axes.x / g.cols) * 100}% - ${gap / 2 + 1.5 - (g.axes.x / g.cols) * gap}px)`, background: g.coords ? "#fff" : GEO.gold }}
          />
        )}
        {g.axes.y !== undefined && (
          <span
            aria-hidden
            className="pointer-events-none absolute -right-1.5 -left-1.5 h-0.75 rounded-full"
            style={{ top: `calc(${(g.axes.y / g.rows) * 100}% - ${gap / 2 + 1.5 - (g.axes.y / g.rows) * gap}px)`, background: g.coords ? "#fff" : GEO.gold }}
          />
        )}
        {g.coords && (
          <>
            <span aria-hidden className="pointer-events-none absolute -top-5 text-xs font-black" style={{ left: `calc(${(g.axes.x! / g.cols) * 100}% + 4px)` }}>
              y
            </span>
            <span aria-hidden className="pointer-events-none absolute -right-3 text-xs font-black" style={{ top: `calc(${(g.axes.y! / g.rows) * 100}% - 18px)` }}>
              x
            </span>
          </>
        )}
      </div>
      {!off && (
        <Button className="w-full" onClick={() => onMove(check(run))}>
          {t("geometry.checkWindow")}
        </Button>
      )}
    </>
  );
}
