// The weekly open question on the server (student app): staff publish questions; a student buys one for
// PRICES.open XP (charged in the cloud progress record), sees it only then, and has OPEN_CLOSE_MIN minutes to send
// one answer (else the XP is returned); staff grade it and the XP goes into that record. Tables in migrations 019-021.
import "server-only";
import { db, must } from "./db";
import { byteaToBuffer } from "./study";
import { loadCloud, mergeCloud } from "./cloud";
import { sendMessage } from "./messages";
import { sendPushTo } from "./push";
import { EMPTY, type Progress } from "../localProgress";
import { balance, OPEN_MIN_STREAK, openPurchase, openPurchaseId, openStreakMissing, openXpId, PRICES } from "../shop";
import { currentQuestion, hideQuestion, statusNow, newQuestionMessage, type Grade, type MyAnswer, type NewOpenQuestion, type OpenAnswer, type OpenQuestion, type UploadedPhoto } from "../openQuestion";
import { israelDay } from "../streakReminder";
import { studentCourse } from "../mode";

const Q_COLS = "id, course, title, source, body, photos, max_xp, opens_at, closes_at, created_at";
const A_COLS = "id, question_id, email, name, body, photos, cost, status, score, xp, feedback, graded_by, graded_at, created_at, submitted_at";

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

/** Closes a question now: nobody else can buy it, whoever bought it may finish (it stays on the staff screen with its answers). */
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

/**
 * What the shop shows a student: the question they are answering now (even if it closed or a newer one came
 * out meanwhile), else the current one. Its text, photos and source leave the server only after it was bought.
 */
export async function shopQuestion(email: string | null, course: string): Promise<{ question: OpenQuestion | null; mine: MyAnswer[]; now: string }> {
  const now = new Date();
  const mine = (email ? await myAnswers(email, course) : []).map((a) => ({ ...a, status: statusNow(a, now) }));
  const started = mine.find((a) => a.status === "started");
  const question = started ? (must(await db().from("open_questions").select(Q_COLS).eq("id", started.question_id).single()) as OpenQuestion) : await activeQuestion(course);
  const seen = question && mine.some((a) => a.question_id === question.id && a.status !== "expired");
  return { question: question && !seen ? hideQuestion(question) : question, mine, now: now.toISOString() };
}

