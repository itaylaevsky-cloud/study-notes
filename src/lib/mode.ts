// Student mode: the same code deployed a second time for Itay's students, locked to one course.
// Turned on by the env var STUDENT_COURSE (the course slug) in that Vercel project only.
// In student mode there is no import, no hand edits, no versions, no rules, no reminders, and test
// results stay on each phone (src/lib/localProgress.ts) instead of the database.
// Pure functions (no Next imports), so the proxy and the tests can use them.

export function studentCourse(): string | null {
  return process.env.STUDENT_COURSE?.trim() || null;
}

/**
 * The hidden staging course of the student app (the next version of the course, built before release).
 * Only staff can open it; students are sent to the one course. PREVIEW_COURSE, default "<course>-next".
 */
export function previewCourse(): string | null {
  const student = studentCourse();
  if (!student) return null;
  return process.env.PREVIEW_COURSE?.trim() || `${student}-next`;
}

/**
 * The shop and the weekly open question (student app). On for the live course and the staging course.
 * SHOP_COURSES (comma separated slugs) narrows it; "none" turns it off everywhere without a code change.
 */
export function shopEnabled(slug: string): boolean {
  if (!studentCourse()) return false;
  const list = process.env.SHOP_COURSES?.trim();
  if (list) return list.split(",").map((s) => s.trim()).includes(slug);
  return slug === studentCourse() || slug === previewCourse();
}

/** Paths that do not exist in student mode (owner tools and server-side progress). The hand edit of the
 *  cheat sheet is allowed through: its route lets only staff in (src/lib/server/staff.ts). */
export function blockedForStudents(path: string): boolean {
  return (
    path === "/import" ||
    path === "/guests" ||
    path.startsWith("/api/guests") ||
    path.startsWith("/api/import") ||
    path.startsWith("/api/rules") ||
    path.startsWith("/api/context/") ||
    path.startsWith("/api/attempt") ||
    path.startsWith("/api/push") ||
    path.startsWith("/api/backup/") ||
    path === "/api/fig/upload" ||
    /^\/api\/sheet\/[^/]+\/restore$/.test(path) ||
    /^\/c\/[^/]+\/(versions|topics)$/.test(path)
  );
}

/** In student mode, a course page of another course goes back to the one course. The staging course
 *  (`preview`) is let through: its pages and routes check for staff themselves (server/courseAccess.ts). */
export function otherCourse(path: string, slug: string, preview: string | null = null): boolean {
  const m = /^\/(?:c|api\/pdf|api\/sheet)\/([^/]+)/.exec(path);
  if (!m) return false;
  const s = decodeURIComponent(m[1]);
  return s !== slug && s !== preview;
}

/** The course slug of a course path ("/c/<slug>/..."), or null. */
export function courseOfPath(path: string): string | null {
  const m = /^\/c\/([^/]+)/.exec(path);
  return m ? decodeURIComponent(m[1]) : null;
}

/** The app's name (home screen, tab title, login). NEXT_PUBLIC_APP_NAME, e.g. "אנליזה הרמונית" for students. */
export function appName(): string {
  return process.env.NEXT_PUBLIC_APP_NAME?.trim() || "סיכומים";
}
