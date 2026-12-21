// Student app: POST multipart { course, question, owner, data, body, photo0..photo2 } -> sends an answer
// to this week's open question and pays PRICES.open XP from the cloud progress record (src/lib/server/openQuestions.ts).
// Returns { data } (the merged record, which the phone saves) or { error }.
import { previewCourse, shopEnabled, studentCourse } from "@/lib/mode";
import { viewer } from "@/lib/server/staff";
import { cleanProgress } from "@/lib/cloudProgress";
import { ownerTag } from "@/lib/server/cloud";
import { submitAnswer } from "@/lib/server/openQuestions";
import { MAX_ANSWER, MAX_PHOTOS, MAX_PHOTO_BYTES } from "@/lib/openQuestion";

export const dynamic = "force-dynamic";

const MIME = new Set(["image/jpeg", "image/png", "image/webp"]);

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
    const photos: { mime: string; bytes: Uint8Array }[] = [];
    for (let n = 0; n < MAX_PHOTOS; n++) {
      const f = form.get(`photo${n}`);
      if (!f || typeof f === "string") continue;
      if (!MIME.has(f.type)) return Response.json({ error: "אפשר לצרף רק תמונות" }, { status: 415 });
      if (f.size > MAX_PHOTO_BYTES) return Response.json({ error: "תמונה גדולה מדי" }, { status: 413 });
      photos.push({ mime: f.type, bytes: new Uint8Array(await f.arrayBuffer()) });
    }
    if (!body && !photos.length) return Response.json({ error: "צריך לכתוב תשובה או לצרף תמונה" }, { status: 400 });
    const r = await submitAnswer({ email: v.email, name: v.name, course, questionId: Number(form.get("question")), body, photos, progress });
    if (!r.ok) return Response.json({ error: r.error }, { status: r.status });
    return Response.json({ data: r.data, id: r.id });
  } catch (e) {
    console.error("open answer", e);
    return Response.json({ error: "השליחה נכשלה. שום XP לא ירד. נסו שוב." }, { status: 500 });
  }
}
