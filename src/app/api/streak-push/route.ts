// Student app only: streak reminders.
// GET: the public key phones subscribe with.
// POST { subscription, report, test? }: subscribe this phone (test sends one notification to it).
// POST { endpoint, report }: a lesson ended; update the phone's last practice day and streak.
// DELETE { endpoint }: unsubscribe.
import { studentCourse } from "@/lib/mode";
import { publicKey, removeSubscription, reportStreak, saveStreakSubscription, testStreakReminder } from "@/lib/server/push";
import { cleanReport } from "@/lib/streakReminder";
import { viewer } from "@/lib/server/staff";

export const dynamic = "force-dynamic";

const notHere = () => Response.json({ error: "not found" }, { status: 404 });

export async function GET() {
  if (!studentCourse()) return notHere();
  try {
    return Response.json({ publicKey: await publicKey() });
  } catch (e) {
    console.error(e);
    return Response.json({ error: "שגיאה בשרת" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const slug = studentCourse();
  if (!slug) return notHere();
  try {
    const text = await request.text();
    if (text.length > 4000) return Response.json({ error: "too big" }, { status: 413 });
    const body = JSON.parse(text);
    const report = cleanReport(body?.report);
    if (!report) return Response.json({ error: "bad report" }, { status: 400 });
    const email = (await viewer().catch(() => null))?.email ?? null;
    if (body.subscription) {
      await saveStreakSubscription(body.subscription, report, email);
      if (body.test) await testStreakReminder(body.subscription.endpoint, `/c/${slug}`);
    } else if (typeof body.endpoint === "string") {
      await reportStreak(body.endpoint, report, email);
    } else return Response.json({ error: "bad request" }, { status: 400 });
    return Response.json({ ok: true });
  } catch (e) {
    console.error(e);
    return Response.json({ error: "ההרשמה נכשלה" }, { status: 400 });
  }
}

export async function DELETE(request: Request) {
  if (!studentCourse()) return notHere();
  try {
    const { endpoint } = await request.json();
    if (typeof endpoint === "string") await removeSubscription(endpoint);
  } catch {}
  return Response.json({ ok: true });
}
