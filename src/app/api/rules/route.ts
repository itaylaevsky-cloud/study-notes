// STUDY_RULES.md as stored in the database, for pasting into the Gemini Gem's instructions.
import { getRules } from "@/lib/server/study";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const rules = await getRules();
    if (!rules) return new Response("אין כללים במסד הנתונים", { status: 404 });
    return new Response(rules.content_md, { headers: { "Content-Type": "text/markdown; charset=utf-8", "Cache-Control": "no-store" } });
  } catch (e) {
    console.error(e);
    return new Response("שגיאה בשרת", { status: 500 });
  }
}
