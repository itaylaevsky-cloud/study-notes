// The shop (student app): XP the student earned can be spent on a streak revival, on opening every stage
// of the map, or on opening the weekly open question (graded by staff, src/lib/openQuestion.ts).
// Pure functions, tested in tests/shop.test.ts.
//
// XP stays "earned" everywhere it was before (map, leagues, staff screen); spending is a separate list of
// purchases in the progress record, each under its own id, so two phones merge without charging twice
// (cloudProgress.ts mergeProgress joins them). The balance = earned XP - the sum of the purchases.
import type { Progress } from "./localProgress";
import { dayOf, daysBetween, streak } from "./roadmap";

export type ShopItem = "revive" | "unlock" | "open";
export type Purchase = {
  item: ShopItem;
  xp: number;
  at: string;
  /** A streak revival: the missed days it fills (they count for the streak, not as practice days). */
  days?: string[];
  /** An open question whose time ran out with no answer: it costs nothing. Once set it stays set. */
  refunded?: true;
};

/** Prices in XP. "revive" is the first revival's price (see revivePrice). "open" is paid again for every new weekly question. */
export const PRICES: Record<ShopItem, number> = { revive: 200, unlock: 1000, open: 200 };

/** Every revival a student buys makes their next one this much dearer. */
export const REVIVE_STEP = 100;

/** The weekly open question is only for students with a streak of at least this many days. */
export const OPEN_MIN_STREAK = 3;

/** A streak can be revived when it broke at most this many days in a row ago (missed days). */
export const REVIVE_MAX_GAP = 3;
/** ... and for this many days after the last missed day, so a missed Thursday can still be revived on
 *  Sunday, the last day that saves the league (leagues.ts guardDays). */
export const REVIVE_WITHIN = 3;

/** Purchase id of "open every stage" (one per course). */
export const UNLOCK_ID = "unlock";

export function spentXp(p: Progress): number {
  return Object.values(p.purchases ?? {}).reduce((a, x) => a + (x.refunded ? 0 : x.xp), 0);
}

/** XP left to spend. */
export function balance(p: Progress): number {
  return Math.max(0, (p.xp ?? 0) - spentXp(p));
}

export function hasUnlockAll(p: Progress): boolean {
  return !!p.purchases?.[UNLOCK_ID];
}

/** What the next streak revival costs this student: 200 XP, then 300, 400... */
export function revivePrice(p: Progress): number {
  const bought = Object.values(p.purchases ?? {}).filter((x) => x.item === "revive").length;
  return PRICES.revive + REVIVE_STEP * bought;
}

/** Why there is nothing to revive right now, in Hebrew (call when reviveOffer is null). */
export function whyNoRevive(p: Progress, today: string): string {
  const days = streakDays(p);
  const run = streak(days, today);
  if (run > 0) return `הסטריק שלכם חי ובועט: ${run === 1 ? "יום אחד" : `${run} ימים`} ברצף. אין מה להחיות, שמרו את ה-XP.`;
  if (!days.length) return "עוד לא התחלתם סטריק. תרגול אחד היום, ויש לכם רצף.";
  return `הסטריק נשבר לפני יותר מדי זמן. אפשר להחיות רק אם פספסתם עד ${REVIVE_MAX_GAP} ימים, ועד ${REVIVE_WITHIN} ימים אחרי. תרגול אחד היום מתחיל רצף חדש.`;
}

/** Practice days and revived days together: what the streak, the week row and Fourier count. */
export function streakDays(p: Progress): string[] {
  const revived = Object.values(p.purchases ?? {}).flatMap((x) => (x.item === "revive" ? (x.days ?? []) : []));
  if (!revived.length) return p.days ?? [];
  return [...new Set([...(p.days ?? []), ...revived])].sort();
}

function shift(day: string, n: number): string {
  const [y, m, d] = day.split("-").map(Number);
  return dayOf(new Date(y, m - 1, d + n, 12));
}

/** Days still missing from the streak the open question needs (0 = it is open). Revived days count. */
export function openStreakMissing(p: Progress, today: string): number {
  return Math.max(0, OPEN_MIN_STREAK - streak(streakDays(p), today));
}

export type ReviveOffer = {
  /** The missed days the revival fills, oldest first. */
  missing: string[];
  /** The streak it brings back (today's or yesterday's run joined with the old one). */
  after: number;
  /** The streak that broke. */
  lost: number;
  id: string;
};

/**
 * A streak revival on sale: the streak broke (1 to 3 missed days) no more than 3 days ago, so the
 * student either did not practise since, or started a new run of a day or two that the revival joins
 * to the old one. Null when there is nothing to revive.
 */
