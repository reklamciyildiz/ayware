"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/Button";
import { Lives } from "@/components/game/Board";
import { TopBar } from "@/components/game/GameParts";
import { Num, NumText } from "@/components/forest/Num";
import { Feedback, HintButton, Road, Tile, type Note } from "@/components/hunt/ClassicParts";
import {
  addShell,
  canFillGroup,
  fillGroup,
  advance,
  answerSeal,
  beachOf,
  BOARD_TARGETS,
  checkBoard,
  countShells,
  removeShell,
  rightMoves,
  ROUTE_STEPS,
  SEAL_QUESTIONS,
  shellsReady,
  showHint,
  stageOf,
  STAGES,
  stepBack,
  stepOn,
  toggleStone,
  tryCode,
  type Beach,
  type BeachRun,
  type Text,
} from "@/lib/hunt/beach";
import { beachStore, say } from "@/lib/hunt/classic-store";
import { t, type MessageKey } from "@/lib/i18n";
import { buzz, sounds } from "@/lib/sound";

/** How long a solved stage stays before the next (Kotlin's AutoAdvanceOnSuccess: the board 1.15 s, the route 1 s). */
const NEXT_AFTER: Record<(typeof STAGES)[number], number> = { shells: 900, board: 1150, vault: 900, route: 1000, seal: 900 };

/**
 * Kumsal Koyu, one stage at a time (Kotlin's ShellGroupingScreen, StageA/B/CScreen, TreasureSealScreen): a round is one
 * stage, its progress a bar on top (an endless run's the road of five stages), the stage below, what the move did under
 * it. Every move is saved.
 */
export default function BeachPlayPage() {
  const router = useRouter();
  const [run, setRun] = useState<BeachRun | null>(null);
  const [note, setNote] = useState<Note>(null);
  const [done, setDone] = useState(false);
  const runRef = useRef<BeachRun | null>(null);

  useEffect(() => {
    const saved = beachStore.readRun();
    if (!saved) {
      router.replace("/games/hunt");
      return;
    }
    runRef.current = saved;
    setRun(saved);
  }, [router]);

  const update = (next: BeachRun) => {
    runRef.current = next;
    setRun(next);
    if (next.completed) {
      // An endless round ends on its last life.
      beachStore.finish(next);
      setDone(true);
      window.setTimeout(() => router.replace("/games/hunt/beach/result"), 1100);
    } else beachStore.saveRun(next);
  };

  const solved = run?.solved ?? false;
  const stage = run ? stageOf(run) : null;
  useEffect(() => {
    if (!solved || !stage) return;
    const timer = window.setTimeout(() => {
      const before = runRef.current;
      if (!before) return;
      const after = advance(before);
      runRef.current = after;
      setRun(after);
      setNote(null);
      window.scrollTo({ top: 0 });
      if (after.completed) {
        if (!after.endless) sounds.victory();
        beachStore.finish(after);
        setDone(true);
        window.setTimeout(() => router.replace("/games/hunt/beach/result"), 1100);
      } else beachStore.saveRun(after);
    }, NEXT_AFTER[stage]);
    return () => window.clearTimeout(timer);
  }, [solved, stage, router]);

  const b = useMemo(() => (run ? beachOf(run) : null), [run]);
  if (!run || !b) return <main className="hunt world min-h-dvh" />;

  // A round's own stage and how far it has come (the seal counts its questions and the route its steps on the stage).
  const part = run.part ?? 0;
  const progress = run.completed ? 1 : stageProgress(run, b);

  /** A move that is counted: right or wrong, with its sound and what the page says. */
  const act = (after: BeachRun, right: Note, wrong: Note) => {
    if (after === run) return;
    sounds.unlock();
    const missed = after.errors[run.stage] > run.errors[run.stage];
    if (missed) {
      sounds.wrong();
      buzz(60);
      setNote(wrong);
    } else {
      sounds.correct();
      setNote(right);
    }
    update(after);
  };

  return (
    <main className="hunt world flex min-h-dvh flex-col">
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col gap-3 px-3.5 pb-8">
        <TopBar
          title={t("classic.beach")}
          back="/games/hunt"
          right={
            run.endless ? (
              <span className="flex shrink-0 items-center gap-2">
                <span className="text-sm font-black text-gold tabular-nums">{t("endless.count", { n: rightMoves(run) })}</span>
                <Lives left={run.lives ?? 0} size={20} />
              </span>
            ) : undefined
          }
        />
        {/* A round is one stage: how far it has come, as a bar. The endless run goes along the road of all five. */}
        {run.endless ? (
          <Road
            total={STAGES.length}
            done={run.stage}
            label={t("classic.task", { n: Math.min(STAGES.length, run.stage + 1), total: STAGES.length })}
            labels={STAGES.map((s) => t(`beach.stage.${s}` as MessageKey))}
          />
        ) : (
          <span className="h-2.5 overflow-hidden rounded-full bg-white/15">
            <span className="block h-full rounded-full bg-gold transition-[width]" style={{ width: `${progress * 100}%` }} />
          </span>
        )}

        {stage && (
          <section key={`${run.stage}-${run.step}`} className="anim-fade mt-1 flex flex-col gap-3 rounded-[22px] border border-line bg-card p-4">
            <h2 className="text-xl font-black text-gold">{t(`beach.stage.${stage}` as MessageKey)}</h2>
            {stage === "shells" && <ShellsStage run={run} b={b} act={act} update={update} setNote={setNote} />}
            {stage === "board" && <BoardStage run={run} b={b} act={act} update={update} setNote={setNote} />}
            {stage === "vault" && <VaultStage run={run} b={b} act={act} />}
            {stage === "route" && <RouteStage run={run} b={b} act={act} update={update} setNote={setNote} />}
            {stage === "seal" && <SealStage run={run} b={b} act={act} />}
          </section>
        )}

        <Feedback note={note} />

        {stage && !run.solved && !run.hint && (stage === "board" || stage === "seal" || (stage === "shells" && shellsReady(run))) && (
          <HintButton
            onClick={() => {
              update(showHint(run));
              setNote(null);
            }}
          />
        )}
        {stage && run.hint && !run.solved && (stage === "shells" || stage === "seal" || stage === "board") && note?.tone !== "wrong" && (
          <Feedback note={{ tone: "hint", text: hintText(run, b) }} />
        )}

        {done && (
          <p className="anim-pop mt-2 text-center text-3xl font-bold text-gold">
            {run.endless ? t("endless.over") : part === STAGES.length - 1 ? t("beach.done") : t("beach.stageDone")}
          </p>
        )}
      </div>
    </main>
  );
}

