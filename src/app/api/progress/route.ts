// Student app: POST { device, report } -> saves this device's progress summary (stars per stage, XP, streak,
// practice days) for the staff screen. Only with a Google session; never answers or scores per question.
import { studentCourse } from "@/lib/mode";
import { viewer, saveProgress } from "@/lib/server/staff";
import { cleanDevice, cleanProgressReport } from "@/lib/staff";
import { saveWeekXp } from "@/lib/server/leagues";
import { weekStart } from "@/lib/leagues";
import { israelDay } from "@/lib/streakReminder";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!studentCourse()) return Response.json({ error: "not found" }, { status: 404 });
  try {
    const v = await viewer();
    if (!v?.email) return Response.json({ ok: true, skipped: true });
    const text = await request.text();
    if (text.length > 20_000) return Response.json({ error: "too big" }, { status: 413 });
    const body = JSON.parse(text);
    const report = cleanProgressReport(body?.report);
    if (!report) return Response.json({ error: "bad report" }, { status: 400 });
    const device = cleanDevice(body?.device);
    await saveProgress(v.email, device, report);
    // This week's XP for the leagues (only the current week, Israel time, is accepted).
    const w = body?.week;
    if (w && typeof w.start === "string" && w.start === weekStart(israelDay(new Date())) && Number.isFinite(w.xp))
      await saveWeekXp(v.email, device, w.start, Math.max(0, Math.min(100_000, Math.round(w.xp))));
    return Response.json({ ok: true });
  } catch (e) {
    console.error("progress report", e);
    return Response.json({ error: "שגיאה בשרת" }, { status: 500 });
  }
}
