// Save a finished test: POST { slug, kind, answers: [{ question_id, concept_key, correct }] }.
// The database function updates every concept's strength in the same transaction.
import { recordAttempt } from "@/lib/server/study";
import { openCourse } from "@/lib/server/courseAccess";
import type { Answer } from "@/lib/quiz";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let b: { slug?: unknown; kind?: unknown; answers?: unknown };
  try {
    b = await request.json();
  } catch {
    return Response.json({ error: "בקשה לא תקינה" }, { status: 400 });
  }
  const kind = b.kind === "session" || b.kind === "review" || b.kind === "exam" ? b.kind : null;
  const answers = Array.isArray(b.answers)
    ? (b.answers as Record<string, unknown>[])
        .filter((a) => a && typeof a.question_id === "string" && typeof a.correct === "boolean")
        .map((a): Answer => ({ question_id: a.question_id as string, concept_key: typeof a.concept_key === "string" ? a.concept_key : null, correct: a.correct as boolean }))
    : [];
  if (typeof b.slug !== "string" || !kind || answers.length === 0 || answers.length > 500) return Response.json({ error: "בקשה לא תקינה" }, { status: 400 });
  try {
    const course = await openCourse(b.slug);
    if (!course) return Response.json({ error: "קורס לא נמצא" }, { status: 404 });
    return Response.json(await recordAttempt(course.id, kind, answers));
  } catch (e) {
    console.error(e);
    return Response.json({ error: "השמירה נכשלה" }, { status: 500 });
  }
}