export function reviveOffer(p: Progress, today: string): ReviveOffer | null {
  const all = streakDays(p);
  const set = new Set(all);
  // Start of the run that is still alive (ends today or yesterday); today when there is none.
  let start = today;
  if (set.has(today) || set.has(shift(today, -1))) {
    start = set.has(today) ? today : shift(today, -1);
    while (set.has(shift(start, -1))) start = shift(start, -1);
  }
  const before = all.filter((d) => d < start).pop();
  if (!before) return null;
  const missing: string[] = [];
  for (let d = shift(before, 1); d < start; d = shift(d, 1)) missing.push(d);
  if (!missing.length || missing.length > REVIVE_MAX_GAP) return null;
  if (daysBetween(missing[missing.length - 1], today) > REVIVE_WITHIN) return null;
  const lost = streak(all, before);
  const joined = [...all, ...missing];
  return { missing, lost, after: streak(joined, today), id: `revive:${missing[0]}` };
}

/** Whether revivals on sale today can still fill all of these days. It can take two: a missed Thursday
 *  and a missed Saturday with practice on Friday are two separate gaps, revived one after the other. */
export function canRevive(p: Progress, wanted: string[], today: string): boolean {
  let q = p;
  for (let i = 0; i < 4; i++) {
    const days = streakDays(q);
    if (wanted.every((d) => days.includes(d))) return true;
    const offer = reviveOffer(q, today);
    if (!offer) return false;
    q = { ...q, purchases: { ...(q.purchases ?? {}), [offer.id]: { item: "revive", xp: 0, at: "", days: offer.missing } } };
  }
  return false;
}

export type BuyResult = { next: Progress } | { error: string };

/** Buys a streak revival or "open every stage" on the phone. The open question is bought on the server. */
export function buy(p: Progress, item: "revive" | "unlock", today: string, at: string): BuyResult {
  const price = item === "revive" ? revivePrice(p) : PRICES[item];
  if (balance(p) < price) return { error: `צריך ${price} XP, ויש לכם ${balance(p)}` };
  let id: string;
  let purchase: Purchase;
  if (item === "revive") {
    const offer = reviveOffer(p, today);
    if (!offer) return { error: "אין סטריק להחיות כרגע" };
    id = offer.id;
    purchase = { item, xp: price, at, days: offer.missing };
  } else {
    if (hasUnlockAll(p)) return { error: "כל השלבים כבר פתוחים" };
    id = UNLOCK_ID;
    purchase = { item, xp: price, at };
  }
  return { next: { ...p, purchases: { ...(p.purchases ?? {}), [id]: purchase } } };
}

/** The purchase id of an open question; answerId is the student's row, made when they buy the question. */
export function openPurchaseId(answerId: number): string {
  return `open:${answerId}`;
}

/** The purchase of an open question (made on the server). */
export function openPurchase(answerId: number, at: string): Record<string, Purchase> {
  return { [openPurchaseId(answerId)]: { item: "open", xp: PRICES.open, at } };
}

/** The XP entry of a graded open question answer (cloudProgress.ts XpLog id). */
export function openXpId(answerId: number): string {
  return `open:${answerId}`;
}

/** Whether an XP log entry came from a graded open question (it does not count in the weekly league). */
export function isOpenXp(id: string): boolean {
  return id.startsWith("open:");
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const ID = /^[A-Za-z0-9][A-Za-z0-9_.:~-]{0,80}$/;

/** Checks purchases sent by a phone; anything odd is dropped. */
export function cleanPurchases(raw: unknown): Record<string, Purchase> {
  const out: Record<string, Purchase> = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
  for (const [id, v] of Object.entries(raw as Record<string, unknown>).slice(0, 500)) {
    const o = v as Record<string, unknown>;
    if (!ID.test(id) || !o || typeof o !== "object") continue;
    const item = o.item;
    if (item !== "revive" && item !== "unlock" && item !== "open") continue;
    const xp = typeof o.xp === "number" && Number.isFinite(o.xp) && o.xp >= 0 && o.xp <= 100_000 ? Math.round(o.xp) : null;
    const at = typeof o.at === "string" && o.at.length <= 40 && /^\d{4}-\d{2}-\d{2}T/.test(o.at) ? o.at : null;
    if (xp === null || !at) continue;
    const purchase: Purchase = { item, xp, at };
    if (item === "revive") {
      const days = Array.isArray(o.days) ? o.days.filter((d): d is string => typeof d === "string" && DAY.test(d)).slice(0, REVIVE_MAX_GAP) : [];
      if (!days.length) continue;
      purchase.days = days;
    }
    if (item === "open" && o.refunded === true) purchase.refunded = true;
    out[id] = purchase;
  }
  return out;
}

/** Joins the purchases of two copies; the same id on both is one purchase (the larger price wins, so merging is symmetric), and a refund on either side holds. */
export function mergePurchases(a: Record<string, Purchase> | undefined, b: Record<string, Purchase> | undefined): Record<string, Purchase> {
  const out: Record<string, Purchase> = { ...(a ?? {}) };
  for (const [id, x] of Object.entries(b ?? {})) {
    const old = out[id];
    if (!old || x.xp > old.xp || (x.xp === old.xp && (x.at < old.at || (x.at === old.at && JSON.stringify(x) < JSON.stringify(old))))) out[id] = x;
    if (old?.refunded || x.refunded) out[id] = { ...out[id], refunded: true };
  }
  return out;
}