/**
 * How far a stage has come, 0-1: the shells' groups and then the count, the board's stones picked, the route's steps,
 * the seal's questions; the vault is its one code.
 */
function stageProgress(run: BeachRun, b: Beach): number {
  const solved = run.solved ? 1 : 0;
  switch (stageOf(run)) {
    case "shells":
      return (run.groups + solved) / (b.shells.groups + 1);
    case "board":
      return run.solved ? 1 : run.picked.length / (BOARD_TARGETS + 1);
    case "route":
      return run.step / ROUTE_STEPS;
    case "seal":
      return (run.step + solved) / SEAL_QUESTIONS;
    default:
      return solved;
  }
}

function hintText(run: BeachRun, b: Beach): string {
  const stage = stageOf(run);
  if (stage === "shells") return say(b.shells.hint);
  if (stage === "seal") return say(b.seal[run.step].hint);
  // The grade's board has its rule's hint; the Kotlin one a second, plainer one after a check.
  return run.v === 2 ? say(b.board.hint) : t(run.attempts[1] === 0 ? "beach.board.hint.0" : "beach.board.hint.1");
}

/** A line of the page: the grade's cove's own (`beach.g.*`, about its rule), else the Kotlin threes'. */
const word = (run: BeachRun, key: string, vars?: Text["vars"]) => t(`${run.v === 2 ? "beach.g" : "beach"}.${key}` as MessageKey, vars);
/** Labels long enough to want a smaller type or a wider tile: 1 1/2, 10.000, 2 × 3². */
const long = (labels: string[], over: number) => labels.some((l) => l.length > over);

