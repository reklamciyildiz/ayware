import { LessonView } from "@/components/learn/LessonView";
import { LESSONS } from "@/lib/learn/catalog";

/** Every lesson is a page of the static app. */
export const dynamicParams = false;
export function generateStaticParams() {
  return Object.keys(LESSONS).map((id) => ({ id }));
}

export default async function LessonPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <LessonView id={id} />;
}
