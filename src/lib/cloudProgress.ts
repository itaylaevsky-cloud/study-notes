// Cloud progress (student app): the phone's progress record is also kept on the server, per signed-in
// email and course, so it follows the student to any phone or browser. Pure functions only (tested in
// tests/cloudProgress.test.ts); the phone side is src/lib/cloudSync.ts, the server side /api/cloud-progress.
//
// Two copies can change apart (two phones, one of them offline), so merging must never lose or double
// anything, whatever the order: merge(a, b) = merge(b, a), merge(a, merge(a, b)) = merge(a, b).
// - stages: the best result of each stage (best score, most stars);
// - practice days: joined;
// - XP: a log of single lessons, each with its own id, joined (so the same lesson never counts twice);
//   the total and the XP per day (the league, without open question and boost XP) are worked out from the log;
// - concept strength: the value written last (each has a time);
// - recent tests: joined, the last 30 kept;
// - shop purchases: joined by id (shop.ts), so one purchase is never charged twice;
// - prize chests: one per stage, started wins over saved, saved over closed (chest.ts);
// - a progress reset starts a new generation (its time): the newer generation wins as a whole.
import type { Progress, StageResult } from "./localProgress";
import { cleanChests, isBoostXp, mergeChests } from "./chest";
import { cleanPurchases, isOpenXp, mergePurchases } from "./shop";

/** XP entries: lesson id -> [day "YYYY-MM-DD" ("" when unknown), xp]. */
export type XpLog = Record<string, [string, number]>;

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const KEY = /^[A-Za-z0-9][A-Za-z0-9_.:~-]{0,80}$/;
const MAX_ATTEMPTS = 30;
const MAX_DAYS = 400;
const MAX_LOG = 5000;
const XP_DAYS = 60;

/**
 * The XP total and the XP per day (last 60 days) from the log. XP that staff gave for an open question and
 * the extra XP of a chest's boost are in the total (so they can be spent in the shop) but not in the days,
 * which are the weekly league's score.
 */
export function xpFromLog(log: XpLog): { xp: number; xpDays: Record<string, number> } {
  let xp = 0;
  const per: Record<string, number> = {};
  for (const [id, [day, n]] of Object.entries(log)) {
    xp += n;
    if (day && !isOpenXp(id) && !isBoostXp(id)) per[day] = (per[day] ?? 0) + n;
  }
  const xpDays = Object.fromEntries(
    Object.entries(per)
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-XP_DAYS),
  );
  return { xp, xpDays };
}

/**
 * A record from before the log existed (XP only as a total and per day): its XP becomes log entries
 * named after this device, so two old phones add up (as the staff screen counted them) and the same
 * phone never counts twice. Records that already have a log come back unchanged.
 */
export function withXpLog(p: Progress, device: string): Progress {
  if (p.xpLog) return p;
  const log: XpLog = {};
  let inDays = 0;
  for (const [day, n] of Object.entries(p.xpDays ?? {})) {
    if (!DAY.test(day) || !(n > 0)) continue;
    log[`old:${device}:${day}`] = [day, n];
    inDays += n;
  }
  const rest = (p.xp ?? 0) - inDays;
  if (rest > 0) log[`old:${device}`] = ["", rest];
  return { ...p, xpLog: log, ...xpFromLog(log) };
}

function mergeStage(a: StageResult | undefined, b: StageResult | undefined): StageResult {
  if (!a) return b!;
  if (!b) return a;
  const at = a.best !== b.best ? (a.best > b.best ? a.at : b.at) : a.at < b.at ? a.at : b.at;
  return { stars: Math.max(a.stars, b.stars), best: Math.max(a.best, b.best), at };
}

function attemptKey(x: { kind: string; score: number; at: string }): string {
  return `${x.at}|${x.kind}|${x.score}`;
}

/** Merges two progress records of the same student and course (see the rules at the top). */
export function mergeProgress(a: Progress, b: Progress): Progress {
  const ga = a.gen ?? 0;
  const gb = b.gen ?? 0;
  if (ga !== gb) return ga > gb ? a : b;

  const strength: Record<string, number> = {};
  const strengthAt: Record<string, string> = {};
  for (const k of new Set([...Object.keys(a.strength), ...Object.keys(b.strength)])) {
    const ta = a.strengthAt?.[k] ?? "";
    const tb = b.strengthAt?.[k] ?? "";
    const va = a.strength[k];
    const vb = b.strength[k];
    let pick: "a" | "b";
    if (va === undefined) pick = "b";
    else if (vb === undefined) pick = "a";
    else if (ta !== tb) pick = ta > tb ? "a" : "b";
    else pick = va >= vb ? "a" : "b";
    strength[k] = pick === "a" ? va : vb;
    const t = pick === "a" ? ta : tb;
    if (t) strengthAt[k] = t;
  }

  const seen = new Map<string, { kind: string; score: number; at: string }>();
  for (const x of [...a.attempts, ...b.attempts]) seen.set(attemptKey(x), x);
  const attempts = [...seen.entries()]
    .sort(([ka, xa], [kb, xb]) => xa.at.localeCompare(xb.at) || ka.localeCompare(kb))
    .map(([, x]) => x)
    .slice(-MAX_ATTEMPTS);

  const stages: Record<string, StageResult> = {};
  for (const k of new Set([...Object.keys(a.stages ?? {}), ...Object.keys(b.stages ?? {})])) stages[k] = mergeStage(a.stages?.[k], b.stages?.[k]);

  const days = [...new Set([...(a.days ?? []), ...(b.days ?? [])])].sort().slice(-MAX_DAYS);

  const xpLog: XpLog = { ...(a.xpLog ?? {}) };
  for (const [id, e] of Object.entries(b.xpLog ?? {})) {
    const old = xpLog[id];
    if (!old || e[1] > old[1] || (e[1] === old[1] && e[0] > old[0])) xpLog[id] = e;
  }

  const out: Progress = { strength, attempts, stages, days, xpLog, ...xpFromLog(xpLog) };
  if (Object.keys(strengthAt).length) out.strengthAt = strengthAt;
  const purchases = mergePurchases(a.purchases, b.purchases);
  if (Object.keys(purchases).length) out.purchases = purchases;
  const chests = mergeChests(a.chests, b.chests);
  if (Object.keys(chests).length) out.chests = chests;
  if (ga) out.gen = ga;
  return out;
}

