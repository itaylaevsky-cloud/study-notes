// GET: the PDF build state of the course. POST: start a build of the latest sheet version by
// dispatching the GitHub Action "compile-pdf" (needs GITHUB_TOKEN in Vercel, see SETUP_GUIDE.md).
import { NextResponse } from "next/server";
import { getPdfStatus, latestSheet, setPdfStatus } from "@/lib/server/study";
import { openCourse } from "@/lib/server/courseAccess";
import { studentCourse } from "@/lib/mode";
import { currentGuest } from "@/lib/server/guests";

export const dynamic = "force-dynamic";

function repo(): string | null {
  if (process.env.GITHUB_REPO) return process.env.GITHUB_REPO.trim();
  const owner = process.env.VERCEL_GIT_REPO_OWNER;
  const slug = process.env.VERCEL_GIT_REPO_SLUG;
  return owner && slug ? `${owner}/${slug}` : null;
}

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const course = await openCourse(slug);
  if (!course) return NextResponse.json({ error: "קורס לא נמצא" }, { status: 404 });
  const [status, sheet] = await Promise.all([getPdfStatus(course.id), latestSheet(course.id)]);
  return NextResponse.json({ status, latestVersion: sheet?.version ?? null }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  try {
    const course = await openCourse(slug);
    if (!course) return NextResponse.json({ error: "קורס לא נמצא" }, { status: 404 });
    const sheet = await latestSheet(course.id);
    if (!sheet) return NextResponse.json({ error: "אין עדיין דף סיכום" }, { status: 400 });

    const token = process.env.GITHUB_TOKEN?.trim();
    const r = repo();
    if (!token || !r) {
      return NextResponse.json({ error: "חסר GITHUB_TOKEN ב-Vercel, אז אי אפשר להפעיל את הקומפילציה. ההוראות במדריך ההתקנה." }, { status: 400 });
    }

    const current = await getPdfStatus(course.id);
    // Students and guests can start a build only when the PDF is missing or older than the sheet.
    if ((studentCourse() || (await currentGuest())) && current?.status === "done" && current.sheet_version === sheet.version) return NextResponse.json({ ok: true, already: true });
    const busy = current && (current.status === "queued" || current.status === "running") && Date.now() - new Date(current.requested_at).getTime() < 15 * 60_000;
    if (busy) return NextResponse.json({ ok: true, already: true });

    await setPdfStatus(course.id, { sheet_version: sheet.version, status: "queued", error: null, requested_at: new Date().toISOString(), finished_at: null });
    const res = await fetch(`https://api.github.com/repos/${r}/actions/workflows/compile-pdf.yml/dispatches`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "Content-Type": "application/json",
      },
      // target picks which database the Action reads and writes (the student app has its own).
      body: JSON.stringify({ ref: "main", inputs: { slug: course.slug, target: studentCourse() ? "student" : "main" } }),
    });
    if (!res.ok) {
      const detail = (await res.text()).slice(0, 300);
      const msg = `GitHub סירב להפעיל את הקומפילציה (${res.status}). בדוק את GITHUB_TOKEN ב-Vercel. ${detail}`;
      await setPdfStatus(course.id, { status: "failed", error: msg, finished_at: new Date().toISOString() });
      return NextResponse.json({ error: msg }, { status: 502 });
    }
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: (e as Error).message || "שגיאה בשרת" }, { status: 500 });
  }
}
