// Student app: POST { body } -> a feedback message to the staff (seen only on the staff screen).
import { studentCourse } from "@/lib/mode";
import { addFeedback, viewer } from "@/lib/server/staff";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!studentCourse()) return Response.json({ error: "not found" }, { status: 404 });
  try {
    const v = await viewer();
    if (!v?.email) return Response.json({ error: "צריך להתחבר עם חשבון האוניברסיטה כדי לשלוח" }, { status: 401 });
    const body = String((await request.json())?.body ?? "").trim();
    if (!body) return Response.json({ error: "ההודעה ריקה" }, { status: 400 });
    if (body.length > 2000) return Response.json({ error: "ההודעה ארוכה מדי (עד 2000 תווים)" }, { status: 400 });
    if (!(await addFeedback(v.email, v.name, body))) return Response.json({ error: "שלחתם הרבה הודעות היום. אפשר לשלוח שוב מחר." }, { status: 429 });
    return Response.json({ ok: true });
  } catch (e) {
    console.error("feedback", e);
    return Response.json({ error: "השליחה נכשלה. נסו שוב." }, { status: 500 });
  }
}
