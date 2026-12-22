import { TopicView } from "@/components/learn/TopicView";
import { topicsFor } from "@/lib/learn/catalog";

/** Every grade's topics are pages of the static app. */
export const dynamicParams = false;
export function generateStaticParams() {
  return [1, 2, 3, 4, 5, 6, 7, 8].flatMap((grade) => topicsFor(grade).map((topic) => ({ id: topic.id })));
}

export default async function TopicPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <TopicView id={id} />;
}
