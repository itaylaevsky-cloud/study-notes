// Student app, staff only: statistics, feedback inbox and the course list.
import { notFound } from "next/navigation";
import { TopBar } from "@/components/ui";
import { StaffPanel } from "@/components/StaffPanel";
import { studentCourse } from "@/lib/mode";
import { listFeedback, staffStats, staffViewer } from "@/lib/server/staff";
import { pushReach, sentMessages } from "@/lib/server/messages";

export const dynamic = "force-dynamic";

export default async function StaffPage() {
  const slug = studentCourse();
  if (!slug || !(await staffViewer())) notFound();
  const [stats, feedback, sent, reach] = await Promise.all([staffStats(slug), listFeedback(), sentMessages(), pushReach()]);
  return (
    <main>
      <TopBar back="/settings" title="מסך הצוות" />
      <StaffPanel stats={stats} feedback={feedback} sent={sent} reach={reach} />
    </main>
  );
}
