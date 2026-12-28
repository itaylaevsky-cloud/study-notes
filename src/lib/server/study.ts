// All reads and writes of the study schema. The AI writes most data; the app mostly reads.
import { findVisuals, topicColor, type Topic, type VisualBlock } from "@/lib/topics";
import "server-only";
import { checkRoadmap, type Roadmap } from "@/lib/roadmap";
import { db, must } from "./db";
import { currentGuest, type Guest } from "./guests";
import type { Concept, Course, Session, Sheet } from "../types";
import { studentCourse } from "../mode";
import { buildHistory, isClosed, mastery, pickReview, pickTopics, WEAK, type Answer, type Question, type QuestionHistory } from "../quiz";

export type CourseCard = Course & {
  sessions: number;
  questions: number;
  last: Pick<Session, "id" | "kind" | "number" | "title" | "session_date"> | null;
  mastery: ReturnType<typeof mastery>;
  weak: number;
  lastScore: number | null;
};

// Test results: the owner's own tables, or the guest's rows (migration 024). Every read of strengths or
// attempts goes through these two, so a guest never sees or changes the owner's progress.
const scoresOf = (guest: Guest | null, cols: string) =>
  guest ? db().from("guest_scores").select(cols).eq("guest_id", guest.id) : db().from("concept_scores").select(cols);
const attemptsOf = (guest: Guest | null, cols: string) =>
  guest ? db().from("guest_attempts").select(cols).eq("guest_id", guest.id) : db().from("attempts").select(cols);

export async function listCourses(): Promise<CourseCard[]> {
  const guest = await currentGuest();
  const all = must(await db().from("courses").select("id, slug, name_he, name_en, lecturer, ta").order("created_at")) as Course[];
  const courses = guest ? all.filter((c) => guest.courses.includes(c.slug)) : all;
  const sessions = must(
    await db().from("sessions").select("id, course_id, kind, number, title, session_date, created_at").order("created_at", { ascending: false }),
  ) as Session[];
  const [questions, concepts, scores, attempts] = await Promise.all([
    db().from("questions").select("course_id"),
    db().from("concepts").select("course_id"),
    scoresOf(guest, "course_id, strength"),
    attemptsOf(guest, "course_id, score").order("taken_at", { ascending: false }).limit(200),
  ]);
  const qs = must(questions) as { course_id: string }[];
  const cs = must(concepts) as { course_id: string }[];
  const ss = must(scores) as unknown as { course_id: string; strength: number }[];
  const as = must(attempts) as unknown as { course_id: string; score: number }[];
  return courses.map((c) => {
    const mine = sessions.filter((s) => s.course_id === c.id);
    const last = mine[0];
    const strengths = ss.filter((x) => x.course_id === c.id).map((x) => Number(x.strength));
    const lastAttempt = as.find((a) => a.course_id === c.id);
    return {
      ...c,
      sessions: mine.length,
      questions: qs.filter((q) => q.course_id === c.id).length,
      last: last ? { id: last.id, kind: last.kind, number: last.number, title: last.title, session_date: last.session_date } : null,
      mastery: mastery(strengths, cs.filter((x) => x.course_id === c.id).length),
      weak: strengths.filter((x) => x < WEAK).length,
      lastScore: lastAttempt ? Math.round(Number(lastAttempt.score) * 100) : null,
    };
  });
}

/** Strength of every tested concept of one course, for the course page ring. */
export async function courseMastery(courseId: string) {
  const guest = await currentGuest();
  const [scores, concepts] = await Promise.all([
    scoresOf(guest, "strength").eq("course_id", courseId),
    db().from("concepts").select("id", { count: "exact", head: true }).eq("course_id", courseId),
  ]);
  return mastery((must(scores) as unknown as { strength: number }[]).map((x) => Number(x.strength)), concepts.count ?? 0);
}

export async function getCourse(slug: string): Promise<Course | null> {
  const rows = must(await db().from("courses").select("id, slug, name_he, name_en, lecturer, ta").eq("slug", slug).limit(1)) as Course[];
  return rows[0] ?? null;
}

export async function listSessions(courseId: string): Promise<Session[]> {
  return must(
    await db()
      .from("sessions")
      .select("id, course_id, kind, number, title, session_date, summary, made_by, rules_version, created_at")
      .eq("course_id", courseId)
      .order("kind")
      .order("number"),
  ) as Session[];
}

