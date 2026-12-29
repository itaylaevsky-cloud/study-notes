// Student app leagues: Riemann (bronze) -> Lebesgue (silver) -> Fourier (gold). The score is the league
// XP of all weeks together (it never restarts); weeks start on Sunday (Israel time). At the end of each
// week the top 5 of a league by that total move up and the bottom 5 move down. The winner of the week
// is whoever earned the most XP in that week alone. From SPLIT_WEEKS on, a week has two parts: XP counts Sunday to Wednesday, and then
// the streak must be kept (practice on Thursday and Friday) or the member drops one league.
// Pure functions (tests in tests/leagues.test.ts).

export type LeagueId = 1 | 2 | 3;
export const LEAGUES: Record<LeagueId, { name: string; metal: string; short: string }> = {
  1: { name: "ליגת רימן", metal: "ארד", short: "רימן" },
  2: { name: "ליגת לבג", metal: "כסף", short: "לבג" },
  3: { name: "ליגת פורייה", metal: "זהב", short: "פורייה" },
};
export const MOVE = 5;

/** One-off (Itay's decision): in the first league week 8 more places move up from Riemann to Lebesgue. */
const EXTRA_UP: Record<string, Partial<Record<LeagueId, number>>> = { "2026-12-20": { 1: 8 } };
/** How many places move up from this league at the end of the week that starts on `week`. */
export const placesUp = (league: LeagueId, week: string) => (league < 3 ? MOVE + (EXTRA_UP[week]?.[league] ?? 0) : 0);

/** The first league week (a Sunday, Israel time). Before it the leagues are locked: no joining,
 *  no weekly XP saved, and no week is settled, so everyone starts the same day. */
export const LEAGUES_OPEN = "2026-12-20";
export const leaguesOpen = (today: string) => today >= LEAGUES_OPEN;

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** The Sunday that starts the week of `day` ("YYYY-MM-DD"). */
export function weekStart(day: string): string {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - d.getUTCDay());
  return d.toISOString().slice(0, 10);
}

