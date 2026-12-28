// Test logic with no server or browser parts (tested in tests/quiz.test.ts): which questions a review
// test gets, and shuffling the answers of a multiple-choice question.

import type { VisualRef } from "./topics";

export type Question = {
  id: string;
  session_id: string | null;
  concept_key: string | null;
  /**
   * mcq: 4 options; tf: true/false, 2 options in a fixed order; match: pairs to connect; open: show the answer;
   * order: put cards from a bank (`options`, some may be wrong) into numbered slots in the right order (`orders`).
   */
  kind: "mcq" | "open" | "tf" | "match" | "order";
  in_session_test: boolean;
  difficulty: number;
  question_md: string;
  options: string[] | null;
  correct_index: number | null;
  answer_md: string | null;
  explanation_md: string | null;
  /** match only: each item and the target it connects to (targets may repeat, e.g. "both"). */
  pairs?: MatchPair[] | null;
  /** Needs pen and paper: the app says so, and stage quizzes and daily practice let the student skip it. */
  calc?: boolean;
  /** A short reminder and a tip, shown only when asked for, before answering (owner's app, migration 022). */
  hint_md?: string | null;
  /** A drawing or interactive block of the sheet, offered after answering (owner's app, migration 023). */
  visual?: VisualRef | null;
  /**
   * order only (owner's app, migration 025): every accepted order, as indices into `options`. All of the same
   * length (= the number of slots). More than one when several orders are right (e.g. either side of a pair).
   */
  orders?: number[][] | null;
};

export type MatchPair = { item: string; target: string };

/** Questions the app grades by itself (everything but open questions). */
export function isClosed(q: Pick<Question, "kind">): boolean {
  return q.kind === "mcq" || q.kind === "tf" || q.kind === "match" || q.kind === "order";
}

/** The number of slots of an order question (0 when it has no accepted order). */
export function orderSlots(orders: number[][] | null | undefined): number {
  return orders?.[0]?.length ?? 0;
}

/** An order answer is right when it equals one of the accepted orders exactly. */
export function orderCorrect(orders: number[][] | null | undefined, answer: (number | null)[]): boolean {
  return !!orders?.length && orders.some((o) => o.length === answer.length && o.every((x, i) => answer[i] === x));
}

/** The accepted order closest to an answer (most slots in the same place), to mark each slot right or wrong. */
export function closestOrder(orders: number[][], answer: (number | null)[]): number[] {
  let best = orders[0];
  let hits = -1;
  for (const o of orders) {
    const h = o.filter((x, i) => answer[i] === x).length;
    if (h > hits) [best, hits] = [o, h];
  }
  return best;
}

/**
 * What the student did with each question before (owner's app, from the saved tests): how many times it was
 * answered and whether the last answer was wrong. Missing = never seen.
 */
export type QuestionHistory = Record<string, { seen: number; lastWrong: boolean }>;

/** Weight of a question in a random test: never seen x2, last answered wrong x2.5, otherwise x1. */
export function historyWeight(id: string, history: QuestionHistory | undefined): number {
  const h = history?.[id];
  if (!history) return 1;
  if (!h) return 2;
  return h.lastWrong ? 2.5 : 1;
}

/** Fold saved tests (newest first) into a history. */
export function buildHistory(tests: { answers: { question_id?: string; correct?: boolean }[] | null }[]): QuestionHistory {
  const out: QuestionHistory = {};
  for (const t of tests) {
    for (const a of t.answers ?? []) {
      if (!a?.question_id) continue;
      const h = out[a.question_id];
      if (h) h.seen += 1;
      // Newest first: the first time a question shows up is its last answer.
      else out[a.question_id] = { seen: 1, lastWrong: a.correct === false };
    }
  }
  return out;
}

/**
 * Difficulty 4: a heavy question (long calculation) kept for jump tests only. Stage quizzes, daily
 * practice and review tests skip it; jump tests ask it first. Only mcq and match may use it.
 */
export const JUMP_ONLY = 4;

export function isJumpOnly(q: Pick<Question, "difficulty">): boolean {
  return q.difficulty === JUMP_ONLY;
}

/** The distinct targets of a match question, in first-seen order. */
export function matchTargets(pairs: MatchPair[]): string[] {
  return [...new Set(pairs.map((p) => p.target))];
}

/** A match answer is right when every item is wired to its own target (`wires[i]` = target text for item i). */
export function matchCorrect(pairs: MatchPair[], wires: (string | null)[]): boolean {
  return pairs.length > 0 && pairs.every((p, i) => wires[i] === p.target);
}

export type Answer = { question_id: string; concept_key: string | null; correct: boolean; /** When it was answered (ms), for an XP boost (chest.ts). */ at?: number };

/**
 * May the student skip this calculation question (in a test that allows skipping)?
 * Never the last question still to be counted: at least one answer must remain to score the test.
 */