export async function getSession(id: string): Promise<{ session: Session; course: Course; concepts: Concept[]; questions: number } | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const rows = must(await db().from("sessions").select("*").eq("id", id).limit(1)) as Session[];
  const session = rows[0];
  if (!session) return null;
  const course = (must(await db().from("courses").select("id, slug, name_he, name_en, lecturer, ta").eq("id", session.course_id).limit(1)) as Course[])[0];
  const concepts = must(
    await db().from("concepts").select("key, topic, title, body_md, box_type, source_session, tag").eq("source_session", id).order("created_at"),
  ) as Concept[];
  const q = await db().from("questions").select("id", { count: "exact", head: true }).eq("session_id", id);
  return { session, course, concepts, questions: q.count ?? 0 };
}

export async function latestSheet(courseId: string): Promise<{ version: number; content: Sheet; created_at: string } | null> {
  const rows = must(
    await db().from("cheat_sheets").select("version, content, created_at").eq("course_id", courseId).order("version", { ascending: false }).limit(1),
  ) as { version: number; content: Sheet; created_at: string }[];
  return rows[0] ?? null;
}

export async function questionCounts(courseId: string): Promise<{ mcq: number; open: number }> {
  // True/false and matching count with the multiple choice ones (all graded by the app).
  const rows = must(await db().from("questions").select("kind").eq("course_id", courseId)) as { kind: string }[];
  return { mcq: rows.filter((r) => r.kind !== "open").length, open: rows.filter((r) => r.kind === "open").length };
}

export async function getRules(): Promise<{ version: number; content_md: string; updated_at: string } | null> {
  const rows = must(await db().from("rules").select("version, content_md, updated_at").eq("id", 1).limit(1)) as {
    version: number;
    content_md: string;
    updated_at: string;
  }[];
  return rows[0] ?? null;
}

/** Everything an AI needs to add the next session of a course (pasted into Gemini by the user). */
export async function aiContext(slug: string): Promise<string | null> {
  const course = await getCourse(slug);
  if (!course) return null;
  const [sessions, sheet, rules] = await Promise.all([listSessions(course.id), latestSheet(course.id), getRules()]);
  const concepts = must(await db().from("concepts").select("key, topic, title").eq("course_id", course.id).order("created_at")) as {
    key: string;
    topic: string;
    title: string;
  }[];
  const weak = must(
    await db().from("concept_scores").select("concept_key, strength").eq("course_id", course.id).lt("strength", 0.5).order("strength"),
  ) as { concept_key: string; strength: number }[];
  const ctx = {
    rules_version: rules?.version ?? 1,
    course: { slug: course.slug, name_he: course.name_he, name_en: course.name_en, lecturer: course.lecturer, ta: course.ta },
    sessions_already_pushed: sessions.map((s) => `${s.kind}-${s.number}: ${s.title}`),
    existing_concept_keys: concepts.map((c) => `${c.key} (${c.topic}): ${c.title}`),
    weak_concepts: weak.map((w) => w.concept_key),
    current_cheat_sheet_version: sheet?.version ?? 0,
    current_cheat_sheet: sheet?.content ?? null,
  };
  return [
    `Context for the Study Notes app, course "${course.name_he}". Follow STUDY_RULES.md (rules version ${ctx.rules_version}).`,
    "Return ONE session package as JSON and nothing else.",
    "If the new session only adds sections and glossary terms, use cheat_sheet_append; if it changes existing boxes, send the full merged cheat_sheet.",
    "",
    JSON.stringify(ctx, null, 1),
  ].join("\n");
}

export type PushResult = { course: string; session: string; concepts: number; questions: number; cheat_sheet_version: number };

export async function pushPackage(pkg: unknown): Promise<PushResult> {
  return must(await db().rpc("push_package", { pkg })) as PushResult;
}

// ---------- Cheat sheet versions (phase 3) ----------

export type SheetVersion = { version: number; made_by: string; hand_edited: boolean; created_at: string; sections: number; boxes: number };

export async function listSheetVersions(courseId: string): Promise<SheetVersion[]> {
  const rows = must(
    await db().from("cheat_sheets").select("version, made_by, hand_edited, created_at, content").eq("course_id", courseId).order("version", { ascending: false }),
  ) as { version: number; made_by: string; hand_edited: boolean; created_at: string; content: Sheet }[];
  return rows.map((r) => ({
    version: r.version,
    made_by: r.made_by,
    hand_edited: r.hand_edited,
    created_at: r.created_at,
    sections: r.content.sections?.length ?? 0,
    boxes: (r.content.sections ?? []).reduce((n, s) => n + s.blocks.filter((b) => b.type === "box").length, 0),
  }));
}

