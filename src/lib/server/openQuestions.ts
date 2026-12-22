// The weekly open question on the server (student app): staff publish questions, a student sends one
// answer per question for PRICES.open XP (charged in the cloud progress record), staff grade it and the XP
// goes back into that record. Tables in migration 019.
import "server-only";
import { db, must } from "./db";
import { byteaToBuffer } from "./study";
import { loadCloud, mergeCloud } from "./cloud";
import { sendMessage } from "./messages";
import { sendPushTo } from "./push";
import { EMPTY, type Progress } from "../localProgress";
import { balance, OPEN_MIN_STREAK, openPurchase, openStreakMissing, openXpId, PRICES } from "../shop";
import { currentQuestion, newQuestionMessage, type Grade, type MyAnswer, type NewOpenQuestion, type OpenAnswer, type OpenQuestion, type UploadedPhoto } from "../openQuestion";
import { israelDay } from "../streakReminder";
import { studentCourse } from "../mode";

const Q_COLS = "id, course, title, source, body, photos, max_xp, opens_at, closes_at, created_at";
const A_COLS = "id, question_id, email, name, body, photos, cost, status, score, xp, feedback, graded_by, graded_at, created_at";

const hex = (bytes: Uint8Array) => "\\x" + Buffer.from(bytes).toString("hex");

export async function listQuestions(course: string, limit = 30): Promise<OpenQuestion[]> {
  return must(await db().from("open_questions").select(Q_COLS).eq("course", course).order("opens_at", { ascending: false }).limit(limit)) as OpenQuestion[];
}

export async function activeQuestion(course: string): Promise<OpenQuestion | null> {
  return currentQuestion(await listQuestions(course, 10), new Date());
}

/**
 * Publishes a question and tells the students (a card on the map, and a push to phones with reminders on).
 * The staging course is open to staff only, so there only the publisher gets the message, as a sample.
 * A message that fails does not undo the question: `notified` is false then.
 */
export async function publishQuestion(course: string, q: NewOpenQuestion, photos: UploadedPhoto[], by: { email: string; name: string }): Promise<{ id: number; notified: boolean }> {
  const row = must(await db().from("open_questions").insert({ course, ...q, photos: photos.length, created_by: by.email }).select("id").single()) as { id: number };
  try {
    for (const [n, p] of photos.entries()) must(await db().from("open_question_photos").insert({ question_id: row.id, n, mime: p.mime, data: hex(p.bytes) }));
  } catch (e) {
    // No half published question: without its photos it may have no text at all.
    await deleteQuestion(row.id);
    throw e;
  }
  try {
    const to = course === studentCourse() ? null : by.email;
    await sendMessage({ to, ...newQuestionMessage(q), link: "none", push: true, url: `/c/${course}/shop` }, by);
    return { id: row.id, notified: true };
  } catch (e) {
    console.error("open question message", e);
    return { id: row.id, notified: false };
  }
}

/** Closes a question now (it stays on the staff screen with its answers). */
export async function closeQuestion(id: number): Promise<void> {
  must(await db().from("open_questions").update({ closes_at: new Date().toISOString() }).eq("id", id));
}

export async function deleteQuestion(id: number): Promise<void> {
  must(await db().from("open_questions").delete().eq("id", id));
}

/** One student's answers in a course, newest first, with the question titles. */
export async function myAnswers(email: string, course: string): Promise<MyAnswer[]> {
  const rows = must(
    await db().from("open_answers").select("id, question_id, body, photos, status, score, xp, feedback, created_at, graded_at, open_questions(title)").eq("email", email).eq("course", course).order("created_at", { ascending: false }).limit(20),
  ) as (Omit<MyAnswer, "title"> & { open_questions: { title: string } | { title: string }[] | null })[];
  return rows.map(({ open_questions: q, ...a }) => ({ ...a, title: (Array.isArray(q) ? q[0]?.title : q?.title) ?? "" }));
}

/** Every answer to the given questions (staff screen), pending first. */
export async function answersFor(questionIds: number[]): Promise<OpenAnswer[]> {
  if (!questionIds.length) return [];
  return must(await db().from("open_answers").select(A_COLS).in("question_id", questionIds).order("status", { ascending: false }).order("created_at", { ascending: true }).limit(2000)) as OpenAnswer[];
}

/** A photo of the question itself, with its course (who may see it depends on the course). */
export async function questionPhoto(questionId: number, n: number): Promise<{ mime: string; bytes: Buffer; course: string } | null> {
  const row = must(await db().from("open_question_photos").select("mime, data, open_questions(course)").eq("question_id", questionId).eq("n", n).maybeSingle()) as {
    mime: string;
    data: unknown;
    open_questions: { course: string } | { course: string }[] | null;
  } | null;
  if (!row) return null;
  const q = Array.isArray(row.open_questions) ? row.open_questions[0] : row.open_questions;
  return { mime: row.mime, bytes: byteaToBuffer(row.data), course: q?.course ?? "" };
}

