import { notFound } from "next/navigation";
import { TopBar } from "@/components/ui";
import { SetupNeeded } from "@/components/SetupNeeded";
import { TopicPicker } from "@/components/TopicPicker";
import { topicCards } from "@/lib/server/study";
import { openCourse } from "@/lib/server/courseAccess";
import { studentCourse } from "@/lib/mode";

export const dynamic = "force-dynamic";

/** Questions by topic: pick topics, a kind of question and how many (owner's app only). */
export default async function TopicsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (studentCourse()) notFound();
  let data;
  try {
    const course = await openCourse(slug);
    if (!course) notFound();
    data = { course, topics: await topicCards(course.id) };
  } catch (e) {
    if ((e as { digest?: string })?.digest?.startsWith("NEXT_")) throw e;
    return (
      <main>
        <TopBar back={`/c/${slug}`} title="שאלות לפי נושא" />
        <SetupNeeded error={e} />
      </main>
    );
  }
  return (
    <main>
      <TopBar back={`/c/${data.course.slug}`} title="שאלות לפי נושא" />
      <TopicPicker slug={data.course.slug} topics={data.topics} />
    </main>
  );
}