export async function getSheetVersion(courseId: string, version: number): Promise<{ version: number; content: Sheet; created_at: string } | null> {
  const rows = must(
    await db().from("cheat_sheets").select("version, content, created_at").eq("course_id", courseId).eq("version", version).limit(1),
  ) as { version: number; content: Sheet; created_at: string }[];
  return rows[0] ?? null;
}

export class SheetConflictError extends Error {}

/** Save a new version on top of `baseVersion`. Refuses if someone (an AI push) saved a newer one meanwhile. */
export async function saveSheetVersion(courseId: string, baseVersion: number, content: Sheet, madeBy: string, handEdited: boolean): Promise<number> {
  const latest = await latestSheet(courseId);
  if ((latest?.version ?? 0) !== baseVersion) throw new SheetConflictError("הדף השתנה בינתיים (כנראה נוסף מפגש חדש). רענן ונסה שוב.");
  const version = baseVersion + 1;
  const res = await db().from("cheat_sheets").insert({ course_id: courseId, version, content, made_by: madeBy, hand_edited: handEdited });
  if (res.error) {
    if (/duplicate key/i.test(res.error.message)) throw new SheetConflictError("הדף השתנה בינתיים. רענן ונסה שוב.");
    must(res);
  }
  return version;
}

// ---------- Tests (phase 4) ----------


const QUESTION_COLS = "id, session_id, concept_key, kind, in_session_test, difficulty, question_md, options, correct_index, answer_md, explanation_md, pairs, calc";
// The hint, visual and orders columns exist only in the owner's database (migrations 022, 023, 025), so the student app must not ask for them.
const questionCols = () => (studentCourse() ? QUESTION_COLS : `${QUESTION_COLS}, hint_md, visual, orders`);

/**
 * A session's test. Student app: its fixed session-test questions. Owner's app: 10 drawn from every question of
 * the session (bank included), weak concepts, questions never seen and questions last answered wrong first,
 * so "again" gives a new mix.
 */
export async function sessionQuestions(sessionId: string, courseId?: string, n = 10): Promise<Question[]> {
  if (studentCourse() || !courseId) {
    return must(
      await db().from("questions").select(questionCols()).eq("session_id", sessionId).eq("in_session_test", true).order("created_at"),
    ) as unknown as Question[];
  }
  const [rows, strength, history] = await Promise.all([
    db().from("questions").select(questionCols()).eq("session_id", sessionId),
    strengths(courseId),
    questionHistory(courseId),
  ]);
  return pickTopics(must(rows) as unknown as Question[], strength, n, Math.random, history);
}

/** A review test: 10 questions, mostly from the 2 newest sessions, more of the weak concepts. */
export async function reviewQuestions(courseId: string, n = 10): Promise<Question[]> {
  const [pool, strength, history] = await Promise.all([reviewPool(courseId), strengths(courseId), questionHistory(courseId)]);
  return pickReview(pool.questions, strength, pool.newest, n, Math.random, history);
}

/** Every question of the course and the ids of its 2 newest sessions (student mode picks on the phone). */
export async function reviewPool(courseId: string): Promise<{ questions: Question[]; newest: string[] }> {
  const [questions, sessions] = await Promise.all([
    db().from("questions").select(questionCols()).eq("course_id", courseId),
    db().from("sessions").select("id, session_date, created_at").eq("course_id", courseId),
  ]);
  const newest = (must(sessions) as { id: string; session_date: string | null; created_at: string }[])
    .sort((a, b) => (b.session_date ?? b.created_at).localeCompare(a.session_date ?? a.created_at) || b.created_at.localeCompare(a.created_at))
    .slice(0, 2)
    .map((s) => s.id);
  return { questions: must(questions) as unknown as Question[], newest };
}

export type TopicCard = { id: string; title: string; number: number; color: string; mcq: number; match: number; order: number; total: number; strength: number | null };

