"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Lives } from "@/components/game/Board";
import { TopBar } from "@/components/game/GameParts";
import { BulbIcon } from "@/components/icons";
import { MazeMap } from "@/components/maze/MazeMap";
import { Sheet } from "@/components/Sheet";
import { t, type MessageKey } from "@/lib/i18n";
import {
  answer,
  gatesOpened,
  guidance,
  hint,
  leave,
  mazeOf,
  neighbour,
  openCount,
  step,
  type Direction,
  type Gate,
  type MazeRun,
} from "@/lib/maze/engine";
import { MAZE, mazeStore, regionName, say, tierName } from "@/lib/maze/store";
import { buzz, sounds } from "@/lib/sound";

const KEYS: Record<string, Direction> = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right" };

/**
 * The maze, as the Kotlin app's: the map, the arrows under it, the guide. Walking into a locked gate opens its
 * question in a sheet; closing it steps back. Every step is saved. Arrow keys walk too.
 */
export default function MazePlayPage() {
  const router = useRouter();
  const [run, setRun] = useState<MazeRun | null>(null);
  const [opened, setOpened] = useState<Gate | null>(null);
  const [wrong, setWrong] = useState(false);
  const [guide, setGuide] = useState<number | null>(null);
  // Endless: the exit was just reached and a new maze carved.
  const [newMaze, setNewMaze] = useState(false);
  const runRef = useRef<MazeRun | null>(null);

  useEffect(() => {
    const saved = mazeStore.readRun();
    if (!saved) {
      router.replace("/games/maze");
      return;
    }
    runRef.current = saved;
    setRun(saved);
  }, [router]);

  const maze = useMemo(() => (run ? mazeOf(run) : null), [run?.seed, run?.region, run?.difficulty, run?.mazes]); // eslint-disable-line react-hooks/exhaustive-deps

  const update = (next: MazeRun) => {
    runRef.current = next;
    setRun(next);
    if (next.completed) {
      if (!next.endless) sounds.victory();
      mazeStore.finish(next);
      window.setTimeout(() => router.replace("/games/maze/result"), 1100);
    } else mazeStore.saveRun(next);
  };

  const move = (dir: Direction) => {
    const before = runRef.current;
    if (!before || !maze) return;
    const after = step(before, maze, dir);
    if (after === before) return;
    sounds.unlock();
    setGuide(null);
    setOpened(null);
    if (after.pending >= 0) setWrong(false);
    const carved = (after.mazes ?? 0) > (before.mazes ?? 0);
    if (carved) sounds.correct();
    setNewMaze(carved);
    update(after);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const dir = KEYS[e.key];
      if (!dir || runRef.current?.pending !== -1) return;
      e.preventDefault();
      move(dir);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (!run || !maze) return <main className="maze world min-h-dvh" />;

  const gate = run.pending >= 0 ? maze.gates[run.pending] : null;
  const pick = (value: string) => {
    const after = answer(run, maze, value);
    if (after === run) return;
    if (after.pending === -1) {
      sounds.correct();
      setOpened(gate);
      setWrong(false);
    } else {
      sounds.wrong();
      buzz(60);
      setWrong(true);
    }
    update(after);
  };
  const canGo = (dir: Direction) => {
    const next = neighbour(run.cell, dir);
    return run.pending === -1 && !run.completed && next >= 0 && maze.walkable.has(next);
  };

  return (
    <main className="maze world flex min-h-dvh flex-col">
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col gap-3 px-3.5 pb-8">
        <TopBar
          title={regionName(run.region)}
          back="/games/maze"
          right={
            run.endless ? (
              <span className="flex shrink-0 items-center gap-2">
                <span className="text-sm font-black text-gold tabular-nums">{t("endless.count", { n: gatesOpened(run) })}</span>
                <Lives left={run.lives ?? 0} size={20} />
              </span>
            ) : (
              <span className="shrink-0 text-sm font-black text-gold tabular-nums">
                {t("maze.gatesOpen", { n: openCount(run.opened), total: maze.gates.length })}
              </span>
            )
          }
        />

        <div className="rounded-[18px] border-2 border-[#83eedb]/55 bg-[#0f385a] p-2">
          <MazeMap maze={maze} run={run} next={guide} onMove={move} />
        </div>
        <Legend />

        {run.completed ? (
          <p className="anim-pop mt-2 text-center text-3xl font-bold text-gold">{run.endless ? t("endless.over") : t("maze.done")}</p>
        ) : (
          <>
            <div className="mx-auto grid w-full max-w-xs grid-cols-3 gap-2">
              <span />
              <Arrow dir="up" enabled={canGo("up")} onPress={move} />
              <span />
              <Arrow dir="left" enabled={canGo("left")} onPress={move} />
              <Arrow dir="down" enabled={canGo("down")} onPress={move} />
              <Arrow dir="right" enabled={canGo("right")} onPress={move} />
            </div>
            <button
              type="button"
              onClick={() => {
                const dir = guidance(run, maze);
                setGuide(dir ? neighbour(run.cell, dir) : null);
              }}
              className="press mx-auto min-h-11 px-3 text-sm font-bold text-gold"
            >
              {t("maze.guide")}
            </button>
          </>
        )}

        {run.endless && !run.completed && (
          <p className="text-center text-sm font-bold text-ink-soft">
            {`${tierName(run.difficulty)} · ${t("maze.gatesOpen", { n: openCount(run.opened), total: maze.gates.length })}`}
          </p>
        )}
        {newMaze && (
          <div className="anim-fade rounded-2xl border border-line bg-[#20605e] p-4">
            <p className="font-black text-gold">{t("maze.endless.next", { region: regionName(run.region) })}</p>
          </div>
        )}
        {opened && (
          <div className="anim-fade rounded-2xl border border-line bg-[#20605e] p-4">
            <p className="font-black text-gold">{t("maze.opened")}</p>
            <p className="mt-1 text-sm">{say(opened.explanation)}</p>
          </div>
        )}
      </div>

      <Sheet open={gate !== null} onClose={() => update(leave(run))} title={t("maze.gate")}>
        {gate && (
          <div className="flex flex-col gap-3">
            {run.v === 2 ? (
              <p className="rounded-2xl bg-[#0f385a] p-4 text-lg leading-snug font-bold text-balance">{say(gate.prompt)}</p>
            ) : (
              <p className="text-center text-4xl font-black tabular-nums">{say(gate.prompt)}</p>
            )}
            <p className="text-center text-sm text-ink-soft">{t("maze.gateAsk")}</p>
            <div className="grid grid-cols-2 gap-2.5">
              {gate.choices.map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => pick(value)}
                  className={`press min-h-15.5 rounded-[14px] bg-tone px-2 font-extrabold tabular-nums ${value.length > 7 ? "text-lg" : "text-2xl"}`}
                >
                  {value}
                </button>
              ))}
            </div>
            {wrong && <p className="rounded-xl bg-[#72425a] p-3 text-sm font-bold">{t("maze.wrong")}</p>}
            {run.shownHint ? (
              <p className="rounded-xl bg-[#20605e] p-3 text-sm font-bold">{say(gate.hint)}</p>
            ) : (
              <button
                type="button"
                onClick={() => update(hint(run))}
                className="press flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-[#83eedb] font-bold"
              >
                <BulbIcon size={20} />
                {t("play.hint")}
              </button>
            )}
          </div>
        )}
      </Sheet>
    </main>
  );
}

