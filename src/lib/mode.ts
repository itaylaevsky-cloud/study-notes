// Student mode: the same code deployed a second time for Itay's students, locked to one course.
// Turned on by the env var STUDENT_COURSE (the course slug) in that Vercel project only.
// In student mode there is no import, no hand edits, no versions, no rules, no reminders, and test
// results stay on each phone (src/lib/localProgress.ts) instead of the database.
// Pure functions (no Next imports), so the proxy and the tests can use them.

export function studentCourse(): string | null {
  return process.env.STUDENT_COURSE?.trim() || null;
}

/** Paths that do not exist in student mode (owner tools and server-side progress). The hand edit of the
 *  cheat sheet is allowed through: its route lets only staff in (src/lib/server/staff.ts). */
export function blockedForStudents(path: string): boolean {
  return (
    path === "/import" ||
    path.startsWith("/api/import") ||
    path.startsWith("/api/rules") ||
    path.startsWith("/api/context/") ||
    path.startsWith("/api/attempt") ||
    path.startsWith("/api/push") ||
    path.startsWith("/api/backup/") ||
    path === "/api/fig/upload" ||
    /^\/api\/sheet\/[^/]+\/restore$/.test(path) ||
    /^\/c\/[^/]+\/versions$/.test(path)
  );
}

/** In student mode, a course page of another course goes back to the one course. */
export function otherCourse(path: string, slug: string): boolean {
  const m = /^\/(?:c|api\/pdf|api\/sheet)\/([^/]+)/.exec(path);
  return !!m && decodeURIComponent(m[1]) !== slug;
}

/** The app's name (home screen, tab title, login). NEXT_PUBLIC_APP_NAME, e.g. "אנליזה הרמונית" for students. */
export function appName(): string {
  return process.env.NEXT_PUBLIC_APP_NAME?.trim() || "סיכומים";
}
