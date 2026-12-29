// Student app leagues on the server: weekly XP per device, members and nicknames, the board of a
// league, and settling a finished week: the ranking,
// and then who kept the streak (each once, guarded by study.league_settled).
import "server-only";
import { db, must } from "./db";
import { israelDay } from "../streakReminder";
import { addDays, daysLeft, dueSettles, LEAGUES_OPEN, leaguesOpen, moveNotice, nicknameKey, phase, placesUp, settleStreak, settleWeek, SPLIT_WEEKS, sumWeeks, weekStart, weekWinners, winnersText, zones, type BoardRow, type LeagueId, type Member, type WeekRow } from "../leagues";
import { sendMessage } from "./messages";
import { studentCourse } from "../mode";
import { cleanPurchases, streakDays } from "../shop";
import type { Progress } from "../localProgress";

export async function saveWeekXp(email: string, device: string, week: string, xp: number): Promise<void> {
  if (week < LEAGUES_OPEN) return; // locked: practice before the opening day does not count
  if (phase(israelDay(new Date())) !== "xp") return; // the ranking is closed until Sunday
  must(await db().from("week_xp").upsert({ email, device, week_start: week, xp, updated_at: new Date().toISOString() }, { onConflict: "email,device,week_start" }));
}

/** Total league XP up to `week`, and that week's own XP. Read page by page: the table grows every week,
 *  and Supabase cuts a single answer at 1,000 rows without saying so. */
