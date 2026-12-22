"use client";

import Link from "next/link";
import { CheckIcon } from "@/components/icons";
import { t, type MessageKey } from "@/lib/i18n";
import { useLessonOpen } from "@/lib/learn/access";
import type { Area, Topic } from "@/lib/learn/catalog";
import { usePremiumHidden } from "@/lib/premium";
import { TopicArt } from "./TopicArt";

/** Shared pieces of the Öğren pages. */
export const lessonTitle = (id: string) => t(`lesson.${id}.title` as MessageKey);
export const topicText = (text: string, part: "title" | "summary" | "a" | "b") => t(`${text}.${part}` as MessageKey);

export const AREA_ACCENT: Record<Area, string> = {
  numbers: "#90ddf2",
  operations: "#ffd18a",
  geometry: "#ccbcff",
  data: "#8ee1be",
  algebra: "#ffbade",
  review: "#ffd49c",
};

/** A topic's cover: its area's scene, drawn (`TopicArt`). */
export function TopicCover({ area, className = "" }: { area: Area; className?: string }) {
  return <TopicArt area={area} className={className} />;
}

/**
 * A topic in the topic grid (Öğren and its search): cover, title, lessons done. `finished` is null until hydrated. Where
 * Premium is hidden (the iPhone) only the lessons that open count; a topic with none shows no count.
 */
export function TopicCard({ topic, finished }: { topic: Topic; finished: number | null }) {
  const hidden = usePremiumHidden();
  const canOpen = useLessonOpen();
  const of = hidden ? topic.lessons.filter(canOpen).length : topic.lessons.length;
  const all = finished !== null && of > 0 && finished === of;
  return (
    <Link href={`/learn/topic/${topic.id}`} className="press flex h-full flex-col overflow-hidden rounded-[18px] border border-line bg-card">
      <TopicCover area={topic.area} className="w-full" />
      <span className="flex flex-1 flex-col gap-1.5 p-2.5">
        <span className="leading-tight font-black">{topicText(topic.text, "title")}</span>
        <span className="mt-auto flex items-center gap-2 text-xs text-ink-soft tabular-nums">
          {all ? <CheckIcon size={14} className="text-gold" /> : null}
          {finished !== null && of > 0 ? `${finished}/${of}` : ""}
          {of > 0 && <Progress value={finished !== null ? finished / of : 0} color={AREA_ACCENT[topic.area]} />}
        </span>
      </span>
    </Link>
  );
}

/** A thin bar for a share done. */
export function Progress({ value, color = "#8ce7df" }: { value: number; color?: string }) {
  return (
    <span className="block h-1.5 w-full overflow-hidden rounded-full bg-[#0e3652]">
      <span className="block h-full rounded-full transition-[width]" style={{ width: `${Math.round(value * 100)}%`, background: color }} />
    </span>
  );
}
