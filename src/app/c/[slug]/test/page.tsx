import { notFound } from "next/navigation";
import { TopBar } from "@/components/ui";
import { SetupNeeded } from "@/components/SetupNeeded";
import { TestRunner } from "@/components/TestRunner";
import { conceptTitles, getCourse, getSession, reviewQuestions, sessionQuestions } from "@/lib/server/study";
import { kindLabel } from "@/lib/types";

export const dynamic = "force-dynamic";

/** /c/[slug]/test = a review test (10 questions); ?s=<session id> = that session's test. */
export default async function TestPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ s?: string }> }) {
  const { slug } = await params;
  const { s } = await searchParams;
  let data;
  try {
    const course = await getCourse(slug);
    if (!course) notFound();
    const session = s ? await getSession(s) : null;
    if (s && (!session || session.course.id !== course.id)) notFound();
    const [questions, concepts] = await Promise.all([session ? sessionQuestions(session.session.id) : reviewQuestions(course.id), conceptTitles(course.id)]);
    data = { course, session, questions, concepts };
  } catch (e) {
    if ((e as { digest?: string })?.digest?.startsWith("NEXT_")) throw e;
    return (
      <main>
        <TopBar back={`/c/${slug}`} title="מבחן" />
        <SetupNeeded error={e} />
      </main>
    );
  }
  const { course, session, questions, concepts } = data;
  const title = session ? `מבחן: ${kindLabel(session.session.kind)} ${session.session.number}` : `מבחן חזרה: ${course.name_he}`;
  return (
    <main>
      <TopBar back={session ? `/s/${session.session.id}` : `/c/${course.slug}`} title={title} />
      <TestRunner
        slug={course.slug}
        kind={session ? "session" : "review"}
        title={title}
        questions={questions}
        concepts={concepts}
        againHref={session ? `/c/${course.slug}/test?s=${session.session.id}` : `/c/${course.slug}/test`}
      />
    </main>
  );
}
