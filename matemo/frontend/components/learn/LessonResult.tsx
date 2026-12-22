"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/Button";
import { DailyNote } from "@/components/game/GameParts";
import { gameName } from "@/components/games";
import { BulbIcon, CheckIcon, CloseIcon, GamepadIcon, SchoolIcon } from "@/components/icons";
import { t } from "@/lib/i18n";
import { focusName } from "@/lib/learn/adaptive";
import { journeyById, LESSONS, questionCount, type Lesson } from "@/lib/learn/catalog";
import { canOpenLesson } from "@/lib/learn/access";
import { premiumHiddenHere } from "@/lib/premium";
import { openLesson, useLearn } from "@/lib/learn/progress";
import { question } from "@/lib/learn/questions";
import { useGrade } from "@/lib/profile";
import { sounds } from "@/lib/sound";
import { useHydrated } from "@/lib/storage";
import { lessonTitle } from "./parts";
import { QuestionArt } from "./QuestionArt";

/**
 * A finished lesson (the Kotlin app's end of LearningPracticeSection): the counts, how the concept question went, what
 * to work on, when to come back, the journey's next lesson, the game it is practised in, and the knowledge chest (one
 * more question, as many new ones as the child wants, nothing to win). Left out: the accuracy sentence and the "this
 * is not a certificate" notes.
 */
export function LessonResult({ id }: { id: string }) {
  const lesson = LESSONS[id];
  const router = useRouter();
  const hydrated = useHydrated();
  const grade = useGrade() ?? 1;
  const state = useLearn();
  const rec = state.lessons[id];
  const session = rec?.session;
  const finished = !!rec?.last && session?.stage === 3;

  // Nothing finished to show (the address opened directly): the lesson itself.
  useEffect(() => {
    if (hydrated && !finished) router.replace(`/learn/lesson/${id}`);
  }, [hydrated, finished, router, id]);

  if (!lesson || !hydrated || !finished || !rec?.last || !session) return <main className="world min-h-dvh" />;

  const last = rec.last;
  const journey = journeyById(grade, session.journey ?? null);
  const at = journey ? journey.lessons.indexOf(id) : -1;
  const following = journey && at >= 0 ? journey.lessons[at + 1] : undefined;
  // Where Premium is hidden (the iPhone) a next lesson that needs it isn't offered (this page draws once hydrated).
  const nextId = following && !(premiumHiddenHere() && !canOpenLesson(following)) ? following : undefined;
  const goNext = () => {
    if (!nextId || !journey) return;
    if (!canOpenLesson(nextId)) return router.push("/premium");
    openLesson(nextId, journey.id);
    router.replace(`/learn/lesson/${nextId}`);
  };

  const counts = [
    { icon: <SchoolIcon size={22} />, value: questionCount(lesson), label: t("learn.count.questions") },
    { icon: <CloseIcon size={22} />, value: last.wrong, label: t("learn.count.wrong") },
    { icon: <BulbIcon size={22} />, value: last.hints, label: t("learn.count.hints") },
  ];

  return (
    <main className="world min-h-dvh">
      <div className="pt-safe-8 mx-auto flex max-w-md flex-col px-5 pb-10">
        <div className="flex flex-col items-center text-center">
          <span className="anim-pop flex size-20 items-center justify-center rounded-full border-2 border-gold bg-tone text-gold">
            <CheckIcon size={44} />
          </span>
          <p className="mt-4 text-ink-soft">{lessonTitle(id)}</p>
          <h1 className="text-3xl font-black">{t("learn.done")}</h1>
        </div>

        <DailyNote />

        <ul className="mt-6 grid grid-cols-3 gap-2">
          {counts.map((c) => (
            <li key={c.label} className="flex flex-col items-center gap-1 rounded-2xl bg-card py-3">
              <span className="text-ink-soft">{c.icon}</span>
              <span className="text-xl font-black tabular-nums">{c.value}</span>
              <span className="text-xs text-ink-soft">{c.label}</span>
            </li>
          ))}
        </ul>

        <ul className="mt-4 flex flex-col gap-1.5 text-sm">
          <li className="rounded-xl bg-card px-3.5 py-2.5">
            {last.conceptErrors === 0 ? t("learn.result.concept") : t("learn.result.conceptAgain", { n: last.conceptErrors })}
          </li>
          {last.focus && <li className="rounded-xl bg-card px-3.5 py-2.5">{t("learn.result.focus", { focus: t(focusName(last.focus)) })}</li>}
          <li className="rounded-xl bg-card px-3.5 py-2.5 font-bold text-gold">
            {last.days === 1 ? t("learn.result.tomorrow") : t("learn.result.review", { n: last.days })}
          </li>
        </ul>

        {nextId && (
          <section className="mt-5 flex flex-col gap-2 rounded-[20px] border border-line bg-card p-4">
            <p className="text-sm font-bold text-gold">{t("learn.result.journeyNext")}</p>
            <p className="text-lg font-black">{lessonTitle(nextId)}</p>
            <Button className="mt-1 w-full" onClick={goNext}>
              {t("learn.result.nextGo")}
            </Button>
          </section>
        )}

        {lesson.game && (
          <Link href={`/games/${lesson.game}`} className="press mt-4 inline-flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-tone px-5 font-bold">
            <GamepadIcon size={22} className="text-[#67e8f9]" />
            {t("learn.game", { game: gameName(lesson.game) })}
          </Link>
        )}

        <Chest lesson={lesson} seed={session.seed} grade={grade} />

        <Button kind={nextId ? "quiet" : "main"} className="mt-6 w-full" onClick={() => router.replace("/learn")}>
          {t("learn.result.topics")}
        </Button>
      </div>
    </main>
  );
}