type Act = (after: BeachRun, right: Note, wrong: Note) => void;
interface StageProps {
  run: BeachRun;
  b: Beach;
  act: Act;
  update: (run: BeachRun) => void;
  setNote: (note: Note) => void;
}

const Prompt = ({ children }: { children: React.ReactNode }) => <p className="text-lg leading-snug font-bold">{children}</p>;
const Status = ({ children }: { children: React.ReactNode }) => <p className="text-sm font-bold text-[#83efcb] tabular-nums">{children}</p>;

/** A shell, drawn: a fan of ridges (Kotlin wrote the emoji). */
function Shell({ full, size = "size-7" }: { full: boolean; size?: string }) {
  return full ? (
    <svg viewBox="0 0 24 24" className={size} aria-hidden>
      <path d="M12 21L3.5 11.5Q3 5 12 3Q21 5 20.5 11.5Z" fill="#ffd075" stroke="#081c30" strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M12 21L7 6M12 21V3.5M12 21L17 6" stroke="#b9852f" strokeWidth="1.1" strokeLinecap="round" />
    </svg>
  ) : (
    <span className={`block rounded-full border-2 border-dashed border-white/35 ${size}`} aria-hidden />
  );
}

function ShellsStage({ run, b, act, update }: StageProps) {
  const { shells } = b;
  const ready = shellsReady(run);
  const { size } = shells;
  // Up to twelve shells a group: the big groups in smaller shells, on one line.
  const small = size > 6 ? (size > 9 ? "size-4" : "size-5") : null;
  return (
    <>
      <Prompt>{word(run, "shells.ask", { n: shells.groups, s: size })}</Prompt>
      <Status>{t("beach.shells.status", { n: run.groups, total: shells.groups })}</Status>
      <ul className="flex flex-col gap-2">
        {Array.from({ length: shells.groups }, (_, i) => {
          const count = i < run.groups ? size : i === run.groups ? run.partial : 0;
          return (
            <li key={i} className={`flex items-center justify-between gap-2 rounded-2xl border px-3 py-2 ${count === size ? "border-[#83efcb] bg-chosen" : "border-line bg-tone"}`}>
              <span className="shrink-0 font-bold">{t("beach.shells.group", { n: i + 1 })}</span>
              <span className={`flex flex-wrap justify-end ${small ? "gap-1" : "gap-2"}`} aria-label={`${count}/${size}`}>
                {Array.from({ length: size }, (_, k) => (
                  <Shell key={k} full={k < count} size={small ?? "size-7"} />
                ))}
              </span>
            </li>
          );
        })}
      </ul>
      {!ready ? (
        <>
          <div className="flex gap-2.5">
            <Button kind="quiet" className="flex-1" disabled={run.groups * size + run.partial === 0} onClick={() => update(removeShell(run))}>
              {t("beach.shells.remove")}
            </Button>
            <Button className="flex-2" onClick={() => update(addShell(run))}>
              {t("beach.shells.add")}
            </Button>
          </div>
          {/* One group made shell by shell, the others are equal: they can be laid whole. */}
          {canFillGroup(run) && (
            <Button kind="quiet" size="md" onClick={() => update(fillGroup(run))}>
              {t("beach.shells.fill", { s: size })}
            </Button>
          )}
        </>
      ) : (
        <>
          <Prompt>
            <NumText text={say(shells.count)} />
          </Prompt>
          <div className={`grid gap-2.5 ${long(shells.choices, 9) ? "grid-cols-1" : "grid-cols-2"}`}>
            {shells.choices.map((c, i) => (
              <Tile
                key={c}
                state={run.solved && i === shells.answer ? "chosen" : "idle"}
                disabled={run.solved}
                className={long(shells.choices, 6) ? "text-lg" : ""}
                onClick={() => act(countShells(run, i), { tone: "right", text: say(shells.right) }, { tone: "wrong", text: word(run, "shells.wrong") })}
              >
                <Num v={c} />
              </Tile>
            ))}
          </div>
        </>
      )}
    </>
  );
}

