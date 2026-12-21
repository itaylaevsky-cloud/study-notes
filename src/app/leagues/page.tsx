// Student app: the leagues tab.
import { notFound } from "next/navigation";
import { TopBar } from "@/components/ui";
import { LeaguesScreen } from "@/components/LeaguesScreen";
import { shopEnabled, studentCourse } from "@/lib/mode";

export const dynamic = "force-dynamic";

export default function LeaguesPage() {
  const slug = studentCourse();
  if (!slug) notFound();
  return (
    <main>
      <TopBar title="ליגות" />
      <LeaguesScreen slug={slug} shop={shopEnabled(slug)} />
    </main>
  );
}
