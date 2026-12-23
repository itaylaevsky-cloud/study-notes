// Student app: POST multipart { course, question, owner, body, photo0..photo2 } -> sends the one answer to an open
// question that was bought with /api/open/start, while its time is not up (submitAnswer). Returns { id } or { error }.
import { studentCourse } from "@/lib/mode";
import { openRequest } from "@/lib/server/openRequest";
import { submitAnswer } from "@/lib/server/openQuestions";
import { MAX_ANSWER, readPhotos } from "@/lib/openQuestion";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  // Taken before the photos are read, so a slow upload that began in time is not late.
  const arrivedAt = new Date();
  if (!studentCourse()) return Response.json({ error: "not found" }, { status: 404 });
  try {
    const form = await request.formData();
    const course = String(form.get("course") ?? "");
    const who = await openRequest(course, String(form.get("owner") ?? ""));
    if (who instanceof Response) return who;
    const body = String(form.get("body") ?? "").trim();
    if (body.length > MAX_ANSWER) return Response.json({ error: `התשובה ארוכה מדי (עד ${MAX_ANSWER} תווים)` }, { status: 400 });
    const photos = await readPhotos(form);
    if ("error" in photos) return Response.json({ error: photos.error }, { status: photos.status });
    if (!body && !photos.length) return Response.json({ error: "צריך לכתוב תשובה או לצרף תמונה" }, { status: 400 });
    const r = await submitAnswer({ ...who, course, questionId: Number(form.get("question")), body, photos, arrivedAt });
    return r.ok ? Response.json({ id: r.id }) : Response.json({ error: r.error }, { status: r.status });
  } catch (e) {
    console.error("open answer", e);
    return Response.json({ error: "השליחה נכשלה. נסו שוב." }, { status: 500 });
  }
}
