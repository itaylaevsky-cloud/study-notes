// The prize chest (student app): passing a stage of the map for the first time wins a chest with a random
// XP boost. The chest opens after three taps, and the student starts the boost right away or saves it for up
// to 24 hours. While it runs, every right answer (and every finished lesson) is worth more XP. One boost runs
// at a time: they never multiply, and one started during another waits for it to end. The extra XP goes to the student's total and
// the shop balance, never to the weekly league. Pure functions, tested in tests/chest.test.ts.
//
// Chests live in the progress record under their stage key (localProgress.ts), so two phones merge into one
// chest per stage (cloudProgress.ts). A chest that was not opened waits on the map.
import type { Answer } from "./quiz";
import type { Progress } from "./localProgress";
import { XP_DONE, XP_RIGHT } from "./roadmap";

/** `x` = how many times the usual XP, for `min` minutes. */
export type Prize = { x: number; min: number };
export type Chest = Prize & {
  /** When the stage was passed. */
  won: string;
  /** When the lid was opened and the boost saved; it can be started for SAVE_HOURS from here. */
  saved?: string;
  /** When its boost was started (older chests started as they opened, so they have no `saved`). */
  opened?: string;
};

/** What a chest can hold, with the chance of each. `tier` picks its colours and sound. */
export const PRIZES: (Prize & { chance: number; tier: 1 | 2 | 3 })[] = [
  { x: 2, min: 5, chance: 0.7, tier: 1 },
  { x: 2.5, min: 10, chance: 0.2, tier: 2 },
  { x: 3, min: 20, chance: 0.1, tier: 3 },
];

/** Taps it takes to open a chest. */
export const CHEST_TAPS = 3;

/** How long a saved boost can wait before it is started. */
export const SAVE_HOURS = 24;

/** The prize for a random number in [0, 1). */
export function rollPrize(rand: number): Prize {
  let sum = 0;
  for (const { x, min, chance } of PRIZES) {
    sum += chance;
    // The sums are rounded, so 0.7 + 0.2 is exactly 0.9.
    if (rand < Math.round(sum * 1000) / 1000) return { x, min };
  }
  const { x, min } = PRIZES[PRIZES.length - 1];
  return { x, min };
}

export function prizeTier(p: Prize): 1 | 2 | 3 {
  return PRIZES.find((q) => q.x === p.x && q.min === p.min)?.tier ?? 1;
}

/** The oldest chest still closed, or null. */
export function waitingChest(p: Progress): { key: string; chest: Chest } | null {
  const closed = Object.entries(p.chests ?? {}).filter(([, c]) => !c.opened && !c.saved);
  closed.sort(([ka, a], [kb, b]) => a.won.localeCompare(b.won) || ka.localeCompare(kb));
  return closed.length ? { key: closed[0][0], chest: closed[0][1] } : null;
}

/** Opens a chest and saves its boost (unchanged when there is none or it is open already). */
export function openChest(p: Progress, key: string, at: string): Progress {
  const c = p.chests?.[key];
  if (!c || c.saved || c.opened) return p;
  return { ...p, chests: { ...p.chests, [key]: { ...c, saved: at } } };
}

export type SavedBoost = Prize & { key: string; /** The last moment to start it (ms). */ expires: number };

/** The boosts that can be started now, the one that runs out first on top. */
export function savedBoosts(p: Progress, ms: number): SavedBoost[] {
  return Object.entries(p.chests ?? {})
    .flatMap(([key, c]) => (c.saved && !c.opened ? [{ key, x: c.x, min: c.min, expires: Date.parse(c.saved) + SAVE_HOURS * 3_600_000 }] : []))
    .filter((b) => ms < b.expires)
    .sort((a, b) => a.expires - b.expires || a.key.localeCompare(b.key));
}

/**
 * Starts a saved boost (unchanged when it is not saved or its time is over). During another boost it takes
 * the next place in line (`boosts`), so one that is about to expire is not lost while another runs.
 */
export function startBoost(p: Progress, key: string, at: string): Progress {
  if (!savedBoosts(p, Date.parse(at)).some((b) => b.key === key)) return p;
  return { ...p, chests: { ...p.chests, [key]: { ...p.chests![key], opened: at } } };
}

