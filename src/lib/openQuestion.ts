// The weekly open question (student app), the pure parts: what staff type when they publish a question
// or grade an answer, and which question is the current one. Server side: src/lib/server/openQuestions.ts.
// Tested in tests/shop.test.ts.
import { OPEN_MIN_STREAK, PRICES } from "./shop";

export type OpenQuestion = {
  id: number;
  course: string;
  title: string;
  source: string;
  /** May be empty when the question is given as photos. */
  body: string;
  /** Photos of the question itself, served by /api/open/question/<id>/<n>. */
  photos: number;
  max_xp: number;
  opens_at: string;
  closes_at: string | null;
  created_at: string;
};

/** started = bought, the clock is running; pending = sent, waits for a grade; expired = nothing sent in time, XP returned. */
export type AnswerStatus = "started" | "pending" | "graded" | "expired";

export type OpenAnswer = {
  id: number;
  question_id: number;
  email: string;
  name: string;
  body: string;
  photos: number;
  cost: number;
  status: AnswerStatus;
  score: number | null;
  xp: number | null;
  feedback: string;
  graded_by: string | null;
  graded_at: string | null;
  /** When the question was bought (its clock starts here). */
  created_at: string;
  /** When the answer was sent (null for answers from before the clock). */
  submitted_at: string | null;
};

/** What the student sees of their own answer. */
export type MyAnswer = Pick<OpenAnswer, "id" | "question_id" | "body" | "photos" | "status" | "score" | "xp" | "feedback" | "created_at" | "graded_at"> & { title: string };

/** Minutes the question is built for: what the student is advised to solve it in. */
export const OPEN_SOLVE_MIN = 30;
/** Minutes from the purchase until sending closes: the ones after OPEN_SOLVE_MIN are for tidy photos. */
export const OPEN_CLOSE_MIN = 40;
/** Seconds after closing in which an answer that was on its way is still taken. */
export const OPEN_GRACE_SEC = 20;

/** When sending closes for a question bought at `boughtAt`. */
export function closesAt(boughtAt: string): Date {
  return new Date(Date.parse(boughtAt) + OPEN_CLOSE_MIN * 60_000);
}

/** The student's row as it really is now: a started one whose time passed counts as expired, even before the refund is written. */
export function statusNow(a: { status: AnswerStatus; created_at: string }, now: Date): AnswerStatus {
  if (a.status !== "started") return a.status;
  return now.getTime() > closesAt(a.created_at).getTime() + OPEN_GRACE_SEC * 1000 ? "expired" : "started";
}

/** What a student who has not opened the question may know: no text, photos or source (an exam's name is enough to find it). */
export function hideQuestion(q: OpenQuestion): OpenQuestion {
  return { ...q, body: "", photos: 0, source: "" };
}

export const MAX_ANSWER = 6000;
export const MAX_PHOTOS = 3;
export const PHOTO_MIMES = ["image/jpeg", "image/png", "image/webp"];
/** Largest photo after the phone shrinks it (bytes). */
export const MAX_PHOTO_BYTES = 1_200_000;

/** The current question: the newest one already open and not closed yet. */
export function currentQuestion(qs: OpenQuestion[], now: Date): OpenQuestion | null {
  const t = now.toISOString();
  return [...qs].sort((a, b) => b.opens_at.localeCompare(a.opens_at)).find((q) => q.opens_at <= t && (!q.closes_at || q.closes_at > t)) ?? null;
}

export type NewOpenQuestion = { title: string; source: string; body: string; max_xp: number; closes_at: string | null };

