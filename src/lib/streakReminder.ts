// Which evening reminder a student's phone gets (pure; tested in tests/roadmap.test.ts).
// The phone reports its last practice day and streak; the server never sees answers or scores.

export type StreakReport = { last_day: string | null; streak: number };

export type Reminder = { title: string; body: string };

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** Checks a report sent by a phone; null when it does not look right. */
export function cleanReport(r: unknown): StreakReport | null {
  const o = r as { last_day?: unknown; streak?: unknown };
  const last = o?.last_day ?? null;
  if (last !== null && (typeof last !== "string" || !DAY.test(last))) return null;
  const streak = Number(o?.streak ?? 0);
  if (!Number.isInteger(streak) || streak < 0 || streak > 5000) return null;
  return { last_day: last as string | null, streak };
}

function shift(day: string, by: number): string {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + by)).toISOString().slice(0, 10);
}

/**
 * The evening reminder for one phone, or null. Practised yesterday but not today: the streak breaks at
 * midnight. Last practice two days ago: the streak just broke (sent once). Anything else: leave them be.
 */
export function reminderFor(r: StreakReport & { reminded_day?: string | null }, today: string): Reminder | null {
  if (r.reminded_day === today || !r.last_day || r.last_day === today) return null;
  if (r.last_day === shift(today, -1) && r.streak > 0)
    return {
      title: "⏰ הסטריק בסכנה!",
      body: `עוד כמה שעות חצות, והסטריק של ${r.streak} ${r.streak === 1 ? "יום" : "ימים"} נשבר. 5 שאלות קצרות ופורייה נרגע.`,
    };
  if (r.last_day === shift(today, -2)) return { title: "😢 פורייה עצוב", body: "הסטריק נשבר אתמול. מתחילים רצף חדש היום? שלב אחד מספיק." };
  return null;
}

/** Today's date in Israel ("YYYY-MM-DD"), for the evening cron. */
export function israelDay(now: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jerusalem" }).format(now);
}
