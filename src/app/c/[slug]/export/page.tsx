import { notFound } from "next/navigation";
import { TopBar } from "@/components/ui";
import { SetupNeeded } from "@/components/SetupNeeded";
import { getCourse, latestSheet } from "@/lib/server/study";
import { ExportScreen } from "./ExportScreen";

export const dynamic = "force-dynamic";

export default async function ExportPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ v?: string }> }) {
  const { slug } = await params;
  const { v } = await searchParams;
  let data;
  try {
    const course = await getCourse(slug);
    if (!course) notFound();
    data = { course, sheet: await latestSheet(course.id) };
  } catch (e) {
    if ((e as { digest?: string })?.digest?.startsWith("NEXT_")) throw e;
    return (
      <main>
        <TopBar back={`/c/${slug}/sheet`} title="ייצוא" />
        <SetupNeeded error={e} />
      </main>
    );
  }
  const { course, sheet } = data;
  const version = Number(v) > 0 ? Number(v) : sheet?.version;
  return (
    <main>
      <TopBar back={`/c/${course.slug}/sheet`} title={`ייצוא דף הסיכום${version ? ` (גרסה ${version})` : ""}`} />
      {version ? <ExportScreen slug={course.slug} version={version} /> : <p className="py-10 text-center text-muted">אין עדיין דף סיכום</p>}
    </main>
  );
}
