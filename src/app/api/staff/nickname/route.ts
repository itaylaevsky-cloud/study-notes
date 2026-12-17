// Staff only. DELETE { email } -> replaces a student's league nickname with a neutral one.
import { staffViewer } from "@/lib/server/staff";
import { resetNickname } from "@/lib/server/leagues";

export const dynamic = "force-dynamic";

export async function DELETE(request: Request) {
  if (!(await staffViewer())) return Response.json({ error: "רק לצוות" }, { status: 403 });
  let email = "";
  try {
    email = String((await request.json())?.email ?? "");
  } catch {}
  if (!email.includes("@")) return Response.json({ error: "בקשה לא תקינה" }, { status: 400 });
  return Response.json({ reset: await resetNickname(email) });
}
