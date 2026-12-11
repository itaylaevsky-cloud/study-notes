// Weekly backup source for the Apps Script in backup/ (it saves this JSON into the owner's Google Drive).
// Needs BACKUP_TOKEN in Vercel; the script sends it as a Bearer token.
import { db, must } from "@/lib/server/db";

export const dynamic = "force-dynamic";

const TABLES = ["rules", "courses", "sessions", "concepts", "cheat_sheets", "questions", "attempts", "concept_scores"] as const;

export async function GET(request: Request) {
  const token = process.env.BACKUP_TOKEN?.trim();
  if (!token) return Response.json({ error: "BACKUP_TOKEN is not set in Vercel" }, { status: 503 });
  if (request.headers.get("authorization") !== `Bearer ${token}`) return Response.json({ error: "unauthorized" }, { status: 401 });
  try {
    const out: Record<string, unknown> = { app: "study-notes", exported_at: new Date().toISOString() };
    for (const t of TABLES) {
      // Page through in case a table grows past one response.
      const rows: unknown[] = [];
      for (let from = 0; ; from += 1000) {
        const page = must(await db().from(t).select("*").range(from, from + 999)) as unknown[];
        rows.push(...page);
        if (page.length < 1000) break;
      }
      out[t] = rows;
    }
    return Response.json(out, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error(e);
    return Response.json({ error: "export failed" }, { status: 500 });
  }
}
