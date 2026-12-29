"use client";

// Student app, leagues tab: join with a nickname, then the board of your league (total XP of all weeks) with the
// move-up and move-down zones, days left, and the three medals. Staff can look at every league.
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { LeagueMedal } from "./LeagueMedal";
import { LeaguesInfo, NewRulesNote, WinMedals } from "./LeaguesInfo";
import { guardDays, guardWeek, keptStreak, SPLIT_WEEKS, weekStart } from "@/lib/leagues";
import { canRevive, streakDays } from "@/lib/shop";
import type { Progress } from "@/lib/localProgress";
import { btn, card, field } from "./ui";
import { useProgress } from "./StudentProgress";
import { useCalm } from "@/lib/useCalm";
import { reportProgress } from "@/lib/progressReport";
import { dayOf } from "@/lib/roadmap";
import { LEAGUES, MOVE, type LeagueId } from "@/lib/leagues";
import type { LeagueView, LockedLeagues } from "@/lib/server/leagues";

type View = (LeagueView | LockedLeagues) & { staff: boolean };

function useToday(): string | null {
  return useSyncExternalStore(
    () => () => {},
    () => dayOf(new Date()),
    () => null,
  );
}

/** Thursday to Sunday: did you practise on Thursday and Friday, and what to do if not. */
function StreakGuard({ slug, p, today, league, dropped, shop }: { slug: string; p: Progress; today: string; league: LeagueId; dropped: boolean; shop: boolean }) {
  const week = guardWeek(today);
  if (!week || dropped || league === 1) return null;
  const days = streakDays(p);
  const list = guardDays(week).map((d, i) => ({ d, name: ["חמישי", "שישי"][i], done: days.includes(d), missed: !days.includes(d) && d < today }));
  const kept = keptStreak(days, week);
  const missed = list.some((x) => x.missed);
  const canSave = missed && shop && canRevive(p, list.filter((x) => x.missed).map((x) => x.d), today);
  return (
    <section className={`${card} rise mt-3 p-4 text-center`}>
      <h3 className="text-[16.5px] font-bold text-accent">{kept ? "🔥 הליגה שלכם שמורה!" : missed ? "⚠️ הליגה שלכם בסכנה" : "🔥 שומרים על הליגה"}</h3>
      <div className="mt-2 flex justify-center gap-2">
        {list.map((x) => (
          <span key={x.d} className="rounded-full bg-accent-soft px-3 py-1 text-[14px] font-semibold">
            {x.done ? "✅" : x.missed ? "❌" : "⏳"} {x.name}
          </span>
        ))}
      </div>
      <p className="mt-2 text-[14px] leading-relaxed">
        {kept
          ? "תרגלתם בחמישי ובשישי, אז לא תרדו ליגה. שבת לא חובה."
          : missed
            ? canSave
              ? `פספסתם יום. אם תחיו את הסטריק עד סוף יום ראשון, תישארו ב${LEAGUES[league].name}.`
              : `פספסתם יום, ולכן ביום שני תרדו ל${LEAGUES[(league - 1) as LeagueId].name}. התחרות של השבוע הבא היא הזדמנות לחזור.`
            : `תרגול אחד בחמישי ואחד בשישי, ונשארים ב${LEAGUES[league].name}. שבת לא חובה.`}
      </p>
      {canSave && (
        <Link href={`/c/${slug}/shop`} className={`${btn.primary} mt-3 w-full`}>
          להחייאת הסטריק בחנות
        </Link>
      )}
      {!kept && !missed && list.some((x) => x.d === today && !x.done) && (
        <Link href={`/c/${slug}`} className={`${btn.primary} mt-3 w-full`}>
          לתרגול של היום
        </Link>
      )}
    </section>
  );
}

/** Before the opening day: a countdown and the explanation, no joining yet. */
function Locked({ view, shop, today }: { view: LockedLeagues; shop: boolean; today: string }) {
  const [, m, d] = view.opens.split("-");
  const n = view.days_to_open;
  return (
    <>
      <section className="league-hero league-3 rise mt-2 rounded-2xl p-5 text-center">
        <div className="text-4xl" aria-hidden>
          🔒
        </div>
        <h2 className="mt-1 text-2xl font-bold">הליגות נפתחות ביום ראשון</h2>
        <p className="mt-1 text-[15px] opacity-95">
          {Number(d)}.{Number(m)} · {n <= 1 ? "כבר מחר!" : `עוד ${n} ימים`}
        </p>
        <p className="mt-2 text-[14px] leading-relaxed opacity-90">כולם מתחילים יחד באותו יום, כדי שלאף אחד לא יהיה פחות זמן. עד אז, הנה איך זה עובד:</p>
      </section>
      <section className={`${card} rise mt-3 p-5`}>
        <LeaguesInfo shop={shop} today={today} />
      </section>
    </>
  );
}

