// Staff only. POST { to, title, body, link, push } -> a message to one student (to = email) or to
// everyone (to = null), shown on the map and optionally pushed. DELETE { id } -> remove a message.
import { studentCourse } from "@/lib/mode";
import { staffViewer } from "@/lib/server/staff";
import { deleteMessage, sendMessage } from "@/lib/server/messages";
import { cleanMessage, linkUrl, STAFF_ALL } from "@/lib/messages";
import { db } from "@/lib/server/db";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const v = await staffViewer();
  const slug = studentCourse();
  if (!v || !slug) return Response.json({ error: "רק לצוות" }, { status: 403 });
  try {
    const m = cleanMessage(await request.json());
    if ("error" in m) return Response.json({ error: m.error }, { status: 400 });
    const name = v.name || (v.role === "lecturer" ? "המרצה" : "המתרגל");
    const sender = { email: v.email ?? "staff", name };
    const url = linkUrl(m.link, slug);
    if (m.to === STAFF_ALL) {
      // One personal message to each staff member except the sender.
      const { data } = await db().from("roster").select("email").in("role", ["staff", "lecturer"]);
      const staff = ((data ?? []) as { email: string }[]).map((r) => r.email).filter((e) => e !== v.email);
      let pushed = 0;
      for (const email of staff) pushed += (await sendMessage({ ...m, to: email, url }, sender)).pushed;
      return Response.json({ ok: true, pushed, count: staff.length });
    }
    if (m.to) {
      const { data } = await db().from("roster").select("email").eq("email", m.to).maybeSingle();
      if (!data) return Response.json({ error: "המייל הזה לא ברשימת הקורס" }, { status: 400 });
    }
    const r = await sendMessage({ ...m, url }, sender);
    return Response.json({ ok: true, ...r });
  } catch (e) {
    console.error("send message", e);
    return Response.json({ error: "השליחה נכשלה" }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  if (!(await staffViewer())) return Response.json({ error: "רק לצוות" }, { status: 403 });
  try {
    const id = Number((await request.json())?.id);
    if (!Number.isInteger(id)) return Response.json({ error: "בקשה לא תקינה" }, { status: 400 });
    await deleteMessage(id);
    return Response.json({ ok: true });
  } catch (e) {
    console.error("delete message", e);
    return Response.json({ error: "המחיקה נכשלה" }, { status: 500 });
  }
}
