// The guests screen (owner only). POST { action, ... }:
// create { name, courses } -> { id, code } · update { id, name, courses, active } · reset { id } -> { code } · delete { id }
import { checkGuest } from "@/lib/guest";
import { courseChoices, createGuest, currentGuest, deleteGuest, resetGuestCode, updateGuest } from "@/lib/server/guests";
import { studentCourse } from "@/lib/mode";

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const bad = (error: string, status = 400) => Response.json({ error }, { status });

export async function POST(request: Request) {
  // The proxy already refuses guests here; checked again so this never rests on one place.
  if (studentCourse() || (await currentGuest())) return bad("לא זמין", 403);
  let b: Record<string, unknown>;
  try {
    b = (await request.json()) ?? {};
  } catch {
    return bad("בקשה לא תקינה");
  }
  const id = typeof b.id === "string" && UUID.test(b.id) ? b.id : null;
  if (b.action !== "create" && !id) return bad("בקשה לא תקינה");
  try {
    if (b.action === "reset") return Response.json({ code: await resetGuestCode(id!) });
    if (b.action === "delete") {
      await deleteGuest(id!);
      return Response.json({ ok: true });
    }
    if (b.action !== "create" && b.action !== "update") return bad("בקשה לא תקינה");
    const checked = checkGuest(b.name, b.courses, (await courseChoices()).map((c) => c.slug));
    if ("error" in checked) return bad(checked.error);
    if (b.action === "create") return Response.json(await createGuest(checked.name, checked.courses));
    if (typeof b.active !== "boolean") return bad("בקשה לא תקינה");
    await updateGuest(id!, { ...checked, active: b.active });
    return Response.json({ ok: true });
  } catch (e) {
    console.error(e);
    return bad("השמירה נכשלה", 500);
  }
}
