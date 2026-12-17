// Student app staff tools on the server: who is looking (student or staff), progress reports from
// phones, feedback, the course list and the staff screen's numbers.
// Staff = signed in with the app password (the owner), or a Google session whose email has role
// "staff" in study.roster.
import "server-only";
import { cookies } from "next/headers";
import { db, must } from "./db";
import { AUTH_COOKIE, authToken, passwordEnabled, sameToken } from "../auth";
import { USER_COOKIE, sessionFrom } from "../googleAuth";
import { studentCourse } from "../mode";
import { buildStats, type ProgressReport, type RosterEntry, type Stats } from "../staff";
import { israelDay } from "../streakReminder";
import { conceptTitles, getCourse, getRoadmap } from "./study";

export type Viewer = { email: string | null; name: string; staff: boolean; password: boolean };

/** The person behind this request, from the cookies. Null if nobody is signed in. */
export async function viewer(): Promise<Viewer | null> {
  const jar = await cookies();
  const session = await sessionFrom(jar.get(USER_COOKIE)?.value);
  let password = false;
  if (passwordEnabled()) password = sameToken(jar.get(AUTH_COOKIE)?.value, await authToken(process.env.APP_PASSWORD!));
  if (!session && !password) return null;
  let staff = password;
  if (!staff && session) {
    const { data } = await db().from("roster").select("role").eq("email", session.email).maybeSingle();
    staff = data?.role === "staff";
  }
  return { email: session?.email ?? null, name: session?.name ?? "", staff, password };
}

/** Staff in the student app, or null (then the caller answers 403 / not found). */
export async function staffViewer(): Promise<Viewer | null> {
  if (!studentCourse()) return null;
  const v = await viewer();
  return v?.staff ? v : null;
}

export async function saveProgress(email: string, r: ProgressReport): Promise<void> {
  must(await db().from("student_progress").upsert({ email, ...r, updated_at: new Date().toISOString() }));
}

/** Saves one feedback message; false when this email sent too many today (10). */
export async function addFeedback(email: string, name: string, body: string): Promise<boolean> {
  const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const { count } = await db().from("feedback").select("id", { count: "exact", head: true }).eq("email", email).gte("created_at", since);
  if ((count ?? 0) >= 10) return false;
  must(await db().from("feedback").insert({ email, name, body }));
  return true;
}

export type FeedbackRow = { id: number; email: string; name: string; body: string; created_at: string; read: boolean };

export async function listFeedback(): Promise<FeedbackRow[]> {
  return must(await db().from("feedback").select("id, email, name, body, created_at, read").order("created_at", { ascending: false }).limit(500)) as FeedbackRow[];
}

export async function setFeedbackRead(id: number, read: boolean): Promise<void> {
  must(await db().from("feedback").update({ read }).eq("id", id));
}

export async function deleteFeedback(id: number): Promise<void> {
  must(await db().from("feedback").delete().eq("id", id));
}

export async function unreadFeedback(): Promise<number> {
  const { count } = await db().from("feedback").select("id", { count: "exact", head: true }).eq("read", false);
  return count ?? 0;
}

export async function addToRoster(entries: RosterEntry[]): Promise<number> {
  if (!entries.length) return 0;
  const rows = must(await db().from("roster").upsert(entries, { onConflict: "email", ignoreDuplicates: true }).select("email")) as { email: string }[];
  return rows.length;
}

/** Removes a student from the course list (never a staff member, so nobody locks themselves out). */
export async function removeFromRoster(email: string): Promise<boolean> {
  const rows = must(await db().from("roster").delete().eq("email", email.toLowerCase()).eq("role", "student").select("email")) as { email: string }[];
  return rows.length > 0;
}

/** Everything the staff screen shows. */
export async function staffStats(slug: string): Promise<Stats> {
  const course = await getCourse(slug);
  const roadmap = course ? await getRoadmap(course.id, new Set(Object.keys(await conceptTitles(course.id)))) : null;
  const [roster, logins, progress] = await Promise.all([
    db().from("roster").select("email, first_name, last_name, role").limit(5000),
    db().from("students").select("email, name, last_login, logins").limit(5000),
    db().from("student_progress").select("email, stages, xp, streak, last_day, practice_days, lessons").limit(5000),
  ]);
  return buildStats(
    roadmap,
    must(roster) as { email: string; first_name: string; last_name: string; role: string }[],
    must(logins) as { email: string; name: string; last_login: string; logins: number }[],
    must(progress) as (ProgressReport & { email: string })[],
    israelDay(new Date()),
  );
}
