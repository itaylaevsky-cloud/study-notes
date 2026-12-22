import { notFound } from "next/navigation";
import { TopBar } from "@/components/ui";
import { SetupNeeded } from "@/components/SetupNeeded";
import { TestRunner } from "@/components/TestRunner";
import { StudentReviewTest } from "@/components/StudentProgress";
import { studentCourse } from "@/lib/mode";
import { conceptTitles, getRoadmap, getSession, reviewPool, reviewQuestions, sessionQuestions } from "@/lib/server/study";
import { openCourse } from "@/lib/server/courseAccess";
import type { Question } from "@/lib/quiz";
import { conceptUnits } from "@/lib/roadmap";
import { kindLabel } from "@/lib/types";

export const dynamic = "force-dynamic";

/** /c/[slug]/test = a review test (10 questions); ?s=<session id> = that session's test. */
export default async function TestPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ s?: string }> }) {
  const { slug } = await params;
  const { s } = await searchParams;
  const student = !!studentCourse();
  let data;
  try {
    const course = await openCourse(slug);
    if (!course) notFound();
    const session = s ? await getSession(s) : null;
    if (s && (!session || session.course.id !== course.id)) notFound();
    // Student mode: the review test is picked on the phone (its own weak topics), so send the whole pool.
    const pool = !session && student ? await reviewPool(course.id) : null;
    const [questions, concepts] = await Promise.all([
      pool ? ([] as Question[]) : session ? sessionQuestions(session.session.id) : reviewQuestions(course.id),
      conceptTitles(course.id),
    ]);
    // A review test mixes units, so each question says which unit it is from.
    const roadmap = pool ? await getRoadmap(course.id, new Set(Object.keys(concepts))) : null;
    data = { course, session, questions, concepts, pool, units: roadmap ? conceptUnits(roadmap) : undefined };
  } catch (e) {
    if ((e as { digest?: string })?.digest?.startsWith("NEXT_")) throw e;
    return (
      <main>
        <TopBar back={`/c/${slug}`} title="מבחן" />
        <SetupNeeded error={e} />
      </main>
    );
  }
  const { course, session, questions, concepts, pool, units } = data;
  const title = session ? `מבחן: ${kindLabel(session.session.kind)} ${session.session.number}` : `מבחן חזרה: ${course.name_he}`;
  return (
    <main>
      <TopBar back={session ? `/s/${session.session.id}` : `/c/${course.slug}`} title={title} />
      {pool ? (
        <StudentReviewTest slug={course.slug} title={title} questions={pool.questions} newest={pool.newest} concepts={concepts} units={units} />
      ) : (
      <TestRunner
        local={student}
        slug={course.slug}
        kind={session ? "session" : "review"}
        title={title}
        questions={questions}
        concepts={concepts}
        againHref={session ? `/c/${course.slug}/test?s=${session.session.id}` : `/c/${course.slug}/test`}
      />
      )}
    </main>
  );
}
