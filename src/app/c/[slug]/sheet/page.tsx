import Link from "next/link";
import { notFound } from "next/navigation";
import { Notice, TopBar, btn, formatDate } from "@/components/ui";
import { SetupNeeded } from "@/components/SetupNeeded";
import { SheetView } from "@/components/SheetView";
import { RestoreButton } from "@/components/RestoreButton";
import { studentCourse } from "@/lib/mode";
import { currentGuest } from "@/lib/server/guests";
import { staffViewer } from "@/lib/server/staff";
import { getSheetVersion, latestSheet, listSessions } from "@/lib/server/study";
import { openCourse } from "@/lib/server/courseAccess";

export const dynamic = "force-dynamic";

export default async function SheetPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ v?: string; q?: string }> }) {
  const { slug } = await params;
  const { v: vParam, q } = await searchParams;
  const student = !!studentCourse();
  const staff = student && !!(await staffViewer().catch(() => null));
  const guest = await currentGuest();
  const v = student || guest ? undefined : vParam; // students and guests always see the current version
  let data;
  try {
    const course = await openCourse(slug);
    if (!course) notFound();
    const [latest, sessions] = await Promise.all([latestSheet(course.id), listSessions(course.id)]);
    const wanted = Number(v);
    const old = Number.isInteger(wanted) && wanted > 0 && latest && wanted !== latest.version ? await getSheetVersion(course.id, wanted) : null;
    data = { course, latest, old, sessions };
  } catch (e) {
    if ((e as { digest?: string })?.digest?.startsWith("NEXT_")) throw e;
    return (
      <main>
        <TopBar back={`/c/${slug}`} title="דף הסיכום" />
        <SetupNeeded error={e} />
      </main>
    );
  }
  const { course, latest, old, sessions } = data;
  const shown = old ?? latest;
  const links = Object.fromEntries(sessions.map((s) => [`${s.kind}-${s.number}`, `/s/${s.id}`]));
  return (
    <main className="no-page-in">
      <TopBar back={`/c/${course.slug}`} title={shown?.content.title ?? `דף סיכום: ${course.name_he}`} />
      {old && latest && (
        <Notice title={`זו גרסה ${old.version} מ-${formatDate(old.created_at)}, לא הנוכחית (${latest.version})`}>
          <div className="mt-2 flex flex-wrap gap-2">
            <Link href={`/c/${course.slug}/sheet`} className={btn.ghost}>
              לגרסה הנוכחית
            </Link>
            <RestoreButton slug={course.slug} version={old.version} />
          </div>
        </Notice>
      )}
      {shown ? (
        <SheetView
          key={shown.version}
          sheet={shown.content}
          sessionLinks={links}
          slug={course.slug}
          version={shown.version}
          editable={!old && !guest && (!student || staff)}
          personal={student}
          initialQuery={q}
          toolbar={
            <div className="flex gap-2 text-[14px]">
              {!student && !guest && (
                <Link href={`/c/${course.slug}/versions`} className={`${btn.ghost} flex-1 !py-2.5`}>
                  גרסאות ({latest?.version})
                </Link>
              )}
              <Link href={`/c/${course.slug}/pdf`} className={`${btn.ghost} flex-1 !py-2.5`}>
                PDF
              </Link>
            </div>
          }
        />
      ) : (
        <p className="py-10 text-center text-muted">עוד אין דף סיכום לקורס הזה</p>
      )}
    </main>
  );
}
