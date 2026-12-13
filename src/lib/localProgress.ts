// Student mode keeps test results on the phone (localStorage), one record per course.
// Same strength rule as study.record_attempt: start 0.5, move 30% toward the result each time.

import type { Answer } from "./quiz";

export type Progress = {
  strength: Record<string, number>;
  attempts: { kind: string; score: number; at: string }[];
};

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
  return { strength, attempts };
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
