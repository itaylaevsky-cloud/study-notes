// Undo: bring back an older version of the cheat sheet. It is copied as a new version, so nothing is lost.
// POST { version } -> { version: the new version number }.
import { SheetConflictError, getCourse, getSheetVersion, latestSheet, saveSheetVersion } from "@/lib/server/study";

export const dynamic = "force-dynamic";

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  let v: unknown;
  try {
    v = (await request.json()).version;
  } catch {
    v = null;
  }
  if (!Number.isInteger(v)) return Response.json({ error: "בקשה לא תקינה" }, { status: 400 });
  try {
    const course = await getCourse(slug);
    if (!course) return Response.json({ error: "קורס לא נמצא" }, { status: 404 });
    const [old, latest] = await Promise.all([getSheetVersion(course.id, v as number), latestSheet(course.id)]);
    if (!old || !latest) return Response.json({ error: "הגרסה לא נמצאה" }, { status: 404 });
    if (old.version === latest.version) return Response.json({ version: latest.version });
    const version = await saveSheetVersion(course.id, latest.version, old.content, `restore-${old.version}`, false);
    return Response.json({ version });
  } catch (e) {
    if (e instanceof SheetConflictError) return Response.json({ error: e.message }, { status: 409 });
    console.error(e);
    return Response.json({ error: "שגיאה בשרת" }, { status: 500 });
  }
}