/** The topics of a course (its sessions) for the "questions by topic" screen. */
export async function topicCards(courseId: string): Promise<TopicCard[]> {
  const [sessions, questions, scores] = await Promise.all([
    db().from("sessions").select("id, kind, number, title").eq("course_id", courseId).order("kind").order("number"),
    db().from("questions").select("session_id, concept_key, kind").eq("course_id", courseId),
    strengths(courseId),
  ]);
  const qs = must(questions) as Pick<Question, "session_id" | "concept_key" | "kind">[];
  return (must(sessions) as { id: string; number: number; title: string }[])
    .map((s, i) => {
      const mine = qs.filter((q) => q.session_id === s.id && isClosed(q));
      const tested = [...new Set(mine.map((q) => q.concept_key))].filter((k): k is string => !!k && k in scores);
      return {
        id: s.id,
        title: s.title,
        number: s.number,
        color: topicColor(i),
        mcq: mine.filter((q) => q.kind === "mcq" || q.kind === "tf").length,
        match: mine.filter((q) => q.kind === "match").length,
        order: mine.filter((q) => q.kind === "order").length,
        total: mine.length,
        strength: tested.length ? tested.reduce((a, k) => a + scores[k], 0) / tested.length : null,
      };
    })
    .filter((t) => t.total > 0);
}

/** The name and colour of every topic (session) of a course, by session id; same colours as topicCards. */
export async function courseTopics(courseId: string): Promise<Record<string, Topic>> {
  const rows = must(await db().from("sessions").select("id, kind, number, title").eq("course_id", courseId).order("kind").order("number")) as { id: string; title: string }[];
  return Object.fromEntries(rows.map((s, i) => [s.id, { title: s.title, color: topicColor(i) }]));
}

/** The drawings and interactive blocks these questions point at, from the newest sheet. */
export async function questionVisuals(courseId: string, questions: Question[]): Promise<Record<string, VisualBlock>> {
  if (!questions.some((q) => q.visual)) return {};
  return findVisuals((await latestSheet(courseId))?.content ?? null, questions.map((q) => q.visual));
}

/** A test on chosen topics (session ids; empty = all of them), optionally of one kind of question. */
export async function topicQuestions(courseId: string, sessionIds: string[], kind: "all" | "mcq" | "match" | "order", n: number): Promise<Question[]> {
  const [pool, scores, history] = await Promise.all([reviewPool(courseId), strengths(courseId), questionHistory(courseId)]);
  const chosen = pool.questions.filter(
    (q) =>
      isClosed(q) &&
      (!sessionIds.length || (q.session_id !== null && sessionIds.includes(q.session_id))) &&
      (kind === "all" || (kind === "mcq" ? q.kind === "mcq" || q.kind === "tf" : q.kind === kind)),
  );
  return pickTopics(chosen, scores, n, Math.random, history);
}

/**
 * What was answered in this course's saved tests (the last 300), so random tests prefer questions never seen
 * and questions last answered wrong. Guests' tests keep no answers, so a guest gets no history (plain weights).
 */
async function questionHistory(courseId: string): Promise<QuestionHistory | undefined> {
  if (await currentGuest()) return undefined;
  const { data, error } = await db().from("attempts").select("answers").eq("course_id", courseId).order("taken_at", { ascending: false }).limit(300);
  if (error || !data) return undefined;
  return buildHistory(data as { answers: { question_id?: string; correct?: boolean }[] | null }[]);
}

async function strengths(courseId: string): Promise<Record<string, number>> {
  const rows = must(await scoresOf(await currentGuest(), "concept_key, strength").eq("course_id", courseId)) as unknown as { concept_key: string; strength: number }[];
  return Object.fromEntries(rows.map((s) => [s.concept_key, Number(s.strength)]));
}

/** The learning path of a course (study.roadmap), or null when there is none or it does not check out. */
export async function getRoadmap(courseId: string, concepts: Set<string>): Promise<Roadmap | null> {
  const { data, error } = await db().from("roadmap").select("content").eq("course_id", courseId).maybeSingle();
  if (error || !data) return null;
  return checkRoadmap(data.content, concepts) ? null : (data.content as Roadmap);
}

export async function conceptTitles(courseId: string): Promise<Record<string, { title: string; topic: string }>> {
  const rows = must(await db().from("concepts").select("key, title, topic").eq("course_id", courseId)) as { key: string; title: string; topic: string }[];
  return Object.fromEntries(rows.map((r) => [r.key, { title: r.title, topic: r.topic }]));
}

export type WeakConcept = { key: string; title: string; strength: number; seen: number };

