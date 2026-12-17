// Student app: POST { report } -> saves this student's progress summary (stars per stage, XP, streak,
// practice days) for the staff screen. Only with a Google session; never answers or scores per question.
import { studentCourse } from "@/lib/mode";
import { viewer, saveProgress } from "@/lib/server/staff";
import { cleanProgressReport } from "@/lib/staff";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!studentCourse()) return Response.json({ error: "not found" }, { status: 404 });
  try {
    const v = await viewer();
    if (!v?.email) return Response.json({ ok: true, skipped: true });
    const text = await request.text();
    if (text.length > 20_000) return Response.json({ error: "too big" }, { status: 413 });
    const report = cleanProgressReport(JSON.parse(text)?.report);
    if (!report) return Response.json({ error: "bad report" }, { status: 400 });
    await saveProgress(v.email, report);
    return Response.json({ ok: true });
  } catch (e) {
    console.error("progress report", e);
    return Response.json({ error: "שגיאה בשרת" }, { status: 500 });
  }
}
