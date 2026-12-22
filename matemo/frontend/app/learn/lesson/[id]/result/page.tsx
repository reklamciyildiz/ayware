import { LessonResult } from "@/components/learn/LessonResult";
import { LESSONS } from "@/lib/learn/catalog";

export const dynamicParams = false;
export function generateStaticParams() {
  return Object.keys(LESSONS).map((id) => ({ id }));
}

export default async function LessonResultPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <LessonResult id={id} />;
}
