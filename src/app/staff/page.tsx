// Student app, staff only: statistics, feedback inbox and the course list.
import { notFound } from "next/navigation";
import { TopBar } from "@/components/ui";
import { StaffPanel } from "@/components/StaffPanel";
import { previewCourse, shopEnabled, studentCourse } from "@/lib/mode";
import { answersFor, listQuestions } from "@/lib/server/openQuestions";
import type { OpenCourseData } from "@/components/StaffOpenQuestions";
import { listFeedback, staffStats, staffViewer } from "@/lib/server/staff";
import { pushReach, sentMessages } from "@/lib/server/messages";

export const dynamic = "force-dynamic";

/** The weekly open question of each course where the shop is on (the staging course before release). */
async function openData(slug: string): Promise<OpenCourseData[]> {
  const list = [
    { slug, label: "הקורס הפעיל" },
    { slug: previewCourse() ?? "", label: "תצוגה מקדימה" },
  ].filter((c) => c.slug && shopEnabled(c.slug));
  return Promise.all(
    list.map(async (c) => {
      const questions = await listQuestions(c.slug).catch(() => []);
      return { ...c, questions, answers: await answersFor(questions.map((q) => q.id)) };
    }),
  );
}

export default async function StaffPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const slug = studentCourse();
  const v = slug ? await staffViewer() : null;
  if (!slug || !v) notFound();
  const [stats, feedback, sent, reach, open, sp] = await Promise.all([staffStats(slug), listFeedback(), sentMessages(), pushReach(), openData(slug), searchParams]);
  return (
    <main>
      <TopBar back="/settings" title="מסך הצוות" />
      <StaffPanel stats={stats} feedback={feedback} sent={sent} reach={reach} me={v.email} open={open} initialTab={sp.tab} />
    </main>
  );
}
