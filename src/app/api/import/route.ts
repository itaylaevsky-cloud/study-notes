// Import a session package (from Gemini, or Claude as a fallback).
// POST { text, confirm } : without confirm it only checks and returns the preview; with confirm it pushes.
import { checkPackage, extractJson } from "@/lib/pkg";
import { getRules, pushPackage } from "@/lib/server/study";
import { NotConfiguredError, isSchemaNotExposed } from "@/lib/server/db";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let body: { text?: unknown; confirm?: unknown };
  try {
    body = await request.json();
  } catch {
    return Response.json({ ok: false, errors: ["בקשה לא תקינה"] }, { status: 400 });
  }
  try {
    const rules = await getRules();
    let raw: unknown;
    try {
      raw = extractJson(String(body.text ?? ""));
    } catch (e) {
      return Response.json({ ok: false, errors: [(e as Error).message] });
    }
    const check = checkPackage(raw, rules?.version ?? 1);
    if (!check.ok) return Response.json(check);
    if (body.confirm !== true) return Response.json({ ok: true, summary: check.summary, warnings: check.warnings });
    try {
      const result = await pushPackage(check.pkg);
      return Response.json({ ok: true, pushed: true, result, summary: check.summary });
    } catch (e) {
      const msg = (e as Error).message;
      const dup = /duplicate key|sessions_course_id_kind_number_key/i.test(msg);
      return Response.json({
        ok: false,
        errors: [dup ? "המפגש הזה (אותו סוג ומספר) כבר קיים בקורס. בדוק את המספר בחבילה." : `השמירה נכשלה: ${msg}`],
      });
    }
  } catch (e) {
    if (e instanceof NotConfiguredError) return Response.json({ ok: false, errors: [e.message] }, { status: 503 });
    if (isSchemaNotExposed(e)) return Response.json({ ok: false, errors: ["צריך להוסיף את study ל-Exposed schemas ב-Supabase"] }, { status: 503 });
    console.error(e);
    return Response.json({ ok: false, errors: ["שגיאה בשרת"] }, { status: 500 });
  }
}
