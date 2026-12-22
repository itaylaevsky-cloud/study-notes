// Student app staff tools, the pure parts: checking a phone's progress report, reading emails typed
// into the course list, and the numbers on the staff screen. No Next or database imports (tests use it).
import type { Progress } from "./localProgress";
import { currentStage, streak as streakOf, type Roadmap } from "./roadmap";
import { streakDays } from "./shop";

export type ProgressReport = {
  stages: Record<string, number>;
  xp: number;
  streak: number;
  last_day: string | null;
  practice_days: number;
  lessons: number;
  /** The practice days themselves (so several devices give one streak). Empty in old reports. */
  days: string[];
  /** Calm learning mode is on (no streak pressure, out of the competition). */
  calm: boolean;
};

const MAX_DAYS = 400;

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const KEY = /^[a-z0-9][a-z0-9-]{0,40}$/;

function int(v: unknown, max: number): number {
  return typeof v === "number" && Number.isFinite(v) ? Math.max(0, Math.min(max, Math.round(v))) : 0;
}

/** A phone's summary from its local progress: stars per passed stage, XP, streak, practice days. */
export function progressReport(p: Progress, today: string, calm = false): ProgressReport {
  const days = [...new Set(p.days ?? [])].sort().slice(-MAX_DAYS);
  return {
    stages: Object.fromEntries(Object.entries(p.stages ?? {}).map(([k, r]) => [k, r.stars])),
    xp: p.xp ?? 0,
    streak: streakOf(streakDays(p), today),
    last_day: [...days].sort().pop() ?? null,
    practice_days: days.length,
    lessons: p.attempts.length,
    days,
    calm,
  };
}

/** Checks a report sent by a phone; anything odd is dropped or clamped. Null if it is not a report. */
export function cleanProgressReport(v: unknown): ProgressReport | null {
  if (!v || typeof v !== "object") return null;
  const r = v as Record<string, unknown>;
  const stages: Record<string, number> = {};
  if (r.stages && typeof r.stages === "object") {
    for (const [k, s] of Object.entries(r.stages as Record<string, unknown>).slice(0, 200)) if (KEY.test(k)) stages[k] = int(s, 3);
  }
  const last = typeof r.last_day === "string" && DAY.test(r.last_day) ? r.last_day : null;
  const days = Array.isArray(r.days) ? [...new Set(r.days.filter((d): d is string => typeof d === "string" && DAY.test(d)))].sort().slice(-MAX_DAYS) : [];
  return {
    stages,
    xp: int(r.xp, 10_000_000),
    streak: int(r.streak, 10_000),
    last_day: last,
    practice_days: int(r.practice_days, 10_000),
    lessons: int(r.lessons, 100_000),
    days,
    calm: r.calm === true,
  };
}

/** A device id sent by a phone; anything else counts as the old single-report row. */
export function cleanDevice(v: unknown): string {
  return typeof v === "string" && /^[A-Za-z0-9_-]{8,40}$/.test(v) ? v : "legacy";
}

export type DeviceReport = ProgressReport & { email: string; device: string; updated_at: string };

/** One summary per student from the reports of all their devices: every stage with its best stars,
 *  XP and lessons added up, practice days joined into one streak. The old single-report row
 *  ("legacy") counts only while the student has no per-device report yet (it is the same phone). */
export function mergeProgress(rows: DeviceReport[], today: string): (ProgressReport & { email: string })[] {
  const by = new Map<string, DeviceReport[]>();
  for (const r of rows) by.set(r.email, [...(by.get(r.email) ?? []), r]);
  const out: (ProgressReport & { email: string })[] = [];
  for (const [email, all] of by) {
    const fresh = all.filter((r) => r.device !== "legacy");
    const use = fresh.length ? fresh : all;
    const stages: Record<string, number> = {};
    for (const r of use) for (const [k, v] of Object.entries(r.stages ?? {})) stages[k] = Math.max(stages[k] ?? 0, v);
    const days = [...new Set(use.flatMap((r) => r.days ?? []))].sort();
    const latest = [...use].sort((a, b) => b.updated_at.localeCompare(a.updated_at))[0];
    out.push({
      email,
      stages,
      xp: use.reduce((a, r) => a + (r.xp ?? 0), 0),
      lessons: use.reduce((a, r) => a + (r.lessons ?? 0), 0),
      days,
      streak: days.length ? streakOf(days, today) : Math.max(...use.map((r) => r.streak ?? 0)),
      practice_days: days.length ? days.length : Math.max(...use.map((r) => r.practice_days ?? 0)),
      last_day: days.length ? days[days.length - 1] : use.map((r) => r.last_day).filter((d): d is string => !!d).sort().pop() ?? null,
      calm: !!latest?.calm,
    });
  }
  return out;
}

export type RosterEntry = { email: string; first_name: string; last_name: string };

/** Emails typed into the staff screen, one per line: "email" or "email, first name, last name"
 *  (also tab separated, as pasted from a spreadsheet). Returns the good lines and the bad ones. */
