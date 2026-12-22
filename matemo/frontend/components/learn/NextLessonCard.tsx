"use client";

import { useRouter } from "next/navigation";
import { ChevronRightIcon } from "@/components/icons";
import { t, type MessageKey } from "@/lib/i18n";
import { topicOfLesson } from "@/lib/learn/catalog";
import { useLessonOpen } from "@/lib/learn/access";
import { nextLesson, openLesson, useLearn } from "@/lib/learn/progress";
import { lessonTitle, TopicCover } from "./parts";

/**
 * Home's way into Öğren (the Kotlin home's recommendation cards led there too): the next lesson, where it stands, its
 * topic's picture. A tap opens the lesson itself.
 */
export function NextLessonCard({ grade }: { grade: number }) {
  const state = useLearn();
  const router = useRouter();
  const id = nextLesson(state, grade, useLessonOpen());
  if (!id) return null;
  const rec = state.lessons[id];
  const stage = rec?.session?.stage ?? (rec?.done ? 3 : 0);
  const topic = topicOfLesson(grade, id);
  return (
    <button
      type="button"
      onClick={() => {
        openLesson(id);
        router.push(`/learn/lesson/${id}`);
      }}
      className="press flex w-full items-center gap-3 rounded-2xl border border-line bg-card p-2 pr-3 text-left"
    >
      {topic && <TopicCover area={topic.area} className="w-36 shrink-0 rounded-xl" />}
      <span className="min-w-0 flex-1">
        <span className="block text-xs font-bold text-[#67e8f9]">{t("learn.next")}</span>
        <span className="mt-0.5 line-clamp-2 text-lg leading-tight font-black">{lessonTitle(id)}</span>
        <span className="mt-0.5 block truncate text-xs text-ink-soft">{t(`learn.stage.${stage}` as MessageKey)}</span>
      </span>
      <ChevronRightIcon size={20} className="shrink-0 text-ink-soft" />
    </button>
  );
}
