import { notFound } from "next/navigation";
import { TopBar } from "@/components/ui";
import { SetupNeeded } from "@/components/SetupNeeded";
import { SheetView } from "@/components/SheetView";
import { getCourse, latestSheet, listSessions } from "@/lib/server/study";

export const dynamic = "force-dynamic";

export default async function SheetPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  let data;
  try {
    const course = await getCourse(slug);
    if (!course) notFound();
    const [sheet, sessions] = await Promise.all([latestSheet(course.id), listSessions(course.id)]);
    data = { course, sheet, sessions };
  } catch (e) {
    if ((e as { digest?: string })?.digest?.startsWith("NEXT_")) throw e;
    return (
      <main>
        <TopBar back={`/c/${slug}`} title="דף הסיכום" />
        <SetupNeeded error={e} />
      </main>
    );
  }
  const { course, sheet, sessions } = data;
  const links = Object.fromEntries(sessions.map((s) => [`${s.kind}-${s.number}`, `/s/${s.id}`]));
  return (
    <main>
      <TopBar back={`/c/${course.slug}`} title={sheet?.content.title ?? `דף סיכום: ${course.name_he}`} />
      {sheet ? <SheetView sheet={sheet.content} sessionLinks={links} /> : <p className="py-10 text-center text-muted">עוד אין דף סיכום לקורס הזה</p>}
    </main>
  );
}