export function canSkip(q: Pick<Question, "calc">, total: number, skippedSoFar: number): boolean {
  return q.calc === true && total - skippedSoFar > 1;
}

/** Strength under this is a weak concept (shown on the course screen, asked more often). */
export const WEAK = 0.5;

/**
 * A review test: about 70% from the most recent sessions, 30% from older ones, and within each group
 * concepts with a low strength are more likely. A concept never seen counts as 0.5.
 * `recentSessions` are the ids of the newest sessions (by when they were taught).
 */
export function pickReview(
  questions: Question[],
  strength: Record<string, number>,
  recentSessions: string[],
  n = 10,
  rand: () => number = Math.random,
  history?: QuestionHistory,
): Question[] {
  questions = questions.filter((q) => !isJumpOnly(q));
  const recentSet = new Set(recentSessions);
  const recent = questions.filter((q) => q.session_id && recentSet.has(q.session_id));
  const older = questions.filter((q) => !q.session_id || !recentSet.has(q.session_id));
  let wantOld = older.length ? Math.round(n * 0.3) : 0;
  let wantRecent = n - wantOld;
  if (recent.length < wantRecent) {
    wantOld = Math.min(older.length, n - recent.length);
    wantRecent = recent.length;
  }
  const picked = [...weightedSample(recent, wantRecent, strength, rand, history), ...weightedSample(older, wantOld, strength, rand, history)];
  return shuffle(picked, rand);
}

/**
 * A test by topic (a topic is one session): the questions are shared evenly between the chosen topics,
 * and inside each topic weak concepts are more likely.
 */
export function pickTopics(
  questions: Question[],
  strength: Record<string, number>,
  n: number,
  rand: () => number = Math.random,
  history?: QuestionHistory,
): Question[] {
  const groups = new Map<string, Question[]>();
  for (const q of questions) {
    if (isJumpOnly(q)) continue;
    const k = q.session_id ?? "";
    groups.set(k, [...(groups.get(k) ?? []), q]);
  }
  // Each topic in the order it would be asked; then one from each topic in turn.
  const queues = shuffle([...groups.values()], rand).map((g) => weightedSample(g, g.length, strength, rand, history));
  const out: Question[] = [];
  for (let round = 0; out.length < n && queues.some((g) => g.length > round); round++) {
    for (const g of queues) if (out.length < n && g.length > round) out.push(g[round]);
  }
  return shuffle(out, rand);
}

/**
 * Pick k without repeats; weight 1 + 2 x (1 - strength), so a weak concept is up to 3 times as likely,
 * times historyWeight when the history is known (questions never seen or last answered wrong come up more).
 */
function weightedSample(pool: Question[], k: number, strength: Record<string, number>, rand: () => number, history?: QuestionHistory): Question[] {
  const left = [...pool];
  const out: Question[] = [];
  while (out.length < k && left.length) {
    const w = left.map((q) => (1 + 2 * (1 - (q.concept_key && q.concept_key in strength ? strength[q.concept_key] : 0.5))) * historyWeight(q.id, history));
    let r = rand() * w.reduce((a, b) => a + b, 0);
    let i = 0;
    while (i < left.length - 1 && (r -= w[i]) > 0) i++;
    out.push(left.splice(i, 1)[0]);
  }
  return out;
}

export function shuffle<T>(xs: T[], rand: () => number = Math.random): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** The display order of a question's options: a shuffled list of their original indices. */
export function optionOrder(count: number, rand: () => number = Math.random): number[] {
  return shuffle(
    Array.from({ length: count }, (_, i) => i),
    rand,
  );
}

/** Score as a whole percent. */
export function percent(answers: Answer[]): number {
  if (!answers.length) return 0;
  return Math.round((100 * answers.filter((a) => a.correct).length) / answers.length);
}

/**
 * How well a course is known, for the progress ring. Only concepts that were tested count
 * (an untested concept is unknown, not "half known"). Returns null when nothing was tested yet.
 */
export function mastery(strengths: number[], totalConcepts: number): { percent: number; tested: number; total: number } | null {
  if (strengths.length === 0) return null;
  const avg = strengths.reduce((a, b) => a + Number(b), 0) / strengths.length;
  return { percent: Math.round(avg * 100), tested: strengths.length, total: Math.max(totalConcepts, strengths.length) };
}

/** Colour band for a 0-100 score: green from 70, orange from 50, red below. */
export function scoreTone(p: number): "good" | "mid" | "bad" {
  return p >= 70 ? "good" : p >= 50 ? "mid" : "bad";
}

/**
 * A repeatable "random" generator from a text seed (mulberry32 over a string hash).
 * The test screen uses it so the server and the phone shuffle options the same way.
 */
export function seeded(seed: string): () => number {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