/** Checks a question from the staff screen (`photos`: how many came with it); returns it cleaned, or an error in Hebrew. */
export function cleanOpenQuestion(v: unknown, now: Date, photos = 0): NewOpenQuestion | { error: string } {
  if (!v || typeof v !== "object") return { error: "בקשה לא תקינה" };
  const r = v as Record<string, unknown>;
  const title = typeof r.title === "string" ? r.title.replace(/\s+/g, " ").trim() : "";
  const source = typeof r.source === "string" ? r.source.replace(/\s+/g, " ").trim() : "";
  const body = typeof r.body === "string" ? r.body.trim() : "";
  if (!title) return { error: "צריך כותרת" };
  if (title.length > 80) return { error: "הכותרת ארוכה מדי (עד 80 תווים)" };
  if (source.length > 80) return { error: "המקור ארוך מדי (עד 80 תווים)" };
  if (!body && !photos) return { error: "צריך את נוסח השאלה, או תמונה שלה" };
  if (body.length > 4000) return { error: "השאלה ארוכה מדי (עד 4000 תווים)" };
  const max_xp = typeof r.max_xp === "number" && Number.isInteger(r.max_xp) ? r.max_xp : NaN;
  if (!(max_xp >= 0 && max_xp <= 20000)) return { error: "ה-XP המרבי צריך להיות בין 0 ל-20000" };
  let closes_at: string | null = null;
  if (typeof r.closes_at === "string" && r.closes_at) {
    const d = new Date(r.closes_at);
    if (Number.isNaN(d.getTime())) return { error: "תאריך הסגירה לא תקין" };
    if (d <= now) return { error: "תאריך הסגירה כבר עבר" };
    closes_at = d.toISOString();
  }
  return { title, source, body, max_xp, closes_at };
}

export type Grade = { id: number; score: number; xp: number; feedback: string };

/** Checks a grade from the staff screen. */
export function cleanGrade(v: unknown): Grade | { error: string } {
  if (!v || typeof v !== "object") return { error: "בקשה לא תקינה" };
  const r = v as Record<string, unknown>;
  const int = (x: unknown) => (typeof x === "number" && Number.isInteger(x) ? x : NaN);
  const id = int(r.id);
  const score = int(r.score);
  const xp = int(r.xp);
  const feedback = typeof r.feedback === "string" ? r.feedback.trim() : "";
  if (!(id > 0)) return { error: "בקשה לא תקינה" };
  if (!(score >= 0 && score <= 100)) return { error: "הציון צריך להיות בין 0 ל-100" };
  if (!(xp >= 0 && xp <= 20000)) return { error: "ה-XP צריך להיות בין 0 ל-20000" };
  if (feedback.length > 2000) return { error: "ההערה ארוכה מדי (עד 2000 תווים)" };
  return { id, score, xp, feedback };
}

/** XP suggested for a score: the same share of the question's maximum. */
export function suggestedXp(score: number, maxXp: number): number {
  return Math.round((Math.max(0, Math.min(100, score)) / 100) * maxXp);
}

/** The message students get when a question is published. Messages are plain text, so a title with a
 *  formula is left out of it. */
export function newQuestionMessage(q: Pick<NewOpenQuestion, "title" | "max_xp">): { title: string; body: string } {
  const name = q.title.includes("$$") ? "" : `"${q.title}". `;
  return {
    title: "שאלה פתוחה חדשה מחכה בחנות",
    body: `${name}היא פתוחה למי שיש סטריק של ${OPEN_MIN_STREAK} ימים ומעלה. פתיחה עולה ${PRICES.open} XP, ותשובה מלאה שווה עד ${q.max_xp} XP. מרגע הפתיחה יש ${OPEN_CLOSE_MIN} דקות להגשה, מומלץ לפתור ב-${OPEN_SOLVE_MIN}. הגישה נקנית לכל שאלה בנפרד.`,
  };
}

export type UploadedPhoto = { mime: string; bytes: Uint8Array };

/** The photos of a posted form (photo0, photo1, ...), checked; or an error in Hebrew with its status. */
export async function readPhotos(form: FormData): Promise<UploadedPhoto[] | { error: string; status: number }> {
  const out: UploadedPhoto[] = [];
  for (let n = 0; n < MAX_PHOTOS; n++) {
    const f = form.get(`photo${n}`);
    if (!f || typeof f === "string") continue;
    if (!PHOTO_MIMES.includes(f.type)) return { error: "אפשר לצרף רק תמונות", status: 415 };
    if (f.size > MAX_PHOTO_BYTES) return { error: "תמונה גדולה מדי", status: 413 };
    out.push({ mime: f.type, bytes: new Uint8Array(await f.arrayBuffer()) });
  }
  return out;
}
