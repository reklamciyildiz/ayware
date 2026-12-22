"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/Button";
import { Num, NumText } from "@/components/forest/Num";
import { TopBar } from "@/components/game/GameParts";
import { BulbIcon, CheckIcon } from "@/components/icons";
import { readReviewHistory, saveReviewHistory, say, useReviewHistory } from "@/lib/hunt/classic-store";
import { createGradeReview, createReview, noteError, recordReview, type ReviewKind } from "@/lib/hunt/review";
import { t, type MessageKey } from "@/lib/i18n";
import { goBack } from "@/lib/nav";
import { buzz, sounds } from "@/lib/sound";

/**
 * What the hunt's classic regions (Kumsal Koyu, Antik Tapınak) and Orman Keşfi share: the stone a child taps, the
 * row of stage marks, the feedback line, the hint button, a block of equal groups, and the short review after a
 * region. Colours come from the page's theme (`.hunt`, `.woods`).
 */

/** A stone to tap: the theme's tone; chosen or found in the chosen tone with an accent edge; wrong in red. */
export function Tile({
  children,
  state = "idle",
  disabled = false,
  onClick,
  className = "",
  label,
}: {
  children: React.ReactNode;
  state?: "idle" | "chosen" | "wrong";
  disabled?: boolean;
  onClick?: () => void;
  className?: string;
  label?: string;
}) {
  const look =
    state === "chosen"
      ? "border-2 border-accent bg-chosen text-ink"
      : state === "wrong"
        ? "border-2 border-[#ff8f8f] bg-(--wrong,#72425a) text-ink"
        : "border border-line bg-tone text-ink";
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      aria-label={label}
      className={`press flex min-h-14.5 items-center justify-center rounded-2xl px-1.5 py-2 text-center text-xl leading-tight font-black tabular-nums disabled:opacity-60 ${look} ${className}`}
    >
      {children}
    </button>
  );
}

/**
 * Stages walked in order, drawn as the road they are (like Örüntü Ormanı's ChapterStrip): nodes on a line, the done
 * ones gold with a tick, the current one larger in a gold ring, the ones ahead dim. Nothing here is a button.
 */
