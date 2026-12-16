// Who signed in to the student app with Google: email, name, first and last sign-in, count.
import "server-only";
import { db, dbConfigured } from "./db";

export async function recordStudentLogin(email: string, name: string): Promise<void> {
  if (!dbConfigured()) return;
  const { error } = await db().rpc("record_student_login", { p_email: email, p_name: name });
  if (error) throw new Error(error.message);
}
