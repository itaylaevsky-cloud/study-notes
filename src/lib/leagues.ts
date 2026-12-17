// Student app leagues: Riemann (bronze) -> Lebesgue (silver) -> Fourier (gold). Weekly XP, weeks
// start on Sunday (Israel time). At the end of each week the top 5 of a league move up and the
// bottom 5 move down. Pure functions (tests in tests/leagues.test.ts).

export type LeagueId = 1 | 2 | 3;
export const LEAGUES: Record<LeagueId, { name: string; metal: string; short: string }> = {
  1: { name: "ליגת רימן", metal: "ארד", short: "רימן" },
  2: { name: "ליגת לבג", metal: "כסף", short: "לבג" },
  3: { name: "ליגת פורייה", metal: "זהב", short: "פורייה" },
};
export const MOVE = 5;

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

/** Days left in the week, counting today (Sunday = 7, Saturday = 1). */
export function daysLeft(today: string): number {
  return 7 - new Date(`${today}T12:00:00Z`).getUTCDay();
}

/** XP earned this week from the phone's XP per day. */
export function weekXp(xpDays: Record<string, number> | undefined, today: string): number {
  const start = weekStart(today);
  let sum = 0;
  for (const [d, v] of Object.entries(xpDays ?? {})) if (DAY.test(d) && d >= start && d <= today) sum += Math.max(0, v | 0);
  return sum;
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

/** End of a week: new league for every member that moves (email -> new league), from that week's XP.
 *  In each league, the top 5 with any XP move up (not from Fourier). Of the rest, the bottom 5 move
 *  down (not from Riemann); in a league of 10 or fewer only those with no XP at all move down. */
export function settleWeek(members: Member[], xp: Map<string, number>): Map<string, LeagueId> {
  const moves = new Map<string, LeagueId>();
  for (const league of [1, 2, 3] as LeagueId[]) {
    const ranked = members
      .filter((m) => m.league === league)
      .map((m) => ({ ...m, xp: xp.get(m.email) ?? 0 }))
      .sort((a, b) => b.xp - a.xp || a.email.localeCompare(b.email));
    const up = league < 3 ? ranked.filter((m) => m.xp > 0).slice(0, MOVE) : [];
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

export type BoardRow = { nickname: string; xp: number; me: boolean };

/** Sorted board with ranks and the zone of each place (up / down / stay) for this league. */
export function zones(rows: BoardRow[], league: LeagueId): (BoardRow & { rank: number; zone: "up" | "down" | "stay" })[] {
  const sorted = [...rows].sort((a, b) => b.xp - a.xp || a.nickname.localeCompare(b.nickname, "he"));
  const n = sorted.length;
  return sorted.map((r, i) => {
    let zone: "up" | "down" | "stay" = "stay";
    if (league < 3 && i < MOVE && r.xp > 0) zone = "up";
    else if (league > 1 && (n > 2 * MOVE ? i >= n - MOVE : r.xp === 0)) zone = "down";
    return { ...r, rank: i + 1, zone };
  });
}
