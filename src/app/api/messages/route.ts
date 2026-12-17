// Student app: GET -> unread staff messages for this student; POST { id } -> mark one read.
import { studentCourse } from "@/lib/mode";
import { viewer } from "@/lib/server/staff";
import { markRead, unreadMessages } from "@/lib/server/messages";
import { ensureSettled } from "@/lib/server/leagues";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!studentCourse()) return Response.json({ error: "not found" }, { status: 404 });
  try {
    const v = await viewer();
    if (!v?.email) return Response.json({ messages: [] });
    // A new week's winners are announced as soon as anyone opens the map, not only the leagues tab.
    await ensureSettled().catch((e) => console.error("settle", e));
    return Response.json({ messages: await unreadMessages(v.email) });
  } catch (e) {
    console.error("messages", e);
    return Response.json({ messages: [] });
  }
}

export async function POST(request: Request) {
  if (!studentCourse()) return Response.json({ error: "not found" }, { status: 404 });
  try {
    const v = await viewer();
    const id = Number((await request.json())?.id);
    if (v?.email && Number.isInteger(id)) await markRead(id, v.email);
    return Response.json({ ok: true });
  } catch (e) {
    console.error("message read", e);
    return Response.json({ ok: false }, { status: 500 });
  }
}
