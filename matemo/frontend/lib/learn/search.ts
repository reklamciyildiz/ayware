import { t, type MessageKey } from "../i18n";
import { topicsFor, type Area, type Topic } from "./catalog";

/**
 * Finding a topic (Kotlin's LearnTabScreen: "Konu, kavram veya kazanım ara" and the area chips). A topic matches when
 * the words are in its title, summary, area, outcomes or lesson titles. Turkish letters are folded, so "carpma" finds
 * "Çarpma" (a child types without them); Kotlin matched them as typed. (Selim, 7 December 2026.)
 */
const FOLD: Record<string, string> = { ç: "c", ğ: "g", ı: "i", ö: "o", ş: "s", ü: "u", â: "a", î: "i", û: "u" };

/** Lower case the Turkish way, then without Turkish letters, spaces squeezed. */
export function fold(text: string): string {
  return text
    .toLocaleLowerCase("tr-TR")
    .replace(/[çğıöşüâîû]/g, (c) => FOLD[c])
    .replace(/\s+/g, " ")
    .trim();
}

/** Everything a topic can be found by, folded. */
export function topicHaystack(topic: Topic): string {
  const text = (part: string) => t(`${topic.text}.${part}` as MessageKey);
  const lessons = topic.lessons.map((id) => t(`lesson.${id}.title` as MessageKey));
  return fold([text("title"), text("summary"), t(`learn.area.${topic.area}` as MessageKey), text("a"), text("b"), ...lessons].join(" "));
}

/** The grade's topics the query finds, in catalogue order; every word must be found. A blank query finds none. */
export function searchTopics(grade: number, query: string): Topic[] {
  const words = fold(query.slice(0, 80)).split(" ").filter(Boolean);
  if (words.length === 0) return [];
  return topicsFor(grade).filter((topic) => {
    const hay = topicHaystack(topic);
    return words.every((word) => hay.includes(word));
  });
}

/** The topic list's filters: one area or all, and only the topics with a lesson not yet finished. */
export interface TopicFilter {
  area: Area | null;
  left: boolean;
}

export function filterTopics(topics: Topic[], filter: TopicFilter, done: (lessonId: string) => boolean): Topic[] {
  return topics.filter(
    (topic) => (filter.area === null || topic.area === filter.area) && (!filter.left || topic.lessons.some((id) => !done(id))),
  );
}