export function addDays(day: string, n: number): string {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

const weekday = (day: string) => new Date(`${day}T12:00:00Z`).getUTCDay();

/** The first week with the two parts (a Sunday): XP Sunday to Wednesday, then keeping the streak. */
export const SPLIT_WEEKS = "2027-01-03";
/** The last day of the week whose XP counts: Wednesday, or Saturday in the weeks before SPLIT_WEEKS. */
export const lastXpDay = (week: string) => addDays(week, week >= SPLIT_WEEKS ? 3 : 6);
/** "xp": this week's XP is being counted. "streak": the ranking is closed, now the streak must be kept. */
export const phase = (today: string): "xp" | "streak" => (today <= lastXpDay(weekStart(today)) ? "xp" : "streak");

/** Days left to earn XP this week, counting today (0 once the ranking is closed). */
export function daysLeft(today: string): number {
  return Math.max(0, weekday(lastXpDay(weekStart(today))) - weekday(today) + 1);
}

/** The days a member must practise (or revive) to stay in the league: Thursday and Friday. A missed
 *  Saturday never costs a league, so nobody has to practise on Shabbat. */
export const guardDays = (week: string) => [addDays(week, 4), addDays(week, 5)];
/** Whether the streak was kept; `days` = practice days and revived days together (shop.ts streakDays). */
export const keptStreak = (days: string[], week: string) => guardDays(week).every((d) => days.includes(d));

/** The week whose guard days still matter today: this week from Thursday, last week on Sunday (the last
 *  day for a revival). Null on the other days and before SPLIT_WEEKS. */
export function guardWeek(today: string): string | null {
  const week = weekStart(today);
  const w = weekday(today) === 0 ? addDays(week, -7) : phase(today) === "streak" ? week : null;
  return w && w >= SPLIT_WEEKS ? w : null;
}

/** Something to settle once: `key` is the day it falls due, and its row in study.league_settled. */
export type Settle = { key: string; kind: "xp" | "streak"; week: string };

/** Everything due by `today` for the last few weeks, oldest first. The ranking closes the day after
 *  lastXpDay; the streak check runs on the Monday after, so a streak can be revived all Sunday. */
export function dueSettles(today: string): Settle[] {
  const out: Settle[] = [];
  for (let i = 3; i >= 0; i--) {
    const week = addDays(weekStart(today), -7 * i);
    if (week < LEAGUES_OPEN) continue;
    out.push({ key: addDays(lastXpDay(week), 1), kind: "xp", week });
    if (week >= SPLIT_WEEKS) out.push({ key: addDays(week, 8), kind: "streak", week });
  }
  return out.filter((s) => s.key <= today).sort((a, b) => a.key.localeCompare(b.key));
}

/** Members who drop one league because they did not keep the streak. Not from Riemann, and not whoever
 *  already moved down in this week's ranking. A member who moved up simply goes back. */
export function settleStreak(members: (Member & { last_move: number; last_move_week: string | null })[], days: Map<string, string[]>, week: string): Map<string, LeagueId> {
  const ranked = addDays(lastXpDay(week), 1);
  const out = new Map<string, LeagueId>();
  for (const m of members) {
    if (m.league === 1 || (m.last_move < 0 && m.last_move_week === ranked)) continue;
    if (!keptStreak(days.get(m.email) ?? [], week)) out.set(m.email, (m.league - 1) as LeagueId);
  }
  return out;
}

/** Which "you moved" line to show today: the move is told for a few days after the day it happened. */
export function moveNotice(move: number, movedOn: string | null, today: string): "up" | "down" | "streak" | null {
  if (!move || !movedOn || today < movedOn || today > addDays(movedOn, movedOn < SPLIT_WEEKS ? 6 : 3)) return null;
  return move > 0 ? "up" : weekday(movedOn) === 1 ? "streak" : "down";
}

/** XP earned this week from the phone's XP per day (only the days that count). */
export function weekXp(xpDays: Record<string, number> | undefined, today: string): number {
  const start = weekStart(today);
  const end = lastXpDay(start);
  let sum = 0;
  for (const [d, v] of Object.entries(xpDays ?? {})) if (DAY.test(d) && d >= start && d <= today && d <= end) sum += Math.max(0, v | 0);
  return sum;
}

export type WeekRow = { email: string; week_start: string; xp: number };
/** From the saved weeks: every member's total up to and including `week`, and that week's part of it.
 *  Weeks before the leagues opened do not count. */
export function sumWeeks(rows: WeekRow[], week: string): { total: Map<string, number>; week: Map<string, number> } {
  const out = { total: new Map<string, number>(), week: new Map<string, number>() };
  const add = (m: Map<string, number>, r: WeekRow) => m.set(r.email, (m.get(r.email) ?? 0) + r.xp);
  for (const r of rows) {
    if (r.week_start < LEAGUES_OPEN || r.week_start > week) continue;
    add(out.total, r);
    if (r.week_start === week) add(out.week, r);
  }
  return out;
}

/** Nickname as typed: 2 to 16 letters (any language), digits, spaces, _ - . ; null if not allowed. */
export function cleanNickname(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const s = v.normalize("NFC").replace(/\s+/g, " ").trim();
  if (s.length < 2 || s.length > 16) return null;
  if (!/^[\p{L}\p{N} _.\-]+$/u.test(s)) return null;
  return s;
}

/** Key for "already taken": case and spaces ignored. */
export const nicknameKey = (s: string) => s.toLowerCase().replace(/\s+/g, "");

export type Member = { email: string; league: LeagueId };

/** End of a week: new league for every member that moves (email -> new league), from the total XP so far.
 *  In each league, the top 5 (`placesUp`) with any XP move up (not from Fourier). Of the rest, the bottom 5 move
 *  down (not from Riemann); in a league of 10 or fewer only those with no XP at all move down. */
export function settleWeek(members: Member[], xp: Map<string, number>, week: string): Map<string, LeagueId> {
  const moves = new Map<string, LeagueId>();
  for (const league of [1, 2, 3] as LeagueId[]) {
    const ranked = members
      .filter((m) => m.league === league)
      .map((m) => ({ ...m, xp: xp.get(m.email) ?? 0 }))
      .sort((a, b) => b.xp - a.xp || a.email.localeCompare(b.email));
    const up = ranked.filter((m) => m.xp > 0).slice(0, placesUp(league, week));
    const upSet = new Set(up.map((m) => m.email));
    for (const m of up) moves.set(m.email, (league + 1) as LeagueId);
    if (league > 1) {
      const rest = ranked.filter((m) => !upSet.has(m.email));
      const candidates = ranked.length > 2 * MOVE ? rest : rest.filter((m) => m.xp === 0);
      for (const m of candidates.slice(-MOVE)) moves.set(m.email, (league - 1) as LeagueId);
    }
  }
  return moves;
}

/** One row of a league board; `xp` = total of all weeks, `week` = this week's part of it, `wins` = the league of each week this member came first, oldest first. */
export type BoardRow = { nickname: string; xp: number; week: number; me: boolean; wins?: LeagueId[] };

/** Sorted board with ranks and the zone of each place (up / down / stay) for this league.
 *  While nobody in the league has XP yet nobody is marked up or down. */
export function zones(rows: BoardRow[], league: LeagueId, week: string): (BoardRow & { rank: number; zone: "up" | "down" | "stay" })[] {
  const sorted = [...rows].sort((a, b) => b.xp - a.xp || a.nickname.localeCompare(b.nickname, "he"));
  const n = sorted.length;
  const started = sorted.some((r) => r.xp > 0);
  return sorted.map((r, i) => {
    let zone: "up" | "down" | "stay" = "stay";
    if (i < placesUp(league, week) && r.xp > 0) zone = "up";
    else if (started && league > 1 && (n > 2 * MOVE ? i >= n - MOVE : r.xp === 0)) zone = "down";
    return { ...r, rank: i + 1, zone };
  });
}

/** First place of each league in a finished week: the member with the most XP (more than 0).
 *  Ties go to the same order as settleWeek (email), so the winner is always one person. */
export function weekWinners(members: Member[], xp: Map<string, number>): Map<LeagueId, { email: string; xp: number }> {
  const out = new Map<LeagueId, { email: string; xp: number }>();
  for (const m of members) {
    const v = xp.get(m.email) ?? 0;
    if (v <= 0) continue;
    const best = out.get(m.league);
    if (!best || v > best.xp || (v === best.xp && m.email.localeCompare(best.email) < 0)) out.set(m.league, { email: m.email, xp: v });
  }
  return out;
}

/** Text of the winners announcement, Fourier league first. */
export function winnersText(winners: { league: LeagueId; nickname: string; xp: number }[]): string {
  return [...winners]
    .sort((a, b) => b.league - a.league)
    .map((w) => `${["", "🥉", "🥈", "🥇"][w.league]} ${LEAGUES[w.league].name}: ${w.nickname}, עם \u2066${w.xp}\u00a0XP\u2069`)
    .join("\n");
}