/** Same content (key order ignored), to skip writes that change nothing. */
export function sameProgress(a: Progress, b: Progress): boolean {
  return canonical(a) === canonical(b);
}

function canonical(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(canonical).join(",")}]`;
  if (v && typeof v === "object")
    return `{${Object.keys(v)
      .filter((k) => (v as Record<string, unknown>)[k] !== undefined)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${canonical((v as Record<string, unknown>)[k])}`)
      .join(",")}}`;
  return JSON.stringify(v);
}

const num = (v: unknown, lo: number, hi: number): number | null => (typeof v === "number" && Number.isFinite(v) && v >= lo && v <= hi ? v : null);
const iso = (v: unknown): string | null => (typeof v === "string" && v.length <= 40 && /^\d{4}-\d{2}-\d{2}T/.test(v) ? v : null);

/** Checks a record sent by a phone; anything odd is dropped. Null when it is not a progress record. */
export function cleanProgress(raw: unknown): Progress | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  if (!r.strength || typeof r.strength !== "object" || !Array.isArray(r.attempts)) return null;

  const strength: Record<string, number> = {};
  for (const [k, v] of Object.entries(r.strength as Record<string, unknown>).slice(0, 2000)) {
    const n = num(v, 0, 1);
    if (KEY.test(k) && n !== null) strength[k] = n;
  }
  const strengthAt: Record<string, string> = {};
  if (r.strengthAt && typeof r.strengthAt === "object")
    for (const [k, v] of Object.entries(r.strengthAt as Record<string, unknown>).slice(0, 2000)) {
      const t = iso(v);
      if (k in strength && t) strengthAt[k] = t;
    }
  const attempts = (r.attempts as unknown[])
    .slice(-MAX_ATTEMPTS)
    .flatMap((x) => {
      const o = x as Record<string, unknown>;
      const score = num(o?.score, 0, 1);
      const at = iso(o?.at);
      return typeof o?.kind === "string" && o.kind.length <= 20 && score !== null && at ? [{ kind: o.kind, score, at }] : [];
    });
  const stages: Record<string, StageResult> = {};
  if (r.stages && typeof r.stages === "object")
    for (const [k, v] of Object.entries(r.stages as Record<string, unknown>).slice(0, 500)) {
      const o = v as Record<string, unknown>;
      const stars = num(o?.stars, 0, 3);
      const best = num(o?.best, 0, 100);
      const at = iso(o?.at);
      if (KEY.test(k) && stars !== null && best !== null && at) stages[k] = { stars: Math.round(stars), best, at };
    }
  const days = Array.isArray(r.days) ? [...new Set(r.days.filter((d): d is string => typeof d === "string" && DAY.test(d)))].sort().slice(-MAX_DAYS) : [];
  const xpLog: XpLog = {};
  if (r.xpLog && typeof r.xpLog === "object")
    for (const [id, e] of Object.entries(r.xpLog as Record<string, unknown>).slice(-MAX_LOG)) {
      if (!KEY.test(id) || !Array.isArray(e) || e.length !== 2) continue;
      const day = typeof e[0] === "string" && (e[0] === "" || DAY.test(e[0])) ? e[0] : null;
      const n = num(e[1], 0, 100_000);
      if (day !== null && n !== null) xpLog[id] = [day, Math.round(n)];
    }
  const out: Progress = { strength, attempts, stages, days, xpLog, ...xpFromLog(xpLog) };
  if (Object.keys(strengthAt).length) out.strengthAt = strengthAt;
  const purchases = cleanPurchases(r.purchases);
  if (Object.keys(purchases).length) out.purchases = purchases;
  const chests = cleanChests(r.chests);
  if (Object.keys(chests).length) out.chests = chests;
  const gen = num(r.gen, 0, 1e14);
  if (gen) out.gen = Math.round(gen);
  return out;
}
