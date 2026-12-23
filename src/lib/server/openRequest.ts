// The checks shared by the two student requests of the weekly open question (/api/open/start and /api/open):
// signed in, a course where the shop is on, and a phone whose record belongs to this account.
import "server-only";
import { previewCourse, shopEnabled, studentCourse } from "../mode";
import { viewer } from "./staff";
import { ownerTag } from "./cloud";

export async function openRequest(course: string, owner: string): Promise<{ email: string; name: string } | Response> {
  const v = await viewer();
  if (!v?.email) return Response.json({ error: "צריך להתחבר עם חשבון האוניברסיטה" }, { status: 401 });
  if (!(course === studentCourse() || (course === previewCourse() && v.staff)) || !shopEnabled(course)) return Response.json({ error: "לא זמין" }, { status: 404 });
  if (owner !== ownerTag(v.email)) return Response.json({ error: "ההתקדמות עוד לא סונכרנה עם החשבון. פתחו את המפה ונסו שוב." }, { status: 409 });
  return { email: v.email, name: v.name };
}