export function parseRosterInput(text: string): { ok: RosterEntry[]; bad: string[] } {
  const ok: RosterEntry[] = [];
  const bad: string[] = [];
  const seen = new Set<string>();
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const parts = line.split(/[,\t;]/).map((s) => s.trim());
    const i = parts.findIndex((s) => s.includes("@"));
    const email = (i >= 0 ? parts[i] : "").toLowerCase();
    if (!/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(email)) {
      bad.push(line);
      continue;
    }
    if (seen.has(email)) continue;
    seen.add(email);
    const names = parts.filter((_, j) => j !== i);
    ok.push({ email, first_name: (names[0] ?? "").slice(0, 80), last_name: (names[1] ?? "").slice(0, 80) });
  }
  return { ok, bad };
}

export type Role = "student" | "staff" | "lecturer";
export const isStaffRole = (r: string | null | undefined) => r === "staff" || r === "lecturer";
export const roleLabel = (r: string | null | undefined) => (r === "lecturer" ? "מרצה" : r === "staff" ? "מתרגל" : "");

export type StudentRow = {
  email: string;
  name: string;
  role: Role;
  on_roster: boolean;
  last_login: string | null;
  logins: number;
  progress: ProgressReport | null;
  /** Title of the stage the map points at (currentStage), "סיימו הכל", or null without progress. */
  at_stage: string | null;
  /** League nickname and league, when the student joined the leagues. */
  nickname?: string;
  league?: 1 | 2 | 3;
};

export type Stats = {
  roster: number;
  /** Students with the app open in the last 5 minutes. */
  online: number;
  signed_in: number;
  practiced: number;
  active_week: number;
  today: number;
  stages: { key: string; title: string; unit: string; passed: number; avg_stars: number }[];
  rows: StudentRow[];
};

/** Numbers for the staff screen. `today` is Israel time "YYYY-MM-DD". Staff are left out of the counts. */
export function buildStats(
  roadmap: Roadmap | null,
  roster: { email: string; first_name: string; last_name: string; role: string }[],
  logins: { email: string; name: string; last_login: string; logins: number; last_seen?: string | null }[],
  progress: (ProgressReport & { email: string })[],
  today: string,
  now: Date = new Date(),
): Stats {
  const order = (roadmap?.units ?? []).flatMap((u) => u.stages.map((s) => ({ key: s.key, title: s.title, unit: u.title })));
  const byEmail = new Map<string, StudentRow>();
  const staff = new Set(roster.filter((r) => isStaffRole(r.role)).map((r) => r.email));
  for (const r of roster) {
    byEmail.set(r.email, {
      email: r.email,
      name: `${r.first_name} ${r.last_name}`.trim(),
      role: r.role === "lecturer" ? "lecturer" : r.role === "staff" ? "staff" : "student",
      on_roster: true,
      last_login: null,
      logins: 0,
      progress: null,
      at_stage: null,
    });
  }
  for (const l of logins) {
    const row = byEmail.get(l.email) ?? { email: l.email, name: l.name, role: "student" as const, on_roster: false, last_login: null, logins: 0, progress: null, at_stage: null };
    row.last_login = l.last_login;
    row.logins = l.logins;
    if (!row.name) row.name = l.name;
    byEmail.set(l.email, row);
  }
  for (const p of progress) {
    const row = byEmail.get(p.email);
    if (!row) continue;
    const { email: _email, ...rest } = p;
    void _email;
    row.progress = rest;
    const at = roadmap ? currentStage(roadmap, new Set(Object.keys(rest.stages))) : undefined;
    const next = order.find((s) => s.key === at);
    row.at_stage = order.length ? (next ? next.title : "סיימו הכל") : null;
  }
  const rows = [...byEmail.values()];
  const students = rows.filter((r) => !staff.has(r.email));
  const weekAgo = new Date(`${today}T12:00:00Z`);
  weekAgo.setUTCDate(weekAgo.getUTCDate() - 6);
  const weekStart = weekAgo.toISOString().slice(0, 10);
  const practiced = students.filter((r) => (r.progress?.practice_days ?? 0) > 0);
  const fiveMin = now.getTime() - 5 * 60 * 1000;
  return {
    roster: roster.filter((r) => !isStaffRole(r.role)).length,
    online: logins.filter((l) => !staff.has(l.email) && l.last_seen && new Date(l.last_seen).getTime() >= fiveMin).length,
    signed_in: students.filter((r) => r.logins > 0).length,
    practiced: practiced.length,
    active_week: practiced.filter((r) => (r.progress?.last_day ?? "") >= weekStart).length,
    today: practiced.filter((r) => r.progress?.last_day === today).length,
    stages: order.map((s) => {
      const stars = practiced.map((r) => r.progress!.stages[s.key]).filter((v) => v !== undefined);
      return { ...s, passed: stars.length, avg_stars: stars.length ? Math.round((10 * stars.reduce((a, b) => a + b, 0)) / stars.length) / 10 : 0 };
    }),
    rows: rows.sort((a, b) => (b.progress?.last_day ?? "").localeCompare(a.progress?.last_day ?? "") || (b.last_login ?? "").localeCompare(a.last_login ?? "") || a.name.localeCompare(b.name, "he")),
  };
}