export function Road({ total, done, labels, label }: { total: number; done: number; labels?: string[]; label: string }) {
  const current = Math.min(total - 1, done);
  const inset = 50 / total;
  const reached = total > 1 ? (current / (total - 1)) * (100 - 2 * inset) : 0;
  return (
    <div className="relative" role="img" aria-label={label}>
      <span className="absolute top-5 h-1 -translate-y-1/2 rounded-full bg-white/15" style={{ left: `${inset}%`, right: `${inset}%` }} />
      <span className="absolute top-5 h-1 -translate-y-1/2 rounded-full bg-gold" style={{ left: `${inset}%`, width: `${reached}%` }} />
      <ol className="relative grid" style={{ gridTemplateColumns: `repeat(${total}, minmax(0, 1fr))` }}>
        {Array.from({ length: total }, (_, i) => {
          const complete = i < done;
          const active = i === done;
          return (
            <li key={i} className={`flex flex-col items-center text-center ${i > done ? "opacity-55" : ""}`}>
              <span className="flex h-10 items-center justify-center">
                <span
                  className={`flex items-center justify-center rounded-full font-black tabular-nums ${active ? "size-10 border-[3px] border-gold bg-tone" : complete ? "size-8 border-2 border-gold bg-chosen text-gold" : "size-8 border-2 border-white/30 bg-tone"}`}
                >
                  {complete ? <CheckIcon size={16} /> : i + 1}
                </span>
              </span>
              {labels && (
                <span className={`mt-1 line-clamp-2 text-[11px] leading-tight ${active ? "font-black text-ink" : complete ? "font-bold text-gold" : "font-bold text-ink-soft"}`}>
                  {labels[i]}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

export type Note = { tone: "right" | "wrong" | "hint"; text: string; more?: string } | null;

/** The line under the puzzle: what the move did. */
export function Feedback({ note }: { note: Note }) {
  if (!note) return null;
  const bg = note.tone === "wrong" ? "bg-(--wrong,#72425a)" : "bg-chosen";
  return (
    <div key={note.text + (note.more ?? "")} className={`anim-fade rounded-2xl border border-line p-4 ${bg}`}>
      <p className={`font-bold ${note.tone === "right" ? "text-gold" : ""}`}>
        <NumText text={note.text} />
      </p>
      {note.more && (
        <p className="mt-1 text-sm">
          <NumText text={note.more} />
        </p>
      )}
    </div>
  );
}

export function HintButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="press flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-accent font-bold">
      <BulbIcon size={20} />
      {t("play.hint")}
    </button>
  );
}

/**
 * Equal groups as rows of gold squares (Kotlin's TempleArray and the review's groups); red ones for a debt, a negative
 * factor. Wide ones get smaller squares, to fit a phone.
 */
export function Dots({ rows, columns, size = 20, label, negative = false }: { rows: number; columns: number; size?: number; label?: string; negative?: boolean }) {
  const side = Math.max(8, Math.min(size, Math.floor(290 / columns) - 3));
  return (
    <div className="flex flex-col items-center gap-0.75" role="img" aria-label={label ?? `${rows} × ${columns}`}>
      {Array.from({ length: rows }, (_, r) => (
        <div key={r} className="flex gap-0.75">
          {Array.from({ length: columns }, (_, c) => (
            <span key={c} className={`rounded-[5px] border border-white/70 ${negative ? "bg-[#ff8f8f]" : "bg-gold"}`} style={{ width: side, height: side }} />
          ))}
        </div>
      ))}
    </div>
  );
}

/** How long a right answer stays before the next question (Kotlin's AutoAdvanceOnSuccess). */
const NEXT_AFTER = 900;

/**
 * Pekiştirme: three short questions after a region (Kotlin's AdventureReviewScreen), apart from stars and runs: the
 * grade's (lib/hunt/review.ts), or with no grade the Kotlin ones, where a wrong answer keeps its factor for the next
 * review. The hint once a question.
 */
export function ReviewView({
  kind,
  difficulty,
  grade,
  back,
  region,
}: {
  kind: ReviewKind;
  difficulty: 0 | 1 | 2;
  grade: number | null;
  back: string;
  region: string;
}) {
  const router = useRouter();
  const history = useReviewHistory(kind);
  const [seed, setSeed] = useState<number | null>(null);
  const [weak, setWeak] = useState<number | null>(null);
  const [index, setIndex] = useState(0);
  const [attempts, setAttempts] = useState(0);
  const [errors, setErrors] = useState(0);
  const [hints, setHints] = useState(0);
  const [solved, setSolved] = useState(false);
  const [hintShown, setHintShown] = useState(false);
  const [note, setNote] = useState<Note>(null);

  useEffect(() => {
    setWeak(readReviewHistory(kind).weak);
    setSeed(Date.now());
  }, [kind]);

  const questions = useMemo(
    () => (seed === null ? null : grade !== null ? createGradeReview(kind, grade, difficulty, seed) : createReview(kind, difficulty, seed, weak)),
    [kind, difficulty, grade, seed, weak],
  );
  const done = questions !== null && index >= questions.length;

  useEffect(() => {
    if (!solved || !questions) return;
    const timer = window.setTimeout(() => {
      if (index === questions.length - 1) saveReviewHistory(kind, recordReview(readReviewHistory(kind), errors, hints));
      setIndex(index + 1);
      setSolved(false);
      setHintShown(false);
      setNote(null);
      window.scrollTo({ top: 0 });
    }, NEXT_AFTER);
    return () => window.clearTimeout(timer);
  }, [solved, index, questions, kind, errors, hints]);

  const q = questions && !done ? questions[index] : null;
  const pick = (index: number) => {
    if (!q || solved) return;
    sounds.unlock();
    setAttempts(attempts + 1);
    if (index === q.answer) {
      sounds.correct();
      setSolved(true);
      setNote({ tone: "right", text: say(q.explanation) });
    } else {
      sounds.wrong();
      buzz(60);
      setErrors(errors + 1);
      saveReviewHistory(kind, noteError(readReviewHistory(kind), q.focus));
      setNote({ tone: "wrong", text: t("review.again", { hint: say(q.hint) }) });
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-md flex-1 flex-col gap-3 px-3.5 pb-8">
      <TopBar title={t("review.title", { region })} back={back} />
      <p className="-mt-2 text-sm text-ink-soft">{t("review.level", { tier: t(`tier.${difficulty}` as MessageKey) })}</p>
      <Road total={3} done={Math.min(3, index)} label={t("review.question", { n: Math.min(3, index + 1) })} />

      {q && (
        <>
          <section key={index} className="anim-fade flex flex-col gap-4 rounded-[22px] border border-line bg-card p-4">
            <p className="text-sm font-bold text-gold">{t("review.question", { n: index + 1 })}</p>
            <p className="text-xl leading-snug font-black">
              <NumText text={say(q.prompt)} />
            </p>
            {q.eq && (
              <p className="text-center text-2xl font-black text-gold tabular-nums">
                <NumText text={q.eq} />
              </p>
            )}
            {q.drawn && <Dots rows={q.groups} columns={q.perGroup} size={15} />}
            {/* Lists of factors and long expressions take a row each. */}
            <div className={`grid gap-2.5 ${q.options.some((o) => o.length > 12) ? "grid-cols-1" : "grid-cols-2"}`}>
              {q.options.map((o, i) => (
                <Tile
                  key={o}
                  state={solved && i === q.answer ? "chosen" : "idle"}
                  disabled={solved}
                  className={q.options.some((x) => x.length > 6) ? "text-lg" : ""}
                  onClick={() => pick(i)}
                >
                  <Num v={o} />
                </Tile>
              ))}
            </div>
          </section>
          <Feedback note={note} />
          {!solved && !hintShown && (
            <HintButton
              onClick={() => {
                setHintShown(true);
                setHints(hints + 1);
              }}
            />
          )}
          {hintShown && !solved && <Feedback note={{ tone: "hint", text: say(q.hint) }} />}
        </>
      )}

      {done && (
        <section className="anim-pop flex flex-col gap-2 rounded-[22px] border border-line bg-card p-5">
          <span className="flex size-11 items-center justify-center rounded-full bg-chosen text-gold">
            <CheckIcon size={26} />
          </span>
          <h2 className="text-2xl font-black text-gold">{t("review.done")}</h2>
          <p className="font-bold">{t("review.counts", { a: attempts, e: errors, h: hints })}</p>
          <p className="text-ink-soft">{t(errors > 0 || hints > 0 ? "review.comeBack" : "review.noHelp")}</p>
          <p className="text-sm text-ink-soft">{t("review.total", { n: history.reviews })}</p>
          <Button className="mt-3" onClick={() => goBack(router, back)}>
            {t("review.back")}
          </Button>
        </section>
      )}
    </div>
  );
}