/** Whether this student may see the question now: bought and still running, or answered. */
export async function maySeeQuestion(questionId: number, email: string): Promise<boolean> {
  const row = must(await db().from("open_answers").select("status, created_at").eq("question_id", questionId).eq("email", email).maybeSingle()) as Pick<OpenAnswer, "status" | "created_at"> | null;
  return !!row && statusNow(row, new Date()) !== "expired";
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

type Fail = { ok: false; status: number; error: string };
const fail = (status: number, error: string): Fail => ({ ok: false, status, error });

const TIME_UP = `הזמן נגמר והשאלה נסגרה. ${PRICES.open} ה-XP חוזרים ליתרה שלכם.`;

async function myRow(questionId: number, email: string) {
  return must(await db().from("open_answers").select("id, status, created_at").eq("question_id", questionId).eq("email", email).maybeSingle()) as Pick<OpenAnswer, "id" | "status" | "created_at"> | null;
}

/**
 * Buys the open question: charges PRICES.open XP and starts the clock. The phone's record is merged into the
 * cloud copy first, so the balance is checked on everything the student earned; the merged record goes back
 * to the phone. Asking again while the clock runs (a second phone, a lost answer) charges nothing more.
 */
export async function startQuestion(input: { email: string; name: string; course: string; questionId: number; progress: Progress }): Promise<{ ok: true; data: Progress } | Fail> {
  const { email, course } = input;
  const charge = async (id: number, at: string, gen?: number) => mergeCloud(email, course, { ...EMPTY, gen, purchases: openPurchase(id, at) });
  const existing = async (): Promise<{ ok: true; data: Progress } | Fail | null> => {
    const row = await myRow(input.questionId, email);
    if (!row) return null;
    const status = statusNow(row, new Date());
    if (status === "started") return { ok: true, data: await charge(row.id, row.created_at, (await loadCloud(email, course)).gen) };
    return fail(409, status === "expired" ? "השאלה הזאת כבר נפתחה לכם והזמן שלה נגמר" : "כבר שלחתם תשובה לשאלה הזאת");
  };
  const before = await existing();
  if (before) return before;
  const q = await activeQuestion(course);
  if (!q || q.id !== input.questionId) return fail(409, "השאלה הזאת כבר לא פתוחה");
  const merged = await mergeCloud(email, course, input.progress);
  if (openStreakMissing(merged, israelDay(new Date())) > 0) return fail(403, `השאלה הפתוחה נפתחת עם סטריק של ${OPEN_MIN_STREAK} ימים ומעלה`);
  if (balance(merged) < PRICES.open) return fail(402, `צריך ${PRICES.open} XP כדי לפתוח, ויש לכם ${balance(merged)}`);
  const at = new Date().toISOString();
  const { data: row, error } = await db().from("open_answers").insert({ question_id: q.id, course, email, name: input.name, cost: PRICES.open, status: "started", created_at: at }).select("id").single();
  if (error) {
    // Bought at the same moment from another phone.
    if (error.code === "23505") return (await existing()) ?? fail(409, "נסו שוב");
    throw new Error(error.message);
  }
  const id = (row as { id: number }).id;
  try {
    return { ok: true, data: await charge(id, at, merged.gen) };
  } catch (e) {
    // Not charged, so not opened: the clock must not run on a question the student never saw.
    await db().from("open_answers").delete().eq("id", id);
    throw e;
  }
}

/**
 * Returns the XP of questions whose time ran out with no answer, and marks them expired. Runs at every cloud
 * sync. The refund is a mark on the purchase itself, so doing it again changes nothing, and one that failed
 * half way is finished next time.
 */
export async function settleExpired(email: string, course: string, data: Progress): Promise<Progress> {
  const ids = Object.entries(data.purchases ?? {}).flatMap(([id, x]) => (x.item === "open" && !x.refunded ? [Number(id.split(":")[1])] : [])).filter((n) => Number.isSafeInteger(n));
  if (!ids.length) return data;
  const rows = must(await db().from("open_answers").select("id, status, created_at").eq("email", email).eq("course", course).in("id", ids).in("status", ["started", "expired"])) as Pick<OpenAnswer, "id" | "status" | "created_at">[];
  const refunds: NonNullable<Progress["purchases"]> = {};
  for (const r of rows) {
    if (statusNow(r, new Date()) !== "expired") continue;
    if (r.status === "started") {
      // Only if it is still waiting: an answer saved a moment ago wins.
      const claimed = must(await db().from("open_answers").update({ status: "expired" }).eq("id", r.id).eq("status", "started").select("id")) as { id: number }[];
      if (!claimed.length) continue;
    }
    const id = openPurchaseId(r.id);
    refunds[id] = { ...data.purchases![id], refunded: true };
  }
  if (!Object.keys(refunds).length) return data;
  return mergeCloud(email, course, { ...EMPTY, gen: data.gen, purchases: refunds });
}

/** Saves the answer to a question the student bought, if its time is not up (`arrivedAt`: when the request came in). */
export async function submitAnswer(input: { email: string; name: string; course: string; questionId: number; body: string; photos: UploadedPhoto[]; arrivedAt: Date }): Promise<{ ok: true; id: number } | Fail> {
  const row = await myRow(input.questionId, input.email);
  if (!row) return fail(409, "קודם פותחים את השאלה בחנות. רעננו את הדף ונסו שוב.");
  if (row.status === "pending" || row.status === "graded") return fail(409, "כבר שלחתם תשובה לשאלה הזאת");
  if (statusNow(row, input.arrivedAt) === "expired") return fail(410, TIME_UP);
  // Photos first, then the row changes to pending in one step: a failure on the way leaves the question
  // open for another try, and staff never see half an answer.
  if (input.photos.length)
    must(await db().from("open_answer_photos").upsert(input.photos.map((p, n) => ({ answer_id: row.id, n, mime: p.mime, data: hex(p.bytes) }))));
  const saved = must(
    await db().from("open_answers").update({ status: "pending", name: input.name, body: input.body, photos: input.photos.length, submitted_at: input.arrivedAt.toISOString() }).eq("id", row.id).eq("status", "started").select("id"),
  ) as { id: number }[];
  if (!saved.length) return fail(409, (await myRow(input.questionId, input.email))?.status === "expired" ? TIME_UP : "כבר שלחתם תשובה לשאלה הזאת");
  // Tell whoever published the question (on phones with reminders on).
  const { data: q } = await db().from("open_questions").select("created_by, title").eq("id", input.questionId).maybeSingle();
  if (q?.created_by) void sendPushTo(q.created_by as string, { title: "תשובה חדשה לשאלה הפתוחה", body: `${input.name || "סטודנט"} שלח/ה תשובה ל"${q.title}"`, url: "/staff?tab=open", tag: `open-${input.questionId}` });
  return { ok: true, id: row.id };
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
  if (!a || (a.status !== "pending" && a.status !== "graded")) throw new Error("not found");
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
