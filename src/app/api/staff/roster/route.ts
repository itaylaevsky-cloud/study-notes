// Staff only. POST { text } adds emails to the course list (one per line, optional names);
// DELETE { email } removes a student (staff rows are never removed here).
import { addToRoster, removeFromRoster, staffViewer } from "@/lib/server/staff";
import { parseRosterInput } from "@/lib/staff";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!(await staffViewer())) return Response.json({ error: "רק למתרגל" }, { status: 403 });
  let text = "";
  try {
    text = String((await request.json())?.text ?? "");
  } catch {
    return Response.json({ error: "בקשה לא תקינה" }, { status: 400 });
  }
  if (text.length > 200_000) return Response.json({ error: "יותר מדי בבת אחת" }, { status: 413 });
  const { ok, bad } = parseRosterInput(text);
  try {
    const added = await addToRoster(ok);
    return Response.json({ added, already: ok.length - added, bad });
  } catch (e) {
    console.error("roster add", e);
    return Response.json({ error: "השמירה נכשלה" }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  if (!(await staffViewer())) return Response.json({ error: "רק למתרגל" }, { status: 403 });
  let email = "";
  try {
    email = String((await request.json())?.email ?? "");
  } catch {}
  if (!email.includes("@")) return Response.json({ error: "בקשה לא תקינה" }, { status: 400 });
  const removed = await removeFromRoster(email);
  return Response.json({ removed });
}