function Join({ onDone, staff, onPeek }: { onDone: () => void; staff: boolean; onPeek: () => void }) {
  const [nick, setNick] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  async function submit() {
    setBusy(true);
    setErr(null);
    try {
      const res = await fetch("/api/leagues", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ nickname: nick }) });
      const a = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(a.error ?? "השמירה נכשלה");
      onDone();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className={`${card} rise mt-4 p-5 text-center`}>
      <div className="flex items-end justify-center gap-2">
        <LeagueMedal league={1} size={62} />
        <LeagueMedal league={2} size={74} />
        <LeagueMedal league={3} size={88} />
      </div>
      <h2 className="mt-3 text-xl font-bold text-accent">מצטרפים לליגות?</h2>
      <p className="mt-1 text-[15px] leading-relaxed">
        ה-XP שלכם בליגה מצטבר משבוע לשבוע. בסוף כל שבוע {MOVE} הראשונים עולים ליגה ו-{MOVE} האחרונים יורדים. מתחילים ב<b>ליגת רימן</b>, ממשיכים ל<b>לבג</b>, ומי שמגיע הכי רחוק מגיע ל<b>ליגת פורייה</b>. מי שצבר הכי הרבה XP באותו שבוע בכל ליגה מקבל מדליה ליד הכינוי.
      </p>
      <p className="mt-2 text-[13.5px] text-muted">בטבלה יופיע רק הכינוי שתבחרו, לא השם שלכם.</p>
      <input
        className={`${field} mt-4 text-center text-[17px]`}
        placeholder="הכינוי שלכם"
        maxLength={16}
        value={nick}
        onChange={(e) => setNick(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && nick.trim() && void submit()}
      />
      {err && (
        <p className="mt-2 text-[14px]" style={{ color: "var(--c-important)" }}>
          {err}
        </p>
      )}
      <button type="button" className={`${btn.primary} mt-3 w-full`} disabled={busy || nick.trim().length < 2} onClick={() => void submit()}>
        {busy ? "שומר..." : "הצטרפות"}
      </button>
      {staff && (
        <button type="button" className={`${btn.ghost} mt-2 w-full`} onClick={onPeek}>
          לצפות בליגות בלי להצטרף
        </button>
      )}
    </section>
  );
}

