// Staff only, the weekly open question. POST { course, title, source, body, max_xp, closes_at } publishes
// a question and notifies the students; PATCH { id, score, xp, feedback } grades an answer; PUT { id } closes a question now;
// DELETE { id } deletes a question with its answers.
import { previewCourse, shopEnabled, studentCourse } from "@/lib/mode";
import { staffViewer } from "@/lib/server/staff";
import { cleanGrade, cleanOpenQuestion } from "@/lib/openQuestion";
import { closeQuestion, deleteQuestion, gradeAnswer, publishQuestion } from "@/lib/server/openQuestions";

export const dynamic = "force-dynamic";

const forbidden = () => Response.json({ error: "רק לצוות" }, { status: 403 });

async function json(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const b = await request.json();
    return b && typeof b === "object" ? b : null;
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  const v = await staffViewer();
  if (!v?.email) return forbidden();
  const b = await json(request);
  const course = typeof b?.course === "string" ? b.course : "";
  if (!(course === studentCourse() || course === previewCourse()) || !shopEnabled(course)) return Response.json({ error: "הקורס הזה לא פתוח לשאלה פתוחה" }, { status: 400 });
  const q = cleanOpenQuestion(b, new Date());
  if ("error" in q) return Response.json(q, { status: 400 });
  try {
    return Response.json(await publishQuestion(course, q, { email: v.email, name: v.name }));
  } catch (e) {
    console.error("open question", e);
    return Response.json({ error: "השמירה נכשלה" }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  const v = await staffViewer();
  if (!v?.email) return forbidden();
  const g = cleanGrade(await json(request));
  if ("error" in g) return Response.json(g, { status: 400 });
  try {
    await gradeAnswer(g, { email: v.email, name: v.name });
    return Response.json({ ok: true });
  } catch (e) {
    console.error("open grade", e);
    return Response.json({ error: "השמירה נכשלה" }, { status: 500 });
  }
}

async function byId(request: Request, f: (id: number) => Promise<void>) {
  if (!(await staffViewer())) return forbidden();
  const b = await json(request);
  if (!Number.isInteger(b?.id)) return Response.json({ error: "בקשה לא תקינה" }, { status: 400 });
  try {
    await f(b!.id as number);
    return Response.json({ ok: true });
  } catch (e) {
    console.error("open question", e);
    return Response.json({ error: "הפעולה נכשלה" }, { status: 500 });
  }
}

export const PUT = (request: Request) => byId(request, closeQuestion);
export const DELETE = (request: Request) => byId(request, deleteQuestion);
