// Student mode keeps test results on the phone (localStorage), one record per course.
// Same strength rule as study.record_attempt: start 0.5, move 30% toward the result each time.

import type { Answer } from "./quiz";
import { PASS, stars as starsFor, streak, xpFor } from "./roadmap";
import { withXpLog, xpFromLog, type XpLog } from "./cloudProgress";
import { deviceId } from "./device";
import { buy, streakDays, type Purchase } from "./shop";

export type StageResult = { stars: number; best: number; at: string };

export type Progress = {
  strength: Record<string, number>;
  attempts: { kind: string; score: number; at: string }[];
  /** Learning path: best result of each stage (by stage key). */
  stages?: Record<string, StageResult>;
  /** Days with practice ("YYYY-MM-DD", phone time), for the streak. */
  days?: string[];
  xp?: number;
  /** XP earned per day ("YYYY-MM-DD", last 60 days), for the weekly leagues. Worked out from xpLog. */
  xpDays?: Record<string, number>;
  /** Every lesson's XP by a unique id, so copies from two phones merge without counting twice (cloudProgress.ts). */
  xpLog?: XpLog;
  /** When each concept strength was last written (ISO), so the newest one wins in a merge. */
  strengthAt?: Record<string, string>;
  /** Progress reset generation (the time of the last reset); a newer generation replaces an older one. */
  gen?: number;
  /** Shop purchases by id (shop.ts): the balance is xp minus their sum; revivals add streak days. */
  purchases?: Record<string, Purchase>;
};

export type LessonOutcome = { score: number; xp: number; stars: number; passed: boolean; streak: number; firstToday: boolean; totalXp: number; /** A stage passed for the first time. */ newStage: boolean };

export const EMPTY: Progress = { strength: {}, attempts: [] };
const KEY = (slug: string) => `sn-progress:${slug}`;
const EVENT = "sn-progress";

/** The progress after one finished test (pure; tested in tests/localProgress.test.ts). */
export function applyAnswers(p: Progress, answers: Answer[], kind: string, at: string): Progress {
  const strength = { ...p.strength };
  const strengthAt = { ...(p.strengthAt ?? {}) };
  for (const a of answers) {
    if (!a.concept_key) continue;
    const before = strength[a.concept_key] ?? 0.5;
    strength[a.concept_key] = Math.round((before * 0.7 + (a.correct ? 0.3 : 0)) * 1000) / 1000;
    strengthAt[a.concept_key] = at;
  }
  const score = answers.length ? answers.filter((a) => a.correct).length / answers.length : 0;
  const attempts = [...p.attempts, { kind, score: Math.round(score * 1000) / 1000, at }].slice(-30);
  return { ...p, strength, strengthAt, attempts };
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
  /** A unique id for this lesson's XP entry (the phone makes a random one). */
  lessonId: string = `${at}~${Math.random().toString(36).slice(2, 10)}`,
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
  const newStage = !!stage && passed && !stagesNow[stage];
  if (stage && passed) {
    const old = stagesNow[stage];
    if (!old || score > old.best) stagesNow[stage] = { stars: Math.max(st, old?.stars ?? 0), best: score, at };
  }
  if (jump && passed) for (const k of jump) if (!stagesNow[k]) stagesNow[k] = { stars: 0, best: 0, at };
  const xpLog: XpLog = { ...(withXpLog(p, "local").xpLog ?? {}), [lessonId]: [today, xp] };
  const totals = xpFromLog(xpLog);
  const totalXp = totals.xp;
  const next: Progress = { ...base, stages: stagesNow, days, xpLog, ...totals };
  return { next, outcome: { score, xp, stars: st, passed, streak: streak(streakDays({ ...p, days }), today), firstToday, totalXp, newStage } };
}

function parse(raw: string | null): Progress {
  try {
    const v = raw ? JSON.parse(raw) : null;
    // An old record (XP without a lesson log) gets its log here, named after this device.
    if (v && typeof v === "object" && v.strength && Array.isArray(v.attempts)) return withXpLog(v as Progress, deviceId());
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

/** Buys a shop item on this phone (shop.ts buy); returns an error in Hebrew, or null when it worked. */
export function buyItem(slug: string, item: "revive" | "unlock", today: string): string | null {
  try {
    const r = buy(readProgress(slug), item, today, new Date().toISOString());
    if ("error" in r) return r.error;
    localStorage.setItem(KEY(slug), JSON.stringify(r.next));
    window.dispatchEvent(new Event(EVENT));
    return null;
  } catch {
    return "הקנייה נכשלה";
  }
}

/** Replaces this phone's record (after a cloud sync). */
export function writeProgress(slug: string, p: Progress): void {
  try {
    localStorage.setItem(KEY(slug), JSON.stringify(p));
    window.dispatchEvent(new Event(EVENT));
  } catch {}
}

/** Starts over: an empty record with a new generation, so the cloud copy and other phones reset too. */
export function resetProgress(slug: string): void {
  writeProgress(slug, { ...EMPTY, gen: Date.now() });
}

export function subscribeProgress(cb: () => void): () => void {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}