export async function weakConcepts(courseId: string): Promise<WeakConcept[]> {
  const guest = await currentGuest();
  const [scores, titles] = await Promise.all([
    scoresOf(guest, "concept_key, strength, seen").eq("course_id", courseId).lt("strength", WEAK).order("strength"),
    conceptTitles(courseId),
  ]);
  return (must(scores) as unknown as { concept_key: string; strength: number; seen: number }[]).map((s) => ({
    key: s.concept_key,
    title: titles[s.concept_key]?.title ?? s.concept_key,
    strength: Number(s.strength),
    seen: s.seen,
  }));
}

export async function recentAttempts(courseId: string, n = 5): Promise<{ test_kind: string; score: number; taken_at: string }[]> {
  return must(
    await attemptsOf(await currentGuest(), "test_kind, score, taken_at").eq("course_id", courseId).order("taken_at", { ascending: false }).limit(n),
  ) as unknown as { test_kind: string; score: number; taken_at: string }[];
}

export async function recordAttempt(courseId: string, kind: "session" | "review" | "exam", answers: Answer[]): Promise<{ correct: number; total: number }> {
  const guest = await currentGuest();
  if (guest) return must(await db().rpc("record_guest_attempt", { p_guest: guest.id, p_course: courseId, p_kind: kind, p_answers: answers })) as { correct: number; total: number };
  return must(await db().rpc("record_attempt", { p_course: courseId, p_kind: kind, p_answers: answers })) as { correct: number; total: number };
}

/** True when there is something to review and no test was taken today (Israel time). */
export async function reviewDue(guest: Guest | null = null): Promise<boolean> {
  const q = await db().from("questions").select("id", { count: "exact", head: true });
  if (!q.count) return false;
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jerusalem" }).format(new Date());
  const last = must(await attemptsOf(guest, "taken_at").order("taken_at", { ascending: false }).limit(1)) as unknown as { taken_at: string }[];
  if (!last[0]) return true;
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jerusalem" }).format(new Date(last[0].taken_at)) !== today;
}

// ---------- Figures (drawings in the sheet) ----------

/** Postgres bytea comes back from PostgREST as "\x89504e47..." (hex). */
export function byteaToBuffer(v: unknown): Buffer {
  const s = String(v ?? "");
  return s.startsWith("\\x") ? Buffer.from(s.slice(2), "hex") : Buffer.from(s, "base64");
}

export async function getFigure(id: string): Promise<{ mime: string; bytes: Buffer; course: string } | null> {
  const row = must(await db().from("figures").select("mime, data, course_slug").eq("id", id).maybeSingle()) as { mime: string; data: unknown; course_slug: string } | null;
  return row ? { mime: row.mime, bytes: byteaToBuffer(row.data), course: row.course_slug } : null;
}

// ---------- PDF of the cheat sheet (built by the GitHub Action, see scripts/build-pdf.ts) ----------

export type PdfStatus = {
  sheet_version: number;
  status: "queued" | "running" | "done" | "failed";
  pages: number | null;
  pages_bw: number | null;
  error: string | null;
  requested_at: string;
  finished_at: string | null;
};

export async function getPdfStatus(courseId: string): Promise<PdfStatus | null> {
  return must(
    await db().from("pdfs").select("sheet_version, status, pages, pages_bw, error, requested_at, finished_at").eq("course_id", courseId).maybeSingle(),
  ) as PdfStatus | null;
}

export async function setPdfStatus(courseId: string, fields: Partial<PdfStatus>): Promise<void> {
  // Postgres checks NOT NULL on the proposed row before ON CONFLICT, so a partial upsert fails when the
  // row exists but sheet_version is not in `fields`. Only a write that names the version may insert.
  if (fields.sheet_version !== undefined) must(await db().from("pdfs").upsert({ course_id: courseId, ...fields }, { onConflict: "course_id" }));
  else must(await db().from("pdfs").update(fields).eq("course_id", courseId));
}

export const PDF_BUCKET = "pdfs";

/** Where the Action stores the files of one sheet version. */
export function pdfPath(courseId: string, version: number, file: string): string {
  return `${courseId}/v${version}/${file}`;
}

export async function signedPdfUrl(path: string, download?: string): Promise<string> {
  const { data, error } = await db().storage.from(PDF_BUCKET).createSignedUrl(path, 120, download ? { download } : undefined);
  if (error || !data) throw new Error(error?.message ?? "no signed url");
  return data.signedUrl;
}