/** Bilgi sandığı: one question from the lesson's bank, new numbers on demand (Kotlin's LearningTransferChallenge). */
function Chest({ lesson, seed, grade }: { lesson: Lesson; seed: number; grade: number }) {
  const [round, setRound] = useState(0);
  const q = useMemo(() => question(lesson, seed + 1_102_117 + round * 71_011, 0), [lesson, seed, round]);
  const [chosen, setChosen] = useState<number | null>(null);
  const [misses, setMisses] = useState(0);
  const solved = chosen === q.answer;
  const explain = t(q.explain.key, q.explain.vars);

  const pick = (value: number) => {
    if (solved) return;
    setChosen(value);
    if (value === q.answer) sounds.correct();
    else {
      sounds.wrong();
      setMisses((m) => m + 1);
    }
  };

  return (
    <section className="mt-5 flex flex-col gap-3 rounded-[20px] border border-line bg-card p-4">
      <h2 className="font-black text-gold">{t("learn.chest.title")}</h2>
      <p key={round} className="anim-pop text-lg leading-7 font-bold">
        {t(q.prompt.key, q.prompt.vars)}
      </p>
      {q.visual && <QuestionArt visual={q.visual} grade={grade} />}
      <div className="grid grid-cols-2 gap-2">
        {q.choices.map((value) => {
          const lit = solved && value === q.answer;
          return (
            <button
              key={value}
              type="button"
              disabled={solved}
              onClick={() => pick(value)}
              className="press min-h-14 rounded-2xl border-2 text-xl font-black tabular-nums disabled:opacity-100"
              style={{ borderColor: lit ? "#85ffb8" : "#3b6ea5", background: lit ? "#187e6b" : "#1a3f78" }}
            >
              {value}
            </button>
          );
        })}
      </div>
      {chosen !== null && (
        <p className={`anim-fade text-sm leading-5 ${solved ? "text-[#adffe0]" : "text-[#ffe0b1]"}`}>
          {solved ? t("learn.chest.solved", { text: explain }) : misses >= 2 ? t("learn.chest.remember", { text: explain }) : t("learn.chest.notYet")}
        </p>
      )}
      {solved && (
        <Button
          kind="quiet"
          size="md"
          onClick={() => {
            setRound((r) => r + 1);
            setChosen(null);
            setMisses(0);
          }}
        >
          {t("learn.chest.new")}
        </Button>
      )}
    </section>
  );
}