export async function answerPhoto(answerId: number, n: number): Promise<{ mime: string; bytes: Buffer; email: string } | null> {
  const row = must(await db().from("open_answer_photos").select("mime, data, open_answers(email)").eq("answer_id", answerId).eq("n", n).maybeSingle()) as {
    mime: string;
    data: unknown;
    open_answers: { email: string } | { email: string }[] | null;
  } | null;
  if (!row) return null;
  const a = Array.isArray(row.open_answers) ? row.open_answers[0] : row.open_answers;
  return { mime: row.mime, bytes: byteaToBuffer(row.data), email: a?.email ?? "" };
}

export type SubmitResult = { ok: true; data: Progress; id: number } | { ok: false; status: number; error: string };

/**
 * Saves a student's answer and charges PRICES.open XP. The phone's record is merged into the cloud copy first,
 * so the balance is checked on everything the student earned; the purchase is then added to that copy
 * and the merged record goes back to the phone.
 */
export async function submitAnswer(input: {
  email: string;
  name: string;
  course: string;
  questionId: number;
  body: string;
  photos: UploadedPhoto[];
  progress: Progress;
}): Promise<SubmitResult> {
  const q = await activeQuestion(input.course);
  if (!q || q.id !== input.questionId) return { ok: false, status: 409, error: "השאלה הזאת כבר לא פתוחה" };
  const { count } = await db().from("open_answers").select("id", { count: "exact", head: true }).eq("question_id", q.id).eq("email", input.email);
  if (count) return { ok: false, status: 409, error: "כבר שלחתם תשובה לשאלה הזאת" };
  const merged = await mergeCloud(input.email, input.course, input.progress);
  if (openStreakMissing(merged, israelDay(new Date())) > 0) return { ok: false, status: 403, error: `השאלה הפתוחה נפתחת עם סטריק של ${OPEN_MIN_STREAK} ימים ומעלה` };
  if (balance(merged) < PRICES.open) return { ok: false, status: 402, error: `צריך ${PRICES.open} XP כדי לשלוח, ויש לכם ${balance(merged)}` };

  const { data: row, error } = await db()
    .from("open_answers")
    .insert({ question_id: q.id, course: input.course, email: input.email, name: input.name, body: input.body, photos: input.photos.length, cost: PRICES.open })
    .select("id")
    .single();
  if (error) {
    if (error.code === "23505") return { ok: false, status: 409, error: "כבר שלחתם תשובה לשאלה הזאת" };
    throw new Error(error.message);
  }
  const id = (row as { id: number }).id;
  try {
    for (const [n, p] of input.photos.entries())
      must(await db().from("open_answer_photos").insert({ answer_id: id, n, mime: p.mime, data: hex(p.bytes) }));
  } catch (e) {
    // Nothing is charged for an answer that could not be saved whole.
    await db().from("open_answers").delete().eq("id", id);
    throw e;
  }
  const data = await mergeCloud(input.email, input.course, { ...EMPTY, gen: merged.gen, purchases: openPurchase(id, new Date().toISOString()) });
  // Tell whoever published the question (on phones with reminders on).
  const { data: qrow } = await db().from("open_questions").select("created_by").eq("id", q.id).maybeSingle();
  if (qrow?.created_by) void sendPushTo(qrow.created_by as string, { title: "תשובה חדשה לשאלה הפתוחה", body: `${input.name || "סטודנט"} שלח/ה תשובה ל"${q.title}"`, url: "/staff?tab=open", tag: `open-${q.id}` });
  return { ok: true, data, id };
}

/**
 * Grades an answer: saves the score, XP and note, puts the XP into the student's cloud progress (the
 * phone gets it at its next sync), and sends the student a personal message. Grading again may raise
 * the XP; a lower number does not take XP back from a phone that already got it.
 */
export async function gradeAnswer(g: Grade, grader: { email: string; name: string }): Promise<void> {
  const a = must(await db().from("open_answers").select("id, email, course, question_id, status, score, xp, feedback, open_questions(title)").eq("id", g.id).maybeSingle()) as {
    id: number;
    email: string;
    course: string;
    status: string;
    score: number | null;
    xp: number | null;
    feedback: string;
    open_questions: { title: string } | { title: string }[] | null;
  } | null;
  if (!a) throw new Error("not found");
  const changed = a.status !== "graded" || a.score !== g.score || a.xp !== g.xp || a.feedback !== g.feedback;
  must(await db().from("open_answers").update({ status: "graded", score: g.score, xp: g.xp, feedback: g.feedback, graded_by: grader.email, graded_at: new Date().toISOString() }).eq("id", g.id));
  const cloud = await loadCloud(a.email, a.course);
  await mergeCloud(a.email, a.course, { ...EMPTY, gen: cloud.gen, xpLog: { [openXpId(a.id)]: [israelDay(new Date()), g.xp] } });
  if (!changed) return;
  const title = (Array.isArray(a.open_questions) ? a.open_questions[0]?.title : a.open_questions?.title) ?? "";
  await sendMessage(
    {
      to: a.email,
      title: "התשובה שלך לשאלה הפתוחה נבדקה",
      body: `${title ? `"${title}": ` : ""}ציון ${g.score}, קיבלת ${g.xp} XP.${g.feedback ? " יש הערה מהבודק בחנות." : ""}`.slice(0, 300),
      link: "none",
      push: true,
      url: `/c/${a.course}/shop`,
    },
    grader,
  );
}
