// The learning path (student mode): units, each with a few stages. A stage names concepts; its lesson
// is the cheat sheet blocks of those concepts, one card at a time, then a short quiz on them.
// The path itself is stored in study.roadmap (migration 006). Pure functions, tested in tests/roadmap.test.ts.

import { isClosed, isJumpOnly, type Question } from "./quiz";
import type { Sheet, SheetBlock } from "./types";

export type Stage = { key: string; title: string; icon?: string; concepts: string[] };
export type Unit = { title: string; subtitle?: string; color?: string; stages: Stage[] };
export type Roadmap = { units: Unit[] };

export type Card = { section: string; block: SheetBlock };

/** Questions in one stage quiz at most. */
export const STAGE_QUIZ = 7;
/** Questions in the daily practice. */
export const DAILY_SIZE = 5;
/** A stage counts as passed from this score (percent). */
export const PASS = 50;

export function allStages(r: Roadmap): Stage[] {
  return r.units.flatMap((u) => u.stages);
}

/** The unit title of every concept on the map: tests that mix units show it above the question. */
export function conceptUnits(r: Roadmap): Record<string, string> {
  return Object.fromEntries(r.units.flatMap((u) => u.stages.flatMap((s) => s.concepts.map((c) => [c, u.title]))));
}

export function findStage(r: Roadmap, key: string): { unit: Unit; stage: Stage; index: number } | null {
  let index = 0;
  for (const unit of r.units)
    for (const stage of unit.stages) {
      if (stage.key === key) return { unit, stage, index };
      index++;
    }
  return null;
}

function keyOf(b: SheetBlock): string | undefined {
  return b.type === "prose" ? undefined : b.concept_key;
}

/**
 * The cards of a stage, in sheet order. A block without a concept (an opening paragraph, an intuition box)
 * belongs to the next block in its section that has one, or to the previous one when it closes the section.
 */
export function stageCards(sheet: Sheet, concepts: string[]): Card[] {
  const want = new Set(concepts);
  const out: Card[] = [];
  for (const sec of sheet.sections) {
    const owner: (string | undefined)[] = sec.blocks.map(keyOf);
    for (let i = 0; i < owner.length; i++) {
      if (owner[i]) continue;
      const next = owner.slice(i + 1).find(Boolean);
      const prev = [...owner.slice(0, i)].reverse().find(Boolean);
      owner[i] = next ?? prev;
    }
    sec.blocks.forEach((b, i) => {
      const k = owner[i];
      if (k && want.has(k)) out.push({ section: sec.title_he, block: b });
    });
  }
  return out;
}

