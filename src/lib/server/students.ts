// Who signed in to the student app with Google (email, name, first and last sign-in, count),
// and the course list that decides who may sign in (study.roster, migration 009).
import "server-only";
import { db, dbConfigured } from "./db";

export async function recordStudentLogin(email: string, name: string): Promise<void> {
  if (!dbConfigured()) return;
  const { error } = await db().rpc("record_student_login", { p_email: email, p_name: name });
  if (error) throw new Error(error.message);
}

/** Is the course list empty, and is this email on it? Throws if the database cannot answer. */
export async function rosterStatus(email: string): Promise<{ empty: boolean; listed: boolean }> {
  if (!dbConfigured()) return { empty: true, listed: false };
  const [all, me] = await Promise.all([
    db().from("roster").select("email", { count: "exact", head: true }),
    db().from("roster").select("email").eq("email", email.toLowerCase()).maybeSingle(),
  ]);
  if (all.error) throw new Error(all.error.message);
  if (me.error) throw new Error(me.error.message);
  return { empty: (all.count ?? 0) === 0, listed: !!me.data };
}
