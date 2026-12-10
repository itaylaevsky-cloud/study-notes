// Once a day in the evening (Vercel Cron, vercel.json): remind to do a review test if none was done today.
// Protected by CRON_SECRET when it is set in Vercel (Vercel sends it as a Bearer token).
import { dbConfigured } from "@/lib/server/db";
import { notifyAll } from "@/lib/server/push";
import { reviewDue } from "@/lib/server/study";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET?.trim();
  if (secret && request.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  if (!dbConfigured()) return Response.json({ ok: false, error: "not configured" }, { status: 503 });
  try {
    const due = await reviewDue();
    const sent = due ? await notifyAll({ title: "סיכומים", body: "עוד לא עשית היום מבחן חזרה. 10 שאלות, כמה דקות.", url: "/", tag: "study-daily" }) : 0;
    return Response.json({ ok: true, due, sent, at: new Date().toISOString() });
  } catch (e) {
    console.error(e);
    return Response.json({ ok: false }, { status: 500 });
  }
}
