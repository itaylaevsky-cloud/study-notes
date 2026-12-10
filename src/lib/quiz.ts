// Test logic with no server or browser parts (tested in tests/quiz.test.ts): which questions a review
// test gets, and shuffling the answers of a multiple-choice question.

export type Question = {
  id: string;
  session_id: string | null;
  concept_key: string | null;
  kind: "mcq" | "open";
  in_session_test: boolean;
  difficulty: number;
  question_md: string;
  options: string[] | null;
  correct_index: number | null;
  answer_md: string | null;
  explanation_md: string | null;
};

export type Answer = { question_id: string; concept_key: string | null; correct: boolean };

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
): Question[] {
  const recentSet = new Set(recentSessions);
  const recent = questions.filter((q) => q.session_id && recentSet.has(q.session_id));
  const older = questions.filter((q) => !q.session_id || !recentSet.has(q.session_id));
  let wantOld = older.length ? Math.round(n * 0.3) : 0;
  let wantRecent = n - wantOld;
  if (recent.length < wantRecent) {
    wantOld = Math.min(older.length, n - recent.length);
    wantRecent = recent.length;
  }
  const picked = [...weightedSample(recent, wantRecent, strength, rand), ...weightedSample(older, wantOld, strength, rand)];
  return shuffle(picked, rand);
}

/** Pick k without repeats; weight 1 + 2 x (1 - strength), so a weak concept is up to 3 times as likely. */
function weightedSample(pool: Question[], k: number, strength: Record<string, number>, rand: () => number): Question[] {
  const left = [...pool];
  const out: Question[] = [];
  while (out.length < k && left.length) {
    const w = left.map((q) => 1 + 2 * (1 - (q.concept_key && q.concept_key in strength ? strength[q.concept_key] : 0.5)));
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