async function leagueXp(week: string): Promise<ReturnType<typeof sumWeeks>> {
  const PAGE = 1000;
  const rows: WeekRow[] = [];
  for (let from = 0; ; from += PAGE) {
    const page = must(
      await db().from("week_xp").select("email, week_start, xp").gte("week_start", LEAGUES_OPEN).lte("week_start", week).order("week_start").order("email").order("device").range(from, from + PAGE - 1),
    ) as WeekRow[];
    rows.push(...page);
    if (page.length < PAGE) return sumWeeks(rows, week);
  }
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

type FullMember = Member & { nickname: string; last_move: number; last_move_week: string | null };

/** Practice days and revived days of these members, from the cloud record and every device's report. */
async function streakDaysOf(emails: string[]): Promise<Map<string, string[]>> {
  const out = new Map<string, string[]>();
  for (let i = 0; i < emails.length; i += 100) {
    const some = emails.slice(i, i + 100);
    const [cloud, reports] = await Promise.all([
      db().from("cloud_progress").select("email, days:data->days, purchases:data->purchases").eq("course", studentCourse() ?? "").in("email", some),
      db().from("student_progress").select("email, days").in("email", some),
    ]);
    const rows = [...(must(cloud) as unknown as { email: string; days: unknown; purchases?: unknown }[]), ...(must(reports) as { email: string; days: unknown; purchases?: unknown }[])];
    for (const r of rows) {
      const days = streakDays({ days: Array.isArray(r.days) ? r.days : [], purchases: cleanPurchases(r.purchases) } as unknown as Progress);
      out.set(r.email, [...(out.get(r.email) ?? []), ...days]);
    }
  }
  return out;
}

/** Settles whatever is due and not settled yet, the first time anyone looks after it fell due. */
export async function ensureSettled(today = israelDay(new Date())): Promise<void> {
  if (!leaguesOpen(today)) return;
  const due = dueSettles(today);
  if (!due.length) return;
  const rows = must(await db().from("league_settled").select("week_start").in("week_start", due.map((s) => s.key))) as { week_start: string }[];
  const done = new Set(rows.map((r) => r.week_start));
  for (const s of due) {
    if (done.has(s.key)) continue;
    // Read everything first, so a failed read leaves the week for the next request.
    const calm = await calmEmails();
    const all = must(await db().from("league_members").select("email, nickname, league, last_move, last_move_week").limit(10000)) as FullMember[];
    const members = all.filter((m) => !calm.has(m.email));
    const xp = s.kind === "xp" ? await leagueXp(s.week) : null;
    const days = s.kind === "streak" ? await streakDaysOf(members.filter((m) => m.league > 1).map((m) => m.email)) : null;
    // The lock: only the request whose insert lands settles it.
    const claimed = must(await db().from("league_settled").upsert({ week_start: s.key }, { onConflict: "week_start", ignoreDuplicates: true }).select("week_start")) as unknown[];
    if (!claimed.length) return;
    if (xp) await announceWinners(s.week, members, xp.week);
    await applyMoves(members, xp ? settleWeek(members, xp.total, s.week) : settleStreak(members, days!, s.week), s.key);
  }
}

/** Writes the new leagues, with the day of the move (moveNotice tells the member about it). */
async function applyMoves(members: Member[], moves: Map<string, LeagueId>, day: string): Promise<void> {
  const byLeague = new Map<number, string[]>();
  for (const [email, league] of moves) byLeague.set(league, [...(byLeague.get(league) ?? []), email]);
  const current = new Map(members.map((m) => [m.email, m.league]));
  for (const [league, emails] of byLeague) {
    for (const dir of [1, -1]) {
      const list = emails.filter((e) => Math.sign(league - (current.get(e) ?? league)) === dir);
      if (list.length) must(await db().from("league_members").update({ league, last_move: dir, last_move_week: day, updated_at: new Date().toISOString() }).in("email", list));
    }
  }
}

/** Saves first place of each league for the medals, and posts one announcement for everyone. */
async function announceWinners(week: string, members: (Member & { nickname: string })[], xp: Map<string, number>): Promise<void> {
  const nick = new Map(members.map((m) => [m.email, m.nickname]));
  const rows = [...weekWinners(members, xp)].map(([league, w]) => ({ week_start: week, league, email: w.email, nickname: nick.get(w.email) ?? "", xp: w.xp }));
  if (!rows.length) return;
  const next =
    week >= SPLIT_WEEKS
      ? "עכשיו שומרים על הליגה: מתרגלים בחמישי ובשישי. ביום ראשון ממשיכים לצבור 💪"
      : addDays(week, 7) >= SPLIT_WEEKS
        ? "מהיום כללים חדשים: ה-XP נספר מראשון עד רביעי, ובחמישי ובשישי מתרגלים כדי לא לרדת ליגה 💪"
        : "שבוע חדש התחיל, בהצלחה לכולם 💪";
  must(await db().from("league_wins").upsert(rows, { onConflict: "week_start,league", ignoreDuplicates: true }));
  await sendMessage(
    { to: null, title: "🏆 הזוכים של השבוע בליגות", body: `${winnersText(rows)}\nכל הכבוד! המדליה כבר מחכה ליד הכינוי שלכם. ${next}`, link: "leagues", push: false, url: "/leagues", kind: "winners" },
    { email: "system", name: process.env.NEXT_PUBLIC_APP_NAME || "FourierLingo" },
  );
}

/** Leagues of every week this person won, oldest first. */
async function winsByEmail(emails: string[]): Promise<Map<string, LeagueId[]>> {
  const out = new Map<string, LeagueId[]>();
  if (!emails.length) return out;
  const rows = must(await db().from("league_wins").select("email, league, week_start").in("email", emails).order("week_start").limit(10000)) as { email: string; league: LeagueId }[];
  for (const r of rows) out.set(r.email, [...(out.get(r.email) ?? []), r.league]);
  return out;
}

export type LockedLeagues = { locked: true; opens: string; days_to_open: number };

export type LeagueView = {
  locked?: false;
  member: { nickname: string; league: LeagueId; notice: ReturnType<typeof moveNotice> } | null;
  league: LeagueId;
  /** "streak": the ranking is closed (Thursday to Saturday). */
  phase: "xp" | "streak";
  days_left: number;
  /** Total league XP of all weeks, and this week's part of it. */
  my_xp: number;
  my_week: number;
  places_up: number;
  board: ReturnType<typeof zones>;
  counts: Record<LeagueId, number>;
};

/** What the leagues screen shows for this person (staff: pass `league` to look at any league). */
export async function leagueView(email: string, staffLeague?: LeagueId): Promise<LeagueView | LockedLeagues> {
  const today = israelDay(new Date());
  if (!leaguesOpen(today)) {
    const days = Math.round((Date.parse(`${LEAGUES_OPEN}T12:00:00Z`) - Date.parse(`${today}T12:00:00Z`)) / 864e5);
    return { locked: true, opens: LEAGUES_OPEN, days_to_open: days };
  }
  await ensureSettled(today);
  const week = weekStart(today);
  // Staff who chose to join play like everyone else.
  const [membersRes, xp, calm] = await Promise.all([
    db().from("league_members").select("email, nickname, league, last_move, last_move_week").limit(10000),
    leagueXp(week),
    calmEmails(),
  ]);
  const members = (must(membersRes) as { email: string; nickname: string; league: LeagueId; last_move: number; last_move_week: string | null }[]).filter((m) => !calm.has(m.email));
  const me = members.find((m) => m.email === email) ?? null;
  const league = (staffLeague ?? me?.league ?? 1) as LeagueId;
  const inLeague = members.filter((m) => m.league === league);
  const closed = phase(today) === "streak";
  const wins = await winsByEmail(inLeague.map((m) => m.email));
  const rows: BoardRow[] = inLeague.map((m) => ({ nickname: m.nickname, xp: xp.total.get(m.email) ?? 0, week: xp.week.get(m.email) ?? 0, me: m.email === email, wins: wins.get(m.email) ?? [] }));
  const counts = { 1: 0, 2: 0, 3: 0 } as Record<LeagueId, number>;
  for (const m of members) counts[m.league]++;
  return {
    member: me ? { nickname: me.nickname, league: me.league, notice: moveNotice(me.last_move, me.last_move_week, today) } : null,
    league,
    phase: phase(today),
    days_left: daysLeft(today),
    my_xp: xp.total.get(email) ?? 0,
    my_week: xp.week.get(email) ?? 0,
    places_up: placesUp(league, week),
    // Once the ranking is closed the moves are already made: nobody is marked up or down.
    board: zones(rows, league, week).map((r) => (closed ? { ...r, zone: "stay" as const } : r)),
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
