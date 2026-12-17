// Student app: POST -> "the app is open" (every 2 minutes while visible), for "active now" on the
// staff screen. Only the time is kept (students.last_seen).
import { studentCourse } from "@/lib/mode";
import { touchPresence, viewer } from "@/lib/server/staff";

export const dynamic = "force-dynamic";

export async function POST() {
  if (!studentCourse()) return Response.json({ error: "not found" }, { status: 404 });
  try {
    const v = await viewer();
    if (v?.email) await touchPresence(v.email);
    return Response.json({ ok: true });
  } catch (e) {
    console.error("presence", e);
    return Response.json({ ok: false }, { status: 500 });
  }
}