function BoardStage({ run, b, act, update, setNote }: StageProps) {
  const full = run.picked.length === BOARD_TARGETS;
  return (
    <>
      <Prompt>
        <NumText text={say(b.board.ask)} />
      </Prompt>
      <Status>{t("beach.board.status", { n: run.picked.length })}</Status>
      <div className="grid grid-cols-4 gap-2">
        {b.board.stones.map((label, n) => {
          const state = run.marked.includes(n) ? "wrong" : run.picked.includes(n) || (run.solved && b.board.targets.includes(n)) ? "chosen" : "idle";
          return (
            <Tile
              key={label}
              state={state}
              disabled={run.solved}
              className={long(b.board.stones, 3) ? "text-lg" : ""}
              onClick={() => {
                const after = toggleStone(run, n);
                if (after === run) setNote({ tone: "wrong", text: t("beach.board.five") });
                else {
                  sounds.unlock();
                  update(after);
                  setNote(null);
                }
              }}
            >
              <Num v={label} />
            </Tile>
          );
        })}
      </div>
      {!run.solved && (
        <Button
          disabled={!full}
          onClick={() => {
            const after = checkBoard(run);
            act(
              after,
              { tone: "right", text: word(run, "board.right") },
              {
                tone: "wrong",
                text: word(run, "board.wrong", { n: after.marked.length }),
                more: run.v === 2 ? say(b.board.hint) : t(run.attempts[1] === 0 ? "beach.board.after.0" : "beach.board.after.1"),
              },
            );
          }}
        >
          {full ? t("beach.board.check") : t("beach.board.pick", { n: run.picked.length })}
        </Button>
      )}
    </>
  );
}

function VaultStage({ run, b, act }: Omit<StageProps, "update" | "setNote">) {
  const { vault } = b;
  return (
    <>
      <Prompt>{word(run, "vault.ask")}</Prompt>
      {/* Wide numbers (0,001, 1 1/2) get a wider box; the row wraps rather than run off a phone. */}
      <div className="flex flex-wrap items-center justify-center gap-1.5 py-1" aria-label={`${vault.sequence.join(", ")}, ?`}>
        {vault.sequence.map((n) => (
          <span key={n} className="flex items-center gap-1.5">
            <span className="flex h-13 min-w-13 items-center justify-center rounded-xl border border-line bg-tone px-1.5 text-xl font-black text-gold tabular-nums">
              <Num v={n} />
            </span>
            <span className="text-ink-soft" aria-hidden>
              →
            </span>
          </span>
        ))}
        <span className={`flex h-13 min-w-13 items-center justify-center rounded-xl border-2 border-accent px-1.5 text-xl font-black tabular-nums ${run.solved ? "bg-chosen" : "bg-[#b85d2c]"}`}>
          {run.solved ? <Num v={vault.options[vault.answer]} /> : "?"}
        </span>
      </div>
      <p className="text-sm text-ink-soft">{word(run, "vault.rule")}</p>
      <div className={`grid gap-2 ${long(vault.options, 4) ? "grid-cols-2" : "grid-cols-4"}`}>
        {vault.options.map((o, i) => (
          <Tile
            key={o}
            state={run.solved && i === vault.answer ? "chosen" : run.marked.includes(i) ? "wrong" : "idle"}
            disabled={run.solved}
            onClick={() =>
              act(
                tryCode(run, i),
                { tone: "right", text: t("beach.vault.right", { n: vault.options[vault.answer] }) },
                { tone: "wrong", text: t("beach.vault.wrong"), more: run.v === 2 ? say(vault.hint) : t("beach.vault.hint") },
              )
            }
          >
            <Num v={o} />
          </Tile>
        ))}
      </div>
    </>
  );
}

