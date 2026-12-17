// Student app leagues on the server: weekly XP per device, members and nicknames, the board of a
// league, and settling a finished week (once, guarded by study.league_settled).
import "server-only";
import { db, must } from "./db";
import { israelDay } from "../streakReminder";
import { addDays, daysLeft, nicknameKey, settleWeek, weekStart, zones, type BoardRow, type LeagueId, type Member } from "../leagues";
import { isStaffRole } from "../staff";

export async function saveWeekXp(email: string, device: string, week: string, xp: number): Promise<void> {
  must(await db().from("week_xp").upsert({ email, device, week_start: week, xp, updated_at: new Date().toISOString() }, { onConflict: "email,device,week_start" }));
}

async function xpOfWeek(week: string): Promise<Map<string, number>> {
  const rows = must(await db().from("week_xp").select("email, xp").eq("week_start", week).limit(20000)) as { email: string; xp: number }[];
  const out = new Map<string, number>();
  for (const r of rows) out.set(r.email, (out.get(r.email) ?? 0) + r.xp);
  return out;
}

/** Emails in calm learning mode (the latest report of any of their devices says so). */
async function calmEmails(): Promise<Set<string>> {
  const rows = must(await db().from("student_progress").select("email, calm, updated_at").limit(10000)) as { email: string; calm: boolean; updated_at: string }[];
  const latest = new Map<string, { calm: boolean; at: string }>();
  for (const r of rows) {
    const old = latest.get(r.email);
    if (!old || r.updated_at > old.at) latest.set(r.email, { calm: r.calm, at: r.updated_at });
  }
  return new Set([...latest].filter(([, v]) => v.calm).map(([e]) => e));
}

/** Settles last week once, the first time anyone looks at the leagues in a new week. */
export async function ensureSettled(today = israelDay(new Date())): Promise<void> {
  const week = weekStart(today);
  const { data: done } = await db().from("league_settled").select("week_start").eq("week_start", week).maybeSingle();
  if (done) return;
  const { data: before } = await db().from("league_settled").select("week_start").lt("week_start", week).order("week_start", { ascending: false }).limit(1).maybeSingle();
  // The lock: only the request whose insert lands settles the week.
  const claimed = must(await db().from("league_settled").upsert({ week_start: week }, { onConflict: "week_start", ignoreDuplicates: true }).select("week_start")) as unknown[];
  if (!claimed.length || !before) return;
  const prev = addDays(week, -7);
  const calm = await calmEmails();
  const members = (must(await db().from("league_members").select("email, league").limit(10000)) as Member[]).filter((m) => !calm.has(m.email));
  const moves = settleWeek(members, await xpOfWeek(prev));
  const byLeague = new Map<number, string[]>();
  for (const [email, league] of moves) byLeague.set(league, [...(byLeague.get(league) ?? []), email]);
  const current = new Map(members.map((m) => [m.email, m.league]));
  for (const [league, emails] of byLeague) {
    for (const dir of [1, -1]) {
      const list = emails.filter((e) => Math.sign(league - (current.get(e) ?? league)) === dir);
      if (list.length) must(await db().from("league_members").update({ league, last_move: dir, last_move_week: week, updated_at: new Date().toISOString() }).in("email", list));
    }
  }
}

export type LeagueView = {
  member: { nickname: string; league: LeagueId; last_move: number; moved_this_week: boolean } | null;
  league: LeagueId;
  days_left: number;
  my_xp: number;
  board: ReturnType<typeof zones>;
  counts: Record<LeagueId, number>;
};

/** What the leagues screen shows for this person (staff: pass `league` to look at any league). */
export async function leagueView(email: string, staffLeague?: LeagueId): Promise<LeagueView> {
  await ensureSettled();
  const today = israelDay(new Date());
  const week = weekStart(today);
  const [membersRes, xp, calm, rosterRes] = await Promise.all([
    db().from("league_members").select("email, nickname, league, last_move, last_move_week").limit(10000),
    xpOfWeek(week),
    calmEmails(),
    db().from("roster").select("email, role").in("role", ["staff", "lecturer"]),
  ]);
  const staff = new Set((must(rosterRes) as { email: string; role: string }[]).filter((r) => isStaffRole(r.role)).map((r) => r.email));
  const members = (must(membersRes) as { email: string; nickname: string; league: LeagueId; last_move: number; last_move_week: string | null }[]).filter(
    (m) => !calm.has(m.email) && !staff.has(m.email),
  );
  const me = members.find((m) => m.email === email) ?? null;
  const league = (staffLeague ?? me?.league ?? 1) as LeagueId;
  const rows: BoardRow[] = members.filter((m) => m.league === league).map((m) => ({ nickname: m.nickname, xp: xp.get(m.email) ?? 0, me: m.email === email }));
  const counts = { 1: 0, 2: 0, 3: 0 } as Record<LeagueId, number>;
  for (const m of members) counts[m.league]++;
  return {
    member: me ? { nickname: me.nickname, league: me.league, last_move: me.last_move, moved_this_week: me.last_move_week === week && me.last_move !== 0 } : null,
    league,
    days_left: daysLeft(today),
    my_xp: xp.get(email) ?? 0,
    board: zones(rows, league),
    counts,
  };
}

/** Join or change nickname. Returns an error text, or null on success. */
export async function setNickname(email: string, nickname: string): Promise<string | null> {
  const key = nicknameKey(nickname);
  const { data: taken } = await db().from("league_members").select("email").eq("nickname_key", key).maybeSingle();
  if (taken && taken.email !== email) return "הכינוי הזה כבר תפוס. נסו אחר.";
  const { data: mine } = await db().from("league_members").select("email").eq("email", email).maybeSingle();
  const now = new Date().toISOString();
  const res = mine
    ? await db().from("league_members").update({ nickname, nickname_key: key, updated_at: now }).eq("email", email)
    : await db().from("league_members").insert({ email, nickname, nickname_key: key });
  if (res.error) return res.error.code === "23505" ? "הכינוי הזה כבר תפוס. נסו אחר." : "השמירה נכשלה. נסו שוב.";
  return null;
}

/** Staff: replace an unsuitable nickname with a neutral one (the student can choose a new one). */
export async function resetNickname(email: string): Promise<boolean> {
  const n = `שחקן ${Math.floor(1000 + Math.random() * 9000)}`;
  const rows = must(await db().from("league_members").update({ nickname: n, nickname_key: nicknameKey(n), updated_at: new Date().toISOString() }).eq("email", email).select("email")) as unknown[];
  return rows.length > 0;
}

export async function leagueMembers(): Promise<Map<string, { nickname: string; league: LeagueId }>> {
  const rows = must(await db().from("league_members").select("email, nickname, league").limit(10000)) as { email: string; nickname: string; league: LeagueId }[];
  return new Map(rows.map((r) => [r.email, { nickname: r.nickname, league: r.league }]));
}