const ARROW: Record<Direction, string> = {
  up: "M12 19V5M5.5 11.5L12 5l6.5 6.5",
  down: "M12 5v14M5.5 12.5L12 19l6.5-6.5",
  left: "M19 12H5M11.5 5.5L5 12l6.5 6.5",
  right: "M5 12h14M12.5 5.5L19 12l-6.5 6.5",
};

function Arrow({ dir, enabled, onPress }: { dir: Direction; enabled: boolean; onPress: (dir: Direction) => void }) {
  return (
    <button
      type="button"
      aria-label={t(`maze.${dir}` as MessageKey)}
      onClick={() => onPress(dir)}
      className="press flex min-h-14 items-center justify-center rounded-2xl border bg-[#164469]"
      style={{ borderColor: enabled ? MAZE.teal : `${MAZE.muted}59`, color: enabled ? MAZE.white : `${MAZE.muted}80` }}
    >
      <svg viewBox="0 0 24 24" className="size-7" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
        <path d={ARROW[dir]} />
      </svg>
    </button>
  );
}

/** What the colours on the map mean (the Kotlin app wrote it with emoji circles). */
function Legend() {
  const items: [string, string][] = [
    [MAZE.you, t("maze.legend.you")],
    [MAZE.gold, t("maze.legend.gate")],
    [MAZE.open, t("maze.legend.open")],
  ];
  return (
    <p className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-sm text-ink-soft">
      {items.map(([color, label]) => (
        <span key={label} className="inline-flex items-center gap-1.5">
          <span className="size-3 rounded-full" style={{ background: color }} />
          {label}
        </span>
      ))}
    </p>
  );
}