export function LeaguesScreen({ slug, shop }: { slug: string; shop: boolean }) {
  const calm = useCalm();
  const p = useProgress(slug);
  const today = useToday();
  const [view, setView] = useState<View | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [peek, setPeek] = useState<LeagueId | null>(null);

  const load = useCallback(
    async (league?: LeagueId | null) => {
      try {
        const res = await fetch(`/api/leagues${league ? `?league=${league}` : ""}`, { cache: "no-store" });
        const a = await res.json();
        if (!res.ok) throw new Error(a.error ?? "שגיאה");
        setView(a);
        setErr(null);
      } catch (e) {
        setErr((e as Error).message);
      }
    },
    [],
  );

  // Send this phone's weekly XP first, so the board includes the latest practice.
  useEffect(() => {
    if (!today || calm) return;
    void reportProgress(slug, p, today).finally(() => void load(peek));
  }, [slug, p, today, calm, load, peek]);

  if (calm)
    return (
      <section className={`${card} rise mt-4 p-6 text-center`}>
        <div className="text-4xl">🌿</div>
        <h2 className="mt-2 text-lg font-bold text-accent">אתם במצב למידה רגועה</h2>
        <p className="mt-1 text-[15px]">במצב הזה אתם מחוץ לתחרות, והליגות מוסתרות. רוצים להצטרף? מכבים את הלמידה הרגועה בהגדרות.</p>
        <Link href="/settings" className={`${btn.soft} mt-4 w-full`}>
          להגדרות
        </Link>
      </section>
    );
  if (err) return <p className="mt-8 text-center text-muted">{err}</p>;
  if (!view || !today) return <div className="mt-10 text-center text-muted">טוען את הליגה...</div>;
  if (view.locked) return <Locked view={view} shop={shop} today={today} />;
  if (!view.member && !(view.staff && peek)) return <Join onDone={() => void load()} staff={view.staff} onPeek={() => setPeek(1)} />;

  const league = view.league;
  const info = LEAGUES[league];
  const guarding = view.phase === "streak";
  const split = weekStart(today) >= SPLIT_WEEKS;
  const notice = view.member?.notice;
  return (
    <>
      <section className={`league-hero league-${league} rise mt-2 rounded-2xl p-5 text-center`}>
        <LeagueMedal league={league} size={110} className="league-medal mx-auto" />
        <h2 className="mt-1 text-2xl font-bold">{info.name}</h2>
        <p className="text-[14px] opacity-90">
          {info.metal} · {view.counts[league]} משתתפים · {guarding ? "ממשיכים לצבור בראשון" : `${view.days_left === 1 ? "היום האחרון" : `עוד ${view.days_left} ימים`} ${view.days_left === 1 ? "של" : "לסוף"} התחרות`}
        </p>
        {view.member && (
          <div className="mt-3 inline-flex items-center gap-2 rounded-full bg-white/25 px-4 py-1.5 text-[15px] font-semibold">
            ⚡ <span dir="ltr">{view.my_xp} XP</span>
            {view.my_week > 0 && <span className="font-normal opacity-90">· {view.my_week} השבוע</span>}
          </div>
        )}
      </section>

      {notice && view.member && (
        <div className={`${card} rise mt-3 p-3 text-center text-[15px] font-semibold`}>
          {notice === "up"
            ? `🎉 עליתם ל${LEAGUES[view.member.league].name}!`
            : `${notice === "streak" ? "הסטריק נשבר בסוף השבוע, ולכן ירדתם" : "ירדתם"} ל${LEAGUES[view.member.league].name}. ${guarding ? "ביום ראשון ממשיכים לצבור XP, הזדמנות" : "השבוע הזה הוא הזדמנות"} לחזור למעלה 💪`}
        </div>
      )}
      {view.member && <StreakGuard slug={slug} p={p} today={today} league={view.member.league} dropped={notice === "down"} shop={shop} />}
      {!split && (
        <div className="mt-3">
          <NewRulesNote today={today} />
        </div>
      )}

      <div className="mt-3 flex items-end justify-center gap-4">
        {([1, 2, 3] as LeagueId[]).map((l) =>
          view.staff ? (
            <button key={l} type="button" onClick={() => setPeek(l)} aria-label={LEAGUES[l].name}>
              <LeagueMedal league={l} size={l === league ? 58 : 44} dim={l !== league} />
            </button>
          ) : (
            <LeagueMedal key={l} league={l} size={l === league ? 58 : 44} dim={l !== league} />
          ),
        )}
      </div>

      <section className="mt-3 space-y-1.5">
        {view.board.length === 0 && <p className="py-6 text-center text-muted">עוד אין משתתפים בליגה הזאת</p>}
        {view.board.map((r, i) => (
          <div key={r.nickname}>
            {guarding && i === 0 && <div className="league-line">הטבלה נסגרה לשבוע הזה</div>}
            {r.zone === "up" && i === 0 && <div className="league-line up">⬆ עולים ליגה</div>}
            {r.zone === "stay" && view.board[i - 1]?.zone === "up" && <div className="league-line">ממשיכים באותה ליגה</div>}
            {r.zone === "down" && view.board[i - 1]?.zone !== "down" && <div className="league-line down">⬇ יורדים ליגה</div>}
            <div className={`league-row ${r.zone} ${r.me ? "me" : ""} flex items-center gap-3 rounded-xl px-3 py-2.5`}>
              <span className="w-7 text-center text-[15px] font-bold tabular-nums">{guarding ? "•" : r.rank <= 3 && r.xp > 0 ? ["🥇", "🥈", "🥉"][r.rank - 1] : r.rank}</span>
              <span className="min-w-0 flex-1 truncate text-[15.5px] font-semibold">
                {r.nickname}
                <WinMedals wins={r.wins ?? []} />
                {r.me && <span className="ms-1.5 text-[12.5px] font-normal text-muted">(אתם)</span>}
              </span>
              <span className="text-end leading-tight">
                <span dir="ltr" className="block text-[14.5px] font-semibold tabular-nums">
                  {r.xp} XP
                </span>
                {r.week > 0 && <span className="block text-[12px] text-muted">{r.week} השבוע</span>}
              </span>
            </div>
          </div>
        ))}
      </section>

      <p className="mt-4 text-center text-[13px] leading-relaxed text-muted">
        {split ? "ברביעי בחצות" : "במוצאי שבת בחצות"} {MOVE} הראשונים עולים ליגה ו-{MOVE} האחרונים יורדים, לפי הניקוד המצטבר. מי שצבר הכי הרבה XP השבוע בכל ליגה מקבל מדליה ליד הכינוי.{split && " בחמישי ובשישי מתרגלים כדי לא לרדת ליגה."}
        {view.places_up > MOVE && <b className="block">השבוע, באופן חד פעמי, {view.places_up} הראשונים עולים ליגה.</b>}
      </p>
      <details className={`${card} mt-3 p-4`}>
        <summary className="cursor-pointer text-[15px] font-semibold text-accent">איך עובדות הליגות?</summary>
        <div className="mt-3">
          <LeaguesInfo shop={shop} today={today} />
        </div>
      </details>
    </>
  );
}
