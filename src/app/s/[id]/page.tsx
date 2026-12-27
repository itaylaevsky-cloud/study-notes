import { notFound } from "next/navigation";
import Link from "next/link";
import { TopBar, btn, card, formatDate } from "@/components/ui";
import { SetupNeeded } from "@/components/SetupNeeded";
import { Box } from "@/components/Box";
import { Md } from "@/components/Md";
import { getSession } from "@/lib/server/study";
import { kindLabel } from "@/lib/types";
import { studentCourse } from "@/lib/mode";
import { currentGuest } from "@/lib/server/guests";

export const dynamic = "force-dynamic";

export default async function SessionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const guest = await currentGuest();
  let data;
  try {
    data = await getSession(id);
    if (!data || (guest && !guest.courses.includes(data.course.slug))) notFound();
  } catch (e) {
    if ((e as { digest?: string })?.digest?.startsWith("NEXT_")) throw e;
    return (
      <main>
        <TopBar back="/" title="מפגש" />
        <SetupNeeded error={e} />
      </main>
    );
  }
  const { session: s, course, concepts, questions } = data;
  return (
    <main>
      <TopBar back={`/c/${course.slug}`} title={`${kindLabel(s.kind)} ${s.number}`} />
      <h1 className="text-xl font-bold text-accent" dir="auto">
        {s.title}
      </h1>
      <p className="mt-1 text-[14px] text-muted">
        {course.name_he}
        {s.session_date ? ` · ${formatDate(s.session_date)}` : ""}
        {studentCourse() || guest ? "" : ` · נוצר ב-${s.made_by === "gemini" ? "Gemini" : "Claude"}`} · {questions} שאלות
      </p>

      {s.summary && (
        <div className={`${card} mt-4 p-4`}>
          <Md>{s.summary}</Md>
        </div>
      )}

      {questions > 0 && (
        <Link href={`/c/${course.slug}/test?s=${s.id}`} className={`${btn.primary} mt-4 w-full`}>
          מבחן על המפגש
        </Link>
      )}

      {concepts.length > 0 && (
        <section className="mt-6 space-y-3">
          <h2 className="text-lg font-bold text-accent">מה נלמד ({concepts.length})</h2>
          {concepts.map((c) => (
            <Box key={c.key} kind={c.box_type} title={c.title} md={c.body_md} />
          ))}
        </section>
      )}

      {s.transcript_md && (
        <details className={`${card} mt-6 p-4`}>
          <summary className="font-bold text-accent">התמליל המלא של החומר</summary>
          <Md dir="auto" className="mt-3">
            {s.transcript_md}
          </Md>
          {!guest && s.source_files?.length ? <p className="mt-3 text-[12.5px] text-muted" dir="ltr">{s.source_files.join(", ")}</p> : null}
        </details>
      )}
    </main>
  );
}
