"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { gameName } from "@/components/games";
import { TopBar } from "@/components/game/GameParts";
import { CheckIcon, ChevronRightIcon, GamepadIcon, LockIcon } from "@/components/icons";
import { t, type MessageKey } from "@/lib/i18n";
import { topicById } from "@/lib/learn/catalog";
import { canOpenLesson, useLessonOpen } from "@/lib/learn/access";
import { openLesson, useLearn } from "@/lib/learn/progress";
import { premiumPath, usePremiumHidden } from "@/lib/premium";
import { useHydrated } from "@/lib/storage";
import { ConceptExplorer } from "./ConceptExplorer";
import { AREA_ACCENT, lessonTitle, TopicCover, topicText } from "./parts";

/**
 * A topic (Kotlin's CurriculumTopicDetail): what it teaches, its concept explorer where it has one, its lessons in
 * order, the game it is practised in.
 */
export function TopicView({ id }: { id: string }) {
  const topic = topicById(id);
  const state = useLearn();
  const hydrated = useHydrated();
  const router = useRouter();
  const canOpen = useLessonOpen();
  // Where Premium is hidden (the iPhone) only the lessons that open are listed; with none the section isn't there.
  const hidden = usePremiumHidden();
  if (!topic) return null;
  const lessons = hidden ? topic.lessons.filter(canOpen) : topic.lessons;
  const accent = AREA_ACCENT[topic.area];

  return (
    <main className="world min-h-dvh">
      <div className="mx-auto flex max-w-md flex-col px-4 pb-10">
        <TopBar title={topicText(topic.text, "title")} back="/learn" />
        <TopicCover area={topic.area} className="w-full rounded-[20px] border" />
        <p className="mt-3 text-sm font-bold" style={{ color: accent }}>
          {t(`learn.area.${topic.area}` as MessageKey)}
        </p>
        <p className="text-ink-soft">{topicText(topic.text, "summary")}</p>

        <section className="mt-5 rounded-[20px] border border-line bg-card p-4">
          <h2 className="mb-2 font-black text-gold">{t("learn.topic.outcomes")}</h2>
          <ul className="flex flex-col gap-2">
            {(["a", "b"] as const).map((part) => (
              <li key={part} className="flex gap-2.5 text-sm leading-5">
                <CheckIcon size={18} className="mt-0.5 shrink-0 text-[#67e8f9]" />
                {topicText(topic.text, part)}
              </li>
            ))}
          </ul>
        </section>

        <ConceptExplorer key={topic.id} topic={topic} />

        {!(hidden && lessons.length === 0) && (
          <section className="mt-5">
            <h2 className="mb-2 text-lg font-black">{t("learn.topic.lessons")}</h2>
            {lessons.length === 0 ? (
              <p className="text-ink-soft">{t("learn.topic.none")}</p>
            ) : (
              <ol className="flex flex-col gap-2">
                {lessons.map((lessonId, i) => {
                  const rec = hydrated ? state.lessons[lessonId] : undefined;
                  const stage = rec?.session && rec.session.stage !== 3 ? rec.session.stage : null;
                  const locked = !canOpen(lessonId);
                  return (
                    <li key={lessonId}>
                      <button
                        type="button"
                        onClick={() => {
                          if (!canOpenLesson(lessonId)) return router.push(premiumPath(`/learn/topic/${topic.id}`));
                          openLesson(lessonId);
                          router.push(`/learn/lesson/${lessonId}`);
                        }}
                        className="press flex min-h-16 w-full items-center gap-3 rounded-2xl border border-line bg-card px-3.5 py-2.5 text-left"
                      >
                        <span
                          className={`flex size-9 shrink-0 items-center justify-center rounded-full border-2 font-black ${
                            rec?.done ? "border-[#94f0d8] bg-[#94f0d8] text-[#082240]" : "border-[#3b6ea5] text-ink-soft"
                          }`}
                        >
                          {rec?.done ? <CheckIcon size={18} /> : locked ? <LockIcon size={16} /> : i + 1}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block leading-tight font-bold">{lessonTitle(lessonId)}</span>
                          <span className="block text-xs text-ink-soft">
                            {locked
                              ? t("premium.locked")
                              : stage !== null
                              ? t(`learn.stage.${stage}` as MessageKey)
                              : rec?.done
                                ? t("learn.lesson.done")
                                : t(`lesson.${lessonId}.example` as MessageKey)}
                          </span>
                        </span>
                        <ChevronRightIcon size={20} className="shrink-0 text-ink-soft" />
                      </button>
                    </li>
                  );
                })}
              </ol>
            )}
          </section>
        )}

        {topic.game && (
          <Link
            href={`/games/${topic.game}`}
            className="press mt-5 inline-flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-tone px-5 font-bold"
          >
            <GamepadIcon size={22} className="text-[#67e8f9]" />
            {t("learn.game", { game: gameName(topic.game) })}
          </Link>
        )}
      </div>
    </main>
  );
}
