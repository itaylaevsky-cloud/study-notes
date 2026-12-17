// Staff only. PATCH { id, read } marks a feedback message read or unread; DELETE { id } removes it.
import { deleteFeedback, setFeedbackRead, staffViewer } from "@/lib/server/staff";

export const dynamic = "force-dynamic";

async function idFrom(request: Request): Promise<{ id: number; read?: boolean } | null> {
  try {
    const b = await request.json();
    return Number.isInteger(b?.id) ? { id: b.id, read: typeof b.read === "boolean" ? b.read : undefined } : null;
  } catch {
    return null;
  }
}

export async function PATCH(request: Request) {
  if (!(await staffViewer())) return Response.json({ error: "רק למתרגל" }, { status: 403 });
  const b = await idFrom(request);
  if (!b || b.read === undefined) return Response.json({ error: "בקשה לא תקינה" }, { status: 400 });
  await setFeedbackRead(b.id, b.read);
  return Response.json({ ok: true });
}

export async function DELETE(request: Request) {
  if (!(await staffViewer())) return Response.json({ error: "רק למתרגל" }, { status: 403 });
  const b = await idFrom(request);
  if (!b) return Response.json({ error: "בקשה לא תקינה" }, { status: 400 });
  await deleteFeedback(b.id);
  return Response.json({ ok: true });
}
