import { notFound } from "next/navigation";
import { TopBar } from "@/components/ui";
import { SetupNeeded } from "@/components/SetupNeeded";
import { getPdfStatus, latestSheet } from "@/lib/server/study";
import { openCourse } from "@/lib/server/courseAccess";
import { PdfScreen } from "./PdfScreen";

export const dynamic = "force-dynamic";

export default async function PdfPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  let data;
  try {
    const course = await openCourse(slug);
    if (!course) notFound();
    const [sheet, status] = await Promise.all([latestSheet(course.id), getPdfStatus(course.id)]);
    data = { course, latestVersion: sheet?.version ?? null, status };
  } catch (e) {
    if ((e as { digest?: string })?.digest?.startsWith("NEXT_")) throw e;
    return (
      <main>
        <TopBar back={`/c/${slug}/sheet`} title="PDF" />
        <SetupNeeded error={e} />
      </main>
    );
  }
  const { course, latestVersion, status } = data;
  return (
    <main>
      <TopBar back={`/c/${course.slug}/sheet`} title={`PDF: ${course.name_he}`} />
      {latestVersion ? (
        <PdfScreen slug={course.slug} latestVersion={latestVersion} initial={status} />
      ) : (
        <p className="py-10 text-center text-muted">אין עדיין דף סיכום</p>
      )}
    </main>
  );
}
