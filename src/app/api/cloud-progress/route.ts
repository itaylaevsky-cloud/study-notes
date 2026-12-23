// Student app: POST { course, owner, data } -> merges this phone's progress record into the cloud copy
// of the signed-in email and returns { data, owner }. When the phone's record was last synced with
// another account (owner differs), nothing is merged and the phone gets this account's record with
// replace: true. An open question whose time ran out is refunded here. Signed out: { skipped: true }. Only the student course and the staff preview course.
import { previewCourse, studentCourse } from "@/lib/mode";
import { viewer } from "@/lib/server/staff";
import { cleanProgress } from "@/lib/cloudProgress";
import { loadCloud, mergeCloud, ownerTag } from "@/lib/server/cloud";
import { settleExpired } from "@/lib/server/openQuestions";
import type { Progress } from "@/lib/localProgress";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const student = studentCourse();
  if (!student) return Response.json({ error: "not found" }, { status: 404 });
  try {
    const v = await viewer();
    if (!v?.email) return Response.json({ ok: true, skipped: true });
    const text = await request.text();
    if (text.length > 400_000) return Response.json({ error: "too big" }, { status: 413 });
    const body = JSON.parse(text);
    const course = typeof body?.course === "string" ? body.course : "";
    if (course !== student && !(course === previewCourse() && v.staff)) return Response.json({ error: "bad course" }, { status: 400 });
    const data = cleanProgress(body?.data);
    if (!data) return Response.json({ error: "bad data" }, { status: 400 });
    const email = v.email;
    const owner = ownerTag(email);
    // A failed refund must not stop the sync; the next one tries again.
    const settled = (p: Progress) =>
      settleExpired(email, course, p).catch((e) => {
        console.error("open question refund", e);
        return p;
      });
    if (typeof body?.owner === "string" && body.owner && body.owner !== owner)
      return Response.json({ data: await settled(await loadCloud(email, course)), owner, replace: true });
    return Response.json({ data: await settled(await mergeCloud(email, course, data)), owner });
  } catch (e) {
    console.error("cloud progress", e);
    return Response.json({ error: "שגיאה בשרת" }, { status: 500 });
  }
}