function shuffler(rand: () => number) {
  return (xs: Question[]) => {
    const a = [...xs];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
}

/** Up to `n` questions, every concept getting one before any concept gets a second. */
function spread(qs: Question[], concepts: string[], rand: () => number, n: number): Question[] {
  const shuffled = shuffler(rand);
  const byConcept = concepts.map((c) => shuffled(qs.filter((q) => q.concept_key === c)));
  const picked: Question[] = [];
  for (let round = 0; picked.length < n; round++) {
    const layer = byConcept.map((l) => l[round]).filter(Boolean);
    if (!layer.length) break;
    picked.push(...layer.slice(0, n - picked.length));
  }
  return picked;
}

/**
 * The quiz of a stage: its graded questions (multiple choice, true/false, matching), then one open
 * question if the stage has any (repeatable order from `rand`). Jump-only questions are left out.
 */
export function stageQuestions(questions: Question[], concepts: string[], rand: () => number, n = STAGE_QUIZ): Question[] {
  const want = new Set(concepts);
  const mine = questions.filter((q) => q.concept_key && want.has(q.concept_key) && !isJumpOnly(q));
  const picked = spread(mine.filter(isClosed), concepts, rand, n);
  // One open question at the end, if there is room.
  const open = shuffler(rand)(mine.filter((q) => q.kind === "open"))[0];
  if (open && picked.length < n) picked.push(open);
  else if (open && picked.length >= 4) picked[picked.length - 1] = open;
  return picked;
}

/**
 * A jump test: the heavy (jump-only) questions of the skipped concepts first, spread over the concepts,
 * then ordinary ones to fill up to `n`. The caller passes only the kinds a jump test may ask.
 */
export function jumpQuestions(questions: Question[], concepts: string[], rand: () => number, n = JUMP_SIZE): Question[] {
  const want = new Set(concepts);
  const mine = questions.filter((q) => q.concept_key && want.has(q.concept_key));
  const heavy = spread(mine.filter(isJumpOnly), concepts, rand, n);
  const light = spread(mine.filter((q) => !isJumpOnly(q)), concepts, rand, n - heavy.length);
  return shuffler(rand)([...heavy, ...light]);
}

/**
 * Stage keys that can be opened: the first stage, every stage whose previous stage (in map order) is
 * passed, and every passed stage. So a student who already passed later stages can carry on there and
 * still start from the beginning; nothing they reached closes again when units are added before it.
 */
export function unlocked(r: Roadmap, passed: Set<string>): Set<string> {
  const out = new Set<string>();
  const all = allStages(r);
  all.forEach((s, i) => {
    if (i === 0 || passed.has(s.key) || passed.has(all[i - 1].key)) out.add(s.key);
  });
  return out;
}

/**
 * The stage to point at on the map ("continue here"): the first stage not passed after the furthest
 * passed stage, or the first stage not passed at all when everything after the furthest one is done.
 */
export function currentStage(r: Roadmap, passed: Set<string>): string | undefined {
  const all = allStages(r);
  let last = -1;
  all.forEach((s, i) => {
    if (passed.has(s.key)) last = i;
  });
  return all.slice(last + 1).find((s) => !passed.has(s.key))?.key ?? all.find((s) => !passed.has(s.key))?.key;
}

const UNIT_COLORS = ["#4a2fa3", "#0f8f82", "#c25b12", "#1f5fbf", "#9b2f6f"];

/** The colour of a unit (0-based): its own, or one from the list by its place. */
export function unitColor(r: Roadmap, unit: number): string {
  return r.units[unit]?.color ?? UNIT_COLORS[unit % UNIT_COLORS.length];
}

export type AfterStage = {
  /** The unit of the finished stage (0-based), and whether all its stages are passed now. */
  unit: number;
  unitDone: boolean;
  /** Where to go on: the first stage not passed after it, or anywhere on the map. Null when all are passed. */
  next: { stage: Stage; unit: number } | null;
};

/**
 * What comes after a passed stage. The next stage is always open: every stage between the finished one
 * and it is passed (or it is the first stage not passed on the whole map).
 */
export function afterStage(r: Roadmap, key: string, passed: Set<string>): AfterStage | null {
  const all = r.units.flatMap((u, unit) => u.stages.map((stage) => ({ stage, unit })));
  const at = all.findIndex((s) => s.stage.key === key);
  if (at < 0) return null;
  const waiting = (s: { stage: Stage }) => s.stage.key !== key && !passed.has(s.stage.key);
  const unit = all[at].unit;
  return {
    unit,
    unitDone: !r.units[unit].stages.some((stage) => waiting({ stage })),
    next: all.slice(at + 1).find(waiting) ?? all.find(waiting) ?? null,
  };
}

/** Questions in a jump test, all of which must be right. */
export const JUMP_SIZE = 4;

/**
 * Jumping ahead to unit `unit` (0-based): the stages it skips are every stage before that unit not passed yet.
 * The test asks about the concepts of those stages. Null when there is nothing to skip.
 */
export function jumpTarget(r: Roadmap, unit: number, passed: Set<string>): { skip: Stage[]; concepts: string[] } | null {
  if (unit <= 0 || unit >= r.units.length) return null;
  const skip = r.units.slice(0, unit).flatMap((u) => u.stages).filter((s) => !passed.has(s.key));
  if (!skip.length) return null;
  return { skip, concepts: [...new Set(skip.flatMap((s) => s.concepts))] };
}

/** "YYYY-MM-DD" of a date in the phone's own time zone. */
export function dayOf(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function prevDay(day: string): string {
  const [y, m, d] = day.split("-").map(Number);
  return dayOf(new Date(y, m - 1, d - 1, 12));
}

/** Days in a row with practice, ending today, or yesterday when today has none yet (it is still alive). */
export function streak(days: string[], today: string): number {
  const set = new Set(days);
  let d = set.has(today) ? today : prevDay(today);
  let n = 0;
  while (set.has(d)) {
    n++;
    d = prevDay(d);
  }
  return n;
}

/** The last 7 days, oldest first, and whether each had practice. */
export function week(days: string[], today: string): { day: string; done: boolean }[] {
  const set = new Set(days);
  const out: { day: string; done: boolean }[] = [];
  let d = today;
  for (let i = 0; i < 7; i++) {
    out.unshift({ day: d, done: set.has(d) });
    d = prevDay(d);
  }
  return out;
}

/** Stars for a stage score: 3 from 90%, 2 from 70%, 1 for a pass, 0 below it. */
export function stars(score: number): number {
  return score >= 90 ? 3 : score >= 70 ? 2 : score >= PASS ? 1 : 0;
}

/** XP for each right answer, and for finishing a lesson. */
export const XP_RIGHT = 10;
export const XP_DONE = 5;

export function xpFor(correct: number): number {
  return correct * XP_RIGHT + XP_DONE;
}

/** The most XP for practice that opens nothing new, so repeating one easy stage does not pay. */
export const XP_REPEAT = 10;
/** Added for every star a repeated stage gains (each star is won only once). */
export const XP_NEW_STAR = 20;

/** The XP log id of a day's first daily practice: the full XP once a day, also with two phones. */
export function dailyXpId(day: string): string {
  return `daily:${day}`;
}

/** Checks a roadmap read from the database; returns a reason, or null when it is fine. */
export function checkRoadmap(r: unknown, concepts: Set<string>): string | null {
  const u = (r as Roadmap)?.units;
  if (!Array.isArray(u) || !u.length) return "no units";
  const keys = new Set<string>();
  for (const unit of u) {
    if (typeof unit?.title !== "string" || !Array.isArray(unit.stages) || !unit.stages.length) return "bad unit";
    for (const s of unit.stages) {
      if (typeof s?.key !== "string" || typeof s.title !== "string" || !Array.isArray(s.concepts) || !s.concepts.length) return "bad stage";
      if (keys.has(s.key)) return `duplicate stage ${s.key}`;
      keys.add(s.key);
      if (s.key === "daily" || s.key.startsWith("jump-")) return `stage key ${s.key} is reserved`;
      for (const c of s.concepts) if (!concepts.has(c)) return `unknown concept ${c}`;
    }
  }
  return null;
}

/** Whole days from `a` to `b` ("YYYY-MM-DD"). */
export function daysBetween(a: string, b: string): number {
  const t = (d: string) => {
    const [y, m, dd] = d.split("-").map(Number);
    return Date.UTC(y, m - 1, dd);
  };
  return Math.round((t(b) - t(a)) / 86400000);
}

/** A streak this long or longer turns Fourier gold. */
export const GOLD_STREAK = 3;

export type MascotState = { mood: "happy" | "worried" | "sad" | "dead"; gold: boolean; line: string };

/**
 * Fourier's face on the map. Practised today: happy (gold from a 3 day streak). Not yet today: worried while
 * the streak can still be saved, sad when it broke a day or two ago, a skull after 4 or more days away.
 */
/** `firstSeen`: the day this phone first opened the map. Before any practice Fourier is happy and
 *  waiting on that day, and worried on the days after it. */
export function mascotState(days: string[], today: string, firstSeen: string | null = null): MascotState {
  const run = streak(days, today);
  if (days.includes(today)) {
    return run >= GOLD_STREAK
      ? { mood: "happy", gold: true, line: `פורייה הזהוב! ${run} ימים ברצף` }
      : { mood: "happy", gold: false, line: "פורייה מרוצה: תרגלתם היום!" };
  }
  if (run > 0) return { mood: "worried", gold: run >= GOLD_STREAK, line: `פורייה דואג... הסטריק של ${run} ימים בסכנה` };
  const last = [...days].sort().pop();
  if (!last)
    return !firstSeen || firstSeen >= today
      ? { mood: "happy", gold: false, line: "פורייה מחכה לתרגול הראשון שלכם!" }
      : { mood: "worried", gold: false, line: "פורייה עדיין מחכה לתרגול הראשון... מתחילים?" };
  const away = daysBetween(last, today);
  return away >= 4
    ? { mood: "dead", gold: false, line: `${away} ימים בלי תרגול. פורייה... כבר לא איתנו. תחיו אותו?` }
    : { mood: "sad", gold: false, line: "הסטריק נשבר, ופורייה עצוב. מתחילים רצף חדש?" };
}

/** Milliseconds from `now` to the next local midnight (when an unsaved streak breaks). */
export function msToMidnight(now: Date): number {
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0);
  return end.getTime() - now.getTime();
}
