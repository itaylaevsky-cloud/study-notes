// Student mode keeps test results on the phone (localStorage), one record per course.
// Same strength rule as study.record_attempt: start 0.5, move 30% toward the result each time.

import type { Answer } from "./quiz";
import { PASS, stars as starsFor, streak, xpFor } from "./roadmap";

export type StageResult = { stars: number; best: number; at: string };

export type Progress = {
  strength: Record<string, number>;
  attempts: { kind: string; score: number; at: string }[];
  /** Learning path: best result of each stage (by stage key). */
  stages?: Record<string, StageResult>;
  /** Days with practice ("YYYY-MM-DD", phone time), for the streak. */
  days?: string[];
  xp?: number;
  /** XP earned per day ("YYYY-MM-DD", last 60 days), for the weekly leagues. */
  xpDays?: Record<string, number>;
};

export type LessonOutcome = { score: number; xp: number; stars: number; passed: boolean; streak: number; firstToday: boolean; totalXp: number };

export const EMPTY: Progress = { strength: {}, attempts: [] };
const KEY = (slug: string) => `sn-progress:${slug}`;
const EVENT = "sn-progress";

/** The progress after one finished test (pure; tested in tests/localProgress.test.ts). */
export function applyAnswers(p: Progress, answers: Answer[], kind: string, at: string): Progress {
  const strength = { ...p.strength };
  for (const a of answers) {
    if (!a.concept_key) continue;
    const before = strength[a.concept_key] ?? 0.5;
    strength[a.concept_key] = Math.round((before * 0.7 + (a.correct ? 0.3 : 0)) * 1000) / 1000;
  }
  const score = answers.length ? answers.filter((a) => a.correct).length / answers.length : 0;
  const attempts = [...p.attempts, { kind, score: Math.round(score * 1000) / 1000, at }].slice(-30);
  return { ...p, strength, attempts };
}

/**
 * The progress after a finished lesson (a stage quiz, or the daily practice when `stage` is null):
 * strengths as in any test, the day counts toward the streak, XP is added, and a passed stage keeps its best stars.
 */
export function applyLesson(
  p: Progress,
  answers: Answer[],
  stage: string | null,
  today: string,
  at: string,
  /** A jump test: these stages count as passed (no stars yet) if every answer was right. */
  jump?: string[],
): { next: Progress; outcome: LessonOutcome } {
  const base = applyAnswers(p, answers, jump ? "jump" : stage ? "stage" : "daily", at);
  const correct = answers.filter((a) => a.correct).length;
  const score = answers.length ? Math.round((100 * correct) / answers.length) : 0;
  const passed = jump ? answers.length > 0 && correct === answers.length : score >= PASS;
  const xp = xpFor(correct);
  const oldDays = p.days ?? [];
  const firstToday = !oldDays.includes(today);
  const days = firstToday ? [...oldDays, today].slice(-400) : oldDays;
  const stagesNow = { ...(p.stages ?? {}) };
  const st = starsFor(score);
  if (stage && passed) {
    const old = stagesNow[stage];
    if (!old || score > old.best) stagesNow[stage] = { stars: Math.max(st, old?.stars ?? 0), best: score, at };
  }
  if (jump && passed) for (const k of jump) if (!stagesNow[k]) stagesNow[k] = { stars: 0, best: 0, at };
  const totalXp = (p.xp ?? 0) + xp;
  const xpDays = Object.fromEntries(
    Object.entries({ ...(p.xpDays ?? {}), [today]: (p.xpDays?.[today] ?? 0) + xp })
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-60),
  );
  const next: Progress = { ...base, stages: stagesNow, days, xp: totalXp, xpDays };
  return { next, outcome: { score, xp, stars: st, passed, streak: streak(days, today), firstToday, totalXp } };
}

function parse(raw: string | null): Progress {
  try {
    const v = raw ? JSON.parse(raw) : null;
    if (v && typeof v === "object" && v.strength && Array.isArray(v.attempts)) return v as Progress;
  } catch {}
  return EMPTY;
}

// Cached per slug, so useSyncExternalStore gets the same object until the data changes.
const cache = new Map<string, { raw: string | null; value: Progress }>();

export function readProgress(slug: string): Progress {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(KEY(slug));
  } catch {}
  const hit = cache.get(slug);
  if (hit && hit.raw === raw) return hit.value;
  const value = parse(raw);
  cache.set(slug, { raw, value });
  return value;
}

export function saveAttempt(slug: string, answers: Answer[], kind: string): boolean {
  try {
    const next = applyAnswers(readProgress(slug), answers, kind, new Date().toISOString());
    localStorage.setItem(KEY(slug), JSON.stringify(next));
    window.dispatchEvent(new Event(EVENT));
    return true;
  } catch {
    return false;
  }
}

export function saveLesson(slug: string, answers: Answer[], stage: string | null, today: string, jump?: string[]): LessonOutcome | null {
  try {
    const { next, outcome } = applyLesson(readProgress(slug), answers, stage, today, new Date().toISOString(), jump);
    localStorage.setItem(KEY(slug), JSON.stringify(next));
    window.dispatchEvent(new Event(EVENT));
    return outcome;
  } catch {
    return null;
  }
}

export function resetProgress(slug: string): void {
  try {
    localStorage.removeItem(KEY(slug));
    window.dispatchEvent(new Event(EVENT));
  } catch {}
}

export function subscribeProgress(cb: () => void): () => void {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}
