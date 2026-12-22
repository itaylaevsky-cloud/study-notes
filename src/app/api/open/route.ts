// Student app: POST multipart { course, question, owner, data, body, photo0..photo2 } -> sends an answer
// to this week's open question and pays PRICES.open XP from the cloud progress record (src/lib/server/openQuestions.ts).
// Returns { data } (the merged record, which the phone saves) or { error }.
import { previewCourse, shopEnabled, studentCourse } from "@/lib/mode";
import { viewer } from "@/lib/server/staff";
import { cleanProgress } from "@/lib/cloudProgress";
import { ownerTag } from "@/lib/server/cloud";
import { submitAnswer } from "@/lib/server/openQuestions";
import { MAX_ANSWER, readPhotos } from "@/lib/openQuestion";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const student = studentCourse();
  if (!student) return Response.json({ error: "not found" }, { status: 404 });
  try {
    const v = await viewer();
    if (!v?.email) return Response.json({ error: "צריך להתחבר עם חשבון האוניברסיטה כדי לשלוח" }, { status: 401 });
    const form = await request.formData();
    const course = String(form.get("course") ?? "");
    if (!(course === student || (course === previewCourse() && v.staff)) || !shopEnabled(course)) return Response.json({ error: "לא זמין" }, { status: 404 });
    if (String(form.get("owner") ?? "") !== ownerTag(v.email)) return Response.json({ error: "ההתקדמות עוד לא סונכרנה עם החשבון. פתחו את המפה ונסו שוב." }, { status: 409 });
    const progress = cleanProgress(JSON.parse(String(form.get("data") ?? "null")));
    if (!progress) return Response.json({ error: "בקשה לא תקינה" }, { status: 400 });
    const body = String(form.get("body") ?? "").trim();
    if (body.length > MAX_ANSWER) return Response.json({ error: `התשובה ארוכה מדי (עד ${MAX_ANSWER} תווים)` }, { status: 400 });
    const photos = await readPhotos(form);
    if ("error" in photos) return Response.json({ error: photos.error }, { status: photos.status });
    if (!body && !photos.length) return Response.json({ error: "צריך לכתוב תשובה או לצרף תמונה" }, { status: 400 });
    const r = await submitAnswer({ email: v.email, name: v.name, course, questionId: Number(form.get("question")), body, photos, progress });
    if (!r.ok) return Response.json({ error: r.error }, { status: r.status });
    return Response.json({ data: r.data, id: r.id });
  } catch (e) {
    console.error("open answer", e);
    return Response.json({ error: "השליחה נכשלה. שום XP לא ירד. נסו שוב." }, { status: 500 });
  }
}
