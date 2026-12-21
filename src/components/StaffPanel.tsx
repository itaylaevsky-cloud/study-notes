"use client";

// Student app, staff screen: statistics (who signed in, who practises, where each student is on the
// map), the feedback inbox, and the course list (add or remove emails).
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { btn, card, field } from "./ui";
import { roleLabel, type Stats, type StudentRow } from "@/lib/staff";
import type { FeedbackRow } from "@/lib/server/staff";
import type { SentMessage } from "@/lib/server/messages";
import { StaffMessages } from "./StaffMessages";
import { StaffOpenQuestions, type OpenCourseData } from "./StaffOpenQuestions";

type Tab = "stats" | "messages" | "open" | "feedback" | "roster";

function when(iso: string | null): string {
  if (!iso) return "-";
  const d = new Date(iso.length === 10 ? `${iso}T12:00:00` : iso);
  return d.toLocaleDateString("he-IL", { day: "numeric", month: "numeric" }) + (iso.length > 10 ? ` ${d.toLocaleTimeString("he-IL", { hour: "2-digit", minute: "2-digit" })}` : "");
}

function Tile({ n, label, of }: { n: number; label: string; of?: number }) {
  return (
    <div className={`${card} p-3 text-center`}>
      <div className="text-2xl font-bold text-accent tabular-nums">{n}</div>
      <div className="text-[12.5px] text-muted">
        {label}
        {of !== undefined && of > 0 && ` (${Math.round((100 * n) / of)}%)`}
      </div>
    </div>
  );
}

async function send(url: string, method: string, body: unknown) {
  const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const a = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(a.error ?? "הפעולה נכשלה");
  return a;
}

function StudentLine({ r, onRemove, onResetNick }: { r: StudentRow; onRemove: (email: string) => void; onResetNick: (email: string, nick: string) => void }) {
  const p = r.progress;
  return (
    <details className="rounded-xl bg-card px-3 py-2 ring-1 ring-line">
      <summary className="flex cursor-pointer items-center gap-2 text-[14.5px]">
        <span className="min-w-0 flex-1 truncate font-semibold">
          {r.name || r.email}
          {r.role !== "student" && <span className="ms-1.5 rounded-full bg-accent-soft px-2 text-[11.5px] font-semibold text-accent">{roleLabel(r.role)}</span>}
          {p?.calm && <span className="ms-1.5 rounded-full px-2 text-[11.5px]" style={{ background: "color-mix(in srgb, var(--good) 18%, transparent)" }}>🌿 למידה רגועה</span>}
          {!r.on_roster && <span className="ms-1.5 rounded-full px-2 text-[11.5px]" style={{ background: "color-mix(in srgb, var(--c-important) 15%, transparent)" }}>לא ברשימה</span>}
        </span>
        {p ? (
          <span className="shrink-0 text-[12.5px] text-muted tabular-nums">
            🔥{p.streak} · ⚡{p.xp}
          </span>
        ) : (
          <span className="shrink-0 text-[12.5px] text-muted">{r.logins ? "נכנס, עוד לא תרגל" : "לא נכנס"}</span>
        )}
      </summary>
      <div className="mt-2 space-y-1 text-[13.5px]">
        <div dir="ltr" className="text-end text-muted">{r.email}</div>
        <div>שלב נוכחי: <b>{r.at_stage ?? "-"}</b></div>
        {r.nickname && (
          <div>
            ליגות: <b>{r.nickname}</b> · {r.league === 3 ? "ליגת פורייה" : r.league === 2 ? "ליגת לבג" : "ליגת רימן"}{" "}
            <button type="button" className="ms-1 text-[12.5px] underline" onClick={() => onResetNick(r.email, r.nickname!)}>
              איפוס כינוי
            </button>
          </div>
        )}
        <div>שלבים שעברו: {p ? Object.keys(p.stages).length : 0} · ימי תרגול: {p?.practice_days ?? 0} · תרגולים: {p?.lessons ?? 0}</div>
        <div>תרגול אחרון: {when(p?.last_day ?? null)} · כניסה אחרונה: {when(r.last_login)} ({r.logins} כניסות)</div>
        {r.on_roster && r.role === "student" && (
          <button type="button" className="mt-1 text-[13px] underline" style={{ color: "var(--c-important)" }} onClick={() => onRemove(r.email)}>
            הסרה מרשימת הקורס
          </button>
        )}
      </div>
    </details>
  );
}

