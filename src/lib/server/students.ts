// Who signed in to the student app with Google (email, name, first and last sign-in, count),
// and the course list that decides who may sign in (study.roster, migration 009).
import "server-only";
import { db, dbConfigured } from "./db";

export async function recordStudentLogin(email: string, name: string): Promise<void> {
  if (!dbConfigured()) return;
  const { error } = await db().rpc("record_student_login", { p_email: email, p_name: name });
  if (error) throw new Error(error.message);
}

/** Is this email on the course list (or is the list empty)? Throws if the database cannot answer,
 *  so the sign-in fails closed. */
export async function rosterAllows(email: string): Promise<boolean> {
  if (!dbConfigured()) return true;
  const { data, error } = await db().rpc("roster_allows", { p_email: email });
  if (error) throw new Error(error.message);
  return data === true;
}