function RouteStage({ run, b, act, update, setNote }: StageProps) {
  const { route } = b;
  const visited = route.nodes.filter((n) => n.step >= 0 && n.step < run.step).sort((x, y) => x.step - y.step);
  return (
    <>
      <Prompt>
        <NumText text={word(run, "route.ask", { n: route.targets[0], op: route.op })} />
      </Prompt>
      <Status>
        <NumText text={run.solved ? t("beach.route.reached") : run.step === 0 ? t("beach.route.first") : word(run, "route.next", { op: route.op })} />
      </Status>
      {/* The sea with its stones, where Kotlin put them; a gold line joins the ones walked. */}
      <div className="relative aspect-4/5 w-full overflow-hidden rounded-2xl border border-line" style={{ background: "linear-gradient(180deg, #1679a8, #123f5e 70%, #0e3350)" }}>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full" aria-hidden>
          {[18, 42, 66, 88].map((y) => (
            <path key={y} d={`M0 ${y}Q12 ${y - 2.5} 25 ${y}T50 ${y}T75 ${y}T100 ${y}`} fill="none" stroke="#fff" strokeOpacity={0.12} strokeWidth="0.6" />
          ))}
          {visited.slice(1).map((n, i) => (
            <line key={n.id} x1={visited[i].x * 100} y1={visited[i].y * 100} x2={n.x * 100} y2={n.y * 100} stroke="#ffd075" strokeWidth="1.6" strokeLinecap="round" />
          ))}
        </svg>
        {route.nodes.map((n) => {
          const walked = n.step >= 0 && n.step < run.step;
          return (
            <button
              key={n.id}
              type="button"
              disabled={walked || run.solved}
              onClick={() => {
                const after = stepOn(run, n.id);
                const last = after.step === ROUTE_STEPS;
                act(
                  after,
                  { tone: "right", text: last ? t("beach.route.done") : word(run, "route.right", { n: n.label, op: route.op }) },
                  { tone: "wrong", text: run.step === 0 ? t("beach.route.wrongFirst") : run.v === 2 ? say(route.hint) : t("beach.route.wrong") },
                );
              }}
              className={`press absolute flex size-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full font-black tabular-nums ${n.label.length > 3 ? "text-base" : "text-xl"} ${
                walked ? "border-[3px] border-gold bg-chosen" : run.marked.includes(n.id) ? "border-2 border-[#ff8f8f] bg-[#72425a]" : "border-2 border-line bg-[#081c30]/90"
              }`}
              style={{ left: `${n.x * 100}%`, top: `${n.y * 100}%` }}
            >
              <Num v={n.label} />
            </button>
          );
        })}
      </div>
      {run.step > 0 && !run.solved && (
        <Button
          kind="quiet"
          size="md"
          onClick={() => {
            update(stepBack(run));
            setNote(null);
          }}
        >
          {t("beach.route.back")}
        </Button>
      )}
    </>
  );
}

function SealStage({ run, b, act }: Omit<StageProps, "update" | "setNote">) {
  const q = b.seal[run.step];
  return (
    <>
      <div className="flex items-center gap-3">
        <ChestArt />
        <p className="text-sm text-ink-soft">{t("beach.seal.lead")}</p>
      </div>
      <p className="text-sm font-black text-gold">{t("beach.seal.question", { n: run.step + 1, total: SEAL_QUESTIONS })}</p>
      <Prompt>
        <NumText text={say(q.prompt)} />
      </Prompt>
      <div className={`grid gap-2.5 ${long(q.choices, 12) ? "grid-cols-1" : "grid-cols-2"}`}>
        {q.choices.map((c, i) => (
          <Tile
            key={c}
            state={run.solved && i === q.answer ? "chosen" : "idle"}
            disabled={run.solved}
            className={long(q.choices, 6) ? "text-lg" : ""}
            onClick={() => act(answerSeal(run, i), { tone: "right", text: say(q.explanation) }, { tone: "wrong", text: t("beach.seal.wrong") })}
          >
            <Num v={c} />
          </Tile>
        ))}
      </div>
    </>
  );
}

/** The treasure chest of the seal, drawn flat (Kotlin showed its chest picture). */
function ChestArt() {
  return (
    <svg viewBox="0 0 48 40" className="h-12 w-14 shrink-0" aria-hidden>
      <path d="M5 16Q5 4 24 4Q43 4 43 16Z" fill="#a8642c" stroke="#081c30" strokeWidth="1.5" />
      <rect x="5" y="16" width="38" height="20" rx="2" fill="#c47a35" stroke="#081c30" strokeWidth="1.5" />
      <path d="M5 22H43" stroke="#ffd075" strokeWidth="2.5" />
      <rect x="20" y="18" width="8" height="10" rx="1.5" fill="#ffd075" stroke="#081c30" strokeWidth="1.2" />
      <circle cx="24" cy="23" r="1.4" fill="#081c30" />
    </svg>
  );
}