export function StaffPanel({
  stats,
  feedback,
  sent = [],
  reach = 0,
  me = null,
  open = [],
  initialTab = "stats",
}: {
  stats: Stats;
  feedback: FeedbackRow[];
  sent?: SentMessage[];
  reach?: number;
  me?: string | null;
  /** The weekly open question, per course where the shop is on (empty: no tab). */
  open?: OpenCourseData[];
  initialTab?: string;
}) {
  const router = useRouter();
  const unread = feedback.filter((f) => !f.read).length;
  const pendingOpen = open.reduce((n, c) => n + c.answers.filter((a) => a.status === "pending").length, 0);
  const [tab, setTab] = useState<Tab>(initialTab === "open" && open.length ? "open" : "stats");
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<"all" | "practiced" | "in" | "out">("all");
  const [msg, setMsg] = useState<string | null>(null);
  const [addText, setAddText] = useState("");
  const [busy, setBusy] = useState(false);

  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    return stats.rows.filter((r) => {
      if (s && !`${r.name} ${r.email} ${r.nickname ?? ""}`.toLowerCase().includes(s)) return false;
      if (filter === "practiced") return (r.progress?.practice_days ?? 0) > 0;
      if (filter === "in") return r.logins > 0;
      if (filter === "out") return r.logins === 0;
      return true;
    });
  }, [stats.rows, q, filter]);

  async function act(f: () => Promise<string | void>) {
    setBusy(true);
    setMsg(null);
    try {
      const m = await f();
      // Only text is shown; a route's JSON answer (e.g. {ok: true}) must never reach the page.
      if (typeof m === "string" && m) setMsg(m);
      router.refresh();
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const remove = (email: string) => {
    if (!confirm(`להסיר את ${email} מרשימת הקורס? הוא לא יוכל להתחבר שוב.`)) return;
    void act(async () => {
      const a = await send("/api/staff/roster", "DELETE", { email });
      return a.removed ? "הוסר מהרשימה" : "לא נמצא ברשימה";
    });
  };

  const resetNick = (email: string, nick: string) => {
    if (!confirm(`להחליף את הכינוי "${nick}" בכינוי ניטרלי? הסטודנט יוכל לבחור כינוי חדש.`)) return;
    void act(async () => {
      const a = await send("/api/staff/nickname", "DELETE", { email });
      return a.reset ? "הכינוי הוחלף" : "לא נמצא";
    });
  };

  const maxPassed = Math.max(1, stats.practiced);

  return (
    <div className="space-y-4">
      <div className="flex rounded-2xl bg-accent-soft p-1 text-[15px]">
        {(
          [
            ["stats", "סטטיסטיקה"],
            ["messages", "הודעות"],
            ...(open.length ? ([["open", `שאלה פתוחה${pendingOpen ? ` (${pendingOpen})` : ""}`]] as [Tab, string][]) : []),
            ["feedback", `ביקורות${unread ? ` (${unread})` : ""}`],
            ["roster", "רשימה"],
          ] as [Tab, string][]
        ).map(([v, label]) => (
          <button key={v} type="button" onClick={() => setTab(v)} className={`flex-1 rounded-xl py-2.5 font-medium transition ${tab === v ? "bg-card shadow-sm" : "text-muted"}`}>
            {label}
          </button>
        ))}
      </div>
      {msg && <p className="rounded-xl bg-accent-soft px-3 py-2 text-[14px]">{msg}</p>}

      {tab === "stats" && (
        <>
          <div className={`${card} flex items-center gap-2 px-4 py-3`}>
            <span className="relative flex h-3 w-3">
              {stats.online > 0 && <span className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-60" style={{ background: "var(--good)" }} />}
              <span className="relative inline-flex h-3 w-3 rounded-full" style={{ background: stats.online > 0 ? "var(--good)" : "var(--line)" }} />
            </span>
            <span className="text-[15px]">
              <b className="tabular-nums">{stats.online}</b> פעילים עכשיו
            </span>
            <span className="ms-auto text-[12px] text-muted">האפליקציה פתוחה ב-5 הדקות האחרונות</span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <Tile n={stats.roster} label="ברשימה" />
            <Tile n={stats.signed_in} label="נכנסו" of={stats.roster} />
            <Tile n={stats.practiced} label="תרגלו" of={stats.roster} />
            <Tile n={stats.active_week} label="תרגלו השבוע" of={stats.roster} />
            <Tile n={stats.today} label="תרגלו היום" of={stats.roster} />
            <Tile n={stats.signed_in - stats.practiced} label="נכנסו, לא תרגלו" />
          </div>

          {stats.stages.length > 0 && (
            <section className={`${card} p-4`}>
              <div className="mb-2 font-bold text-accent">כמה עברו כל שלב</div>
              <div className="space-y-2.5">
                {stats.stages.map((s) => (
                  <div key={s.key}>
                    <div className="flex items-center gap-2 text-[13.5px]">
                      <span className="min-w-0 flex-1 truncate">
                        <span className="text-muted">{s.unit} · </span>
                        {s.title}
                      </span>
                      <span className="shrink-0 tabular-nums">
                        {s.passed} {s.passed > 0 && <span className="text-muted">· ⭐{s.avg_stars}</span>}
                      </span>
                    </div>
                    <div className="mt-1 h-2 overflow-hidden rounded-full bg-accent-soft">
                      <div className="h-full rounded-full bg-accent" style={{ width: `${(100 * s.passed) / maxPassed}%` }} />
                    </div>
                  </div>
                ))}
              </div>
              <p className="mt-2 text-[12.5px] text-muted">האורך יחסי למספר הסטודנטים שתרגלו. ⭐ = ממוצע הכוכבים של מי שעבר.</p>
            </section>
          )}

          <section className="space-y-2">
            <div className="font-bold text-accent">סטודנטים</div>
            <input className={field} type="search" placeholder="חיפוש לפי שם או מייל" value={q} onChange={(e) => setQ(e.target.value)} />
            <div className="flex flex-wrap gap-1.5 text-[13px]">
              {(
                [
                  ["all", "כולם"],
                  ["practiced", "תרגלו"],
                  ["in", "נכנסו"],
                  ["out", "לא נכנסו"],
                ] as const
              ).map(([v, label]) => (
                <button key={v} type="button" onClick={() => setFilter(v)} className={`rounded-full px-3 py-1 ${filter === v ? "bg-accent text-[var(--on-accent)]" : "bg-accent-soft"}`}>
                  {label}
                </button>
              ))}
              <span className="ms-auto self-center text-muted">{rows.length}</span>
            </div>
            <div className="space-y-1.5">
              {rows.slice(0, 300).map((r) => (
                <StudentLine key={r.email} r={r} onRemove={remove} onResetNick={resetNick} />
              ))}
              {rows.length > 300 && <p className="text-center text-[13px] text-muted">מוצגים 300 הראשונים. אפשר לחפש.</p>}
            </div>
            <p className="text-[12.5px] text-muted">
              ההתקדמות מגיעה מכל מכשיר של הסטודנט כשהוא פותח את המפה, ומאוחדת לשורה אחת: כל שלב עם הכוכבים הכי טובים, XP מכל המכשירים יחד, וסטריק מכל ימי התרגול. תשובות לשאלות לא נשלחות.
            </p>
          </section>
        </>
      )}

      {tab === "messages" && <StaffMessages sent={sent} reach={reach} students={stats.rows} rosterSize={stats.roster} me={me} />}

      {tab === "open" && <StaffOpenQuestions courses={open} />}

      {tab === "feedback" && (
        <section className="space-y-2">
          {feedback.length === 0 && <p className="py-8 text-center text-muted">עוד אין ביקורות</p>}
          {feedback.map((f) => (
            <div key={f.id} className={`${card} p-3 ${f.read ? "opacity-70" : ""}`}>
              <div className="flex items-center gap-2 text-[12.5px] text-muted">
                {!f.read && <span className="h-2 w-2 rounded-full bg-accent" aria-label="לא נקרא" />}
                <span className="font-semibold">{f.name || f.email}</span>
                <span className="ms-auto">{when(f.created_at)}</span>
              </div>
              <p className="mt-1.5 text-[15px] whitespace-pre-wrap">{f.body}</p>
              <div className="mt-2 flex gap-3 text-[13px]">
                <button type="button" className="underline" disabled={busy} onClick={() => act(async () => void (await send("/api/staff/feedback", "PATCH", { id: f.id, read: !f.read })))}>
                  {f.read ? "סימון כלא נקרא" : "סימון כנקרא"}
                </button>
                <button
                  type="button"
                  className="underline"
                  style={{ color: "var(--c-important)" }}
                  disabled={busy}
                  onClick={() => confirm("למחוק את הביקורת?") && act(async () => void (await send("/api/staff/feedback", "DELETE", { id: f.id })))}
                >
                  מחיקה
                </button>
              </div>
            </div>
          ))}
        </section>
      )}

      {tab === "roster" && (
        <section className={`${card} space-y-3 p-4`}>
          <div className="font-bold text-accent">הוספה לרשימת הקורס</div>
          <p className="text-[14px] text-muted">
            מייל בכל שורה. אפשר להוסיף שם אחרי פסיק: <span dir="ltr" className="font-mono">name@mail.tau.ac.il, דנה, כהן</span>. אפשר גם להדביק עמודות מאקסל.
          </p>
          <textarea className={`${field} min-h-32 text-[14px]`} dir="ltr" value={addText} onChange={(e) => setAddText(e.target.value)} placeholder="student@mail.tau.ac.il" />
          <button
            type="button"
            className={`${btn.primary} w-full`}
            disabled={busy || !addText.trim()}
            onClick={() =>
              act(async () => {
                const a = await send("/api/staff/roster", "POST", { text: addText });
                setAddText(a.bad?.length ? a.bad.join("\n") : "");
                return `נוספו ${a.added}${a.already ? `, ${a.already} כבר היו ברשימה` : ""}${a.bad?.length ? `. ${a.bad.length} שורות לא הובנו (נשארו בתיבה)` : ""}.`;
              })
            }
          >
            {busy ? "שומר..." : "הוספה"}
          </button>
          <p className="text-[13px] text-muted">
            ברשימה עכשיו {stats.roster} סטודנטים. הסרה: בלשונית סטטיסטיקה, פותחים סטודנט ולוחצים “הסרה מרשימת הקורס”. מי שהוסר לא יוכל להתחבר שוב, אבל אם הוא כבר מחובר הוא יישאר מחובר עד שהכניסה תפוג.
          </p>
        </section>
      )}
    </div>
  );
}