export type Boost = { x: number; from: number; until: number };

/**
 * When each started boost runs (milliseconds). They never overlap: one started during another
 * starts when that boost ends, so no minute of a prize is lost.
 */
export function boosts(p: Progress): (Boost & { key: string })[] {
  const open = Object.entries(p.chests ?? {}).flatMap(([key, c]) => (c.opened ? [{ key, c, at: Date.parse(c.opened) }] : []));
  open.sort((a, b) => a.at - b.at || a.key.localeCompare(b.key));
  let end = 0;
  return open.map(({ key, c, at }) => {
    const from = Math.max(at, end);
    end = from + c.min * 60_000;
    return { key, x: c.x, from, until: end };
  });
}

/** The boost running at a moment, or null. */
export function boostAt(p: Progress, ms: number): Boost | null {
  const b = boosts(p).find((o) => o.from <= ms && ms < o.until);
  return b ? { x: b.x, from: b.from, until: b.until } : null;
}

/** Extra XP of a lesson: each right answer by the boost at the moment it was given, the finish by the boost at the end. */
export function boostXp(p: Progress, answers: Answer[], doneAt: number): number {
  const extra = (ms: number) => (boostAt(p, ms)?.x ?? 1) - 1;
  const right = answers.filter((a) => a.correct).reduce((sum, a) => sum + XP_RIGHT * extra(a.at ?? doneAt), 0);
  return Math.round(right + XP_DONE * extra(doneAt));
}

/** The XP log id of a lesson's boost (an entry of its own, so the league can leave it out). */
export function boostXpId(lessonId: string): string {
  return `boost:${lessonId}`;
}

export function isBoostXp(id: string): boolean {
  return id.startsWith("boost:");
}

const KEY = /^[A-Za-z0-9][A-Za-z0-9_.:~-]{0,80}$/;
const iso = (v: unknown): v is string => typeof v === "string" && v.length <= 40 && /^\d{4}-\d{2}-\d{2}T/.test(v) && !Number.isNaN(Date.parse(v));

/** Checks chests sent by a phone; anything odd (or a prize that does not exist) is dropped. */
export function cleanChests(raw: unknown): Record<string, Chest> {
  const out: Record<string, Chest> = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
  for (const [key, v] of Object.entries(raw as Record<string, unknown>).slice(0, 500)) {
    const o = v as Record<string, unknown> | null;
    if (!KEY.test(key) || !o || typeof o !== "object" || !iso(o.won)) continue;
    const prize = PRIZES.find((q) => q.x === o.x && q.min === o.min);
    if (!prize) continue;
    out[key] = { x: prize.x, min: prize.min, won: o.won, ...(iso(o.saved) ? { saved: o.saved } : {}), ...(iso(o.opened) ? { opened: o.opened } : {}) };
  }
  return out;
}

// One order for two copies of the same chest: started before saved before closed, then the earlier one, then the smaller prize.
function rank(c: Chest): string {
  return `${c.opened ?? "~"}|${c.saved ?? "~"}|${c.won}|${c.x}`;
}

/** Joins the chests of two copies: one chest per stage, and a saved or started boost stays so. */
export function mergeChests(a: Record<string, Chest> | undefined, b: Record<string, Chest> | undefined): Record<string, Chest> {
  const out: Record<string, Chest> = { ...(a ?? {}) };
  for (const [key, c] of Object.entries(b ?? {})) if (!out[key] || rank(c) < rank(out[key])) out[key] = c;
  return out;
}

/** Time left to start a saved boost, in Hebrew: "23 שעות", "שעתיים", "40 דקות". */
export function timeLeft(ms: number): string {
  const min = Math.max(1, Math.floor(ms / 60_000));
  const h = Math.floor(min / 60);
  if (h > 2) return `${h} שעות`;
  if (h === 2) return "שעתיים";
  if (h === 1) return "שעה";
  return min === 1 ? "דקה" : `${min} דקות`;
}

/** "3:07" for the time left in a boost. */
export function clock(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
