// Hand edit of one cheat sheet block. POST { baseVersion, section, block, title?, md } -> { version }.
// Saved as a new version marked hand_edited, so AI merges keep it and it can be undone.
// Student app: staff only.
import { editBlock } from "@/lib/sheetEdit";
import { SheetConflictError, latestSheet, saveSheetVersion } from "@/lib/server/study";
import { openCourse } from "@/lib/server/courseAccess";
import { studentCourse } from "@/lib/mode";
import { staffViewer } from "@/lib/server/staff";

export const dynamic = "force-dynamic";

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  // In the student app only staff may change the shared cheat sheet.
  if (studentCourse() && !(await staffViewer())) return Response.json({ error: "רק המתרגל יכול לערוך את הסיכום" }, { status: 403 });
  let b: { baseVersion?: unknown; section?: unknown; block?: unknown; title?: unknown; md?: unknown };
  try {
    b = await request.json();
  } catch {
    return Response.json({ error: "בקשה לא תקינה" }, { status: 400 });
  }
  if (![b.baseVersion, b.section, b.block].every(Number.isInteger) || typeof b.md !== "string") {
    return Response.json({ error: "בקשה לא תקינה" }, { status: 400 });
  }
  try {
    const course = await openCourse(slug);
    if (!course) return Response.json({ error: "קורס לא נמצא" }, { status: 404 });
    const latest = await latestSheet(course.id);
    if (!latest || latest.version !== b.baseVersion) return Response.json({ error: "הדף השתנה בינתיים. רענן ונסה שוב." }, { status: 409 });
    let content;
    try {
      content = editBlock(latest.content, { section: b.section as number, block: b.block as number }, { title: typeof b.title === "string" ? b.title : undefined, md: b.md });
    } catch {
      return Response.json({ error: "אי אפשר לשמור טקסט ריק" }, { status: 400 });
    }
    const version = await saveSheetVersion(course.id, latest.version, content, "yarden", true);
    return Response.json({ version });
  } catch (e) {
    if (e instanceof SheetConflictError) return Response.json({ error: e.message }, { status: 409 });
    console.error(e);
    return Response.json({ error: "שגיאה בשרת" }, { status: 500 });
  }
}
