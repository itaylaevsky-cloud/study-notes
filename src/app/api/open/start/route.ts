// Student app: POST { course, question, owner, data } -> buys this week's open question for PRICES.open XP and
// starts its clock (startQuestion). Returns { data }, the merged record, which the phone saves; the question
// itself comes with the next load of the shop page.
import { studentCourse } from "@/lib/mode";
import { cleanProgress } from "@/lib/cloudProgress";
import { openRequest } from "@/lib/server/openRequest";
import { startQuestion } from "@/lib/server/openQuestions";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!studentCourse()) return Response.json({ error: "not found" }, { status: 404 });
  try {
    const text = await request.text();
    if (text.length > 400_000) return Response.json({ error: "too big" }, { status: 413 });
    const b = JSON.parse(text);
    const course = String(b?.course ?? "");
    const who = await openRequest(course, String(b?.owner ?? ""));
    if (who instanceof Response) return who;
    const progress = cleanProgress(b?.data);
    if (!progress || !Number.isInteger(b?.question)) return Response.json({ error: "בקשה לא תקינה" }, { status: 400 });
    const r = await startQuestion({ ...who, course, questionId: b.question, progress });
    return r.ok ? Response.json({ data: r.data }) : Response.json({ error: r.error }, { status: r.status });
  } catch (e) {
    console.error("open question start", e);
    return Response.json({ error: "הפתיחה נכשלה. נסו שוב." }, { status: 500 });
  }
}
