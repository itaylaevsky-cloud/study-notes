"use client";

// Staff screen, messages tab: write a message to every student or to one, choose where it leads and
// whether it also goes out as a phone notification; see what was sent and how many read it.
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { btn, card, field } from "./ui";
import { MESSAGE_LINKS, STAFF_ALL, type MessageLink } from "@/lib/messages";
import type { SentMessage } from "@/lib/server/messages";
import type { StudentRow } from "@/lib/staff";

function when(iso: string) {
  const d = new Date(iso);
  return `${d.toLocaleDateString("he-IL", { day: "numeric", month: "numeric" })} ${d.toLocaleTimeString("he-IL", { hour: "2-digit", minute: "2-digit" })}`;
}

export function StaffMessages({ sent, reach, students, rosterSize, me }: { sent: SentMessage[]; reach: number; students: StudentRow[]; rosterSize: number; me: string | null }) {
  const router = useRouter();
  const [mode, setMode] = useState<"all" | "student" | "staff">("all");
  const toAll = mode === "all";
  const [who, setWho] = useState("");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [link, setLink] = useState<MessageLink>("map");
  const [push, setPush] = useState(true);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const options = useMemo(
    () => students.filter((s) => s.on_roster && (mode === "staff" ? s.role !== "student" && s.email !== me : s.role === "student")),
    [students, mode, me],
  );
  const allStaff = mode === "staff" && who === "כל הצוות";
  const picked = options.find((s) => who && (s.email === who.trim().toLowerCase() || `${s.name} · ${s.email}` === who));
  const nameOf = (email: string | null) => (email ? (students.find((s) => s.email === email)?.name || email) : "כל הסטודנטים");

  async function sendIt() {
    if (!toAll && !picked && !allStaff) return setMsg(mode === "staff" ? "בחרו איש צוות מהרשימה" : "בחרו סטודנט מהרשימה");
    if (toAll && !confirm(`לשלוח את ההודעה לכל ${rosterSize} הסטודנטים?`)) return;
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/staff/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ to: toAll ? null : allStaff ? STAFF_ALL : picked!.email, title, body, link, push }),
      });
      const a = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(a.error ?? "השליחה נכשלה");
      setMsg(`✓ נשלח${a.count ? ` ל-${a.count} אנשי צוות` : ""}. ${push ? `התראה הגיעה ל-${a.pushed} טלפונים. ` : ""}ההודעה תופיע במפה למי שייכנס.`);
      setTitle("");
      setBody("");
      router.refresh();
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: number) {
    if (!confirm("למחוק את ההודעה? מי שעוד לא קרא לא יראה אותה.")) return;
    await fetch("/api/staff/messages", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id }) });
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <section className={`${card} space-y-3 p-4`}>
        <div className="font-bold text-accent">הודעה חדשה</div>
        <div className="flex rounded-xl bg-accent-soft p-1 text-[14.5px]">
          {(
            [
              ["all", "כל הסטודנטים"],
              ["student", "סטודנט מסוים"],
              ["staff", "צוות"],
            ] as const
          ).map(([v, label]) => (
            <button
              key={v}
              type="button"
              onClick={() => {
                setMode(v);
                setWho("");
              }}
              className={`flex-1 rounded-lg py-2 font-semibold ${mode === v ? "bg-card text-accent shadow-sm" : "text-muted"}`}
            >
              {label}
            </button>
          ))}
        </div>
        {!toAll && (
          <>
            <input
              className={field}
              list="staff-students"
              placeholder={mode === "staff" ? "איש צוות, או “כל הצוות”" : "שם או מייל של הסטודנט"}
              value={who}
              onChange={(e) => setWho(e.target.value)}
            />
            <datalist id="staff-students">
              {mode === "staff" && <option value="כל הצוות" />}
              {options.map((s) => (
                <option key={s.email} value={`${s.name} · ${s.email}`} />
              ))}
            </datalist>
            {who && !picked && !allStaff && <p className="text-[13px] text-muted">בחרו מהרשימה שנפתחת</p>}
            {(picked || allStaff) && (
              <p className="text-[13.5px]">
                ל: <b>{allStaff ? `כל הצוות (${options.length})` : picked!.name || picked!.email}</b>
              </p>
            )}
          </>
        )}
        <input className={field} maxLength={60} placeholder="כותרת (למשל: יצא עדכון לאפליקציה 🎉)" value={title} onChange={(e) => setTitle(e.target.value)} />
        <textarea className={`${field} min-h-24`} maxLength={300} placeholder="תוכן ההודעה (לא חובה)" value={body} onChange={(e) => setBody(e.target.value)} />
        <div className="flex items-center gap-2 text-[14.5px]">
          <span className="shrink-0">לחיצה מובילה ל:</span>
          <select className={`${field} !py-2`} value={link} onChange={(e) => setLink(e.target.value as MessageLink)}>
            {MESSAGE_LINKS.map((l) => (
              <option key={l.key} value={l.key}>
                {l.label}
              </option>
            ))}
          </select>
        </div>
        <label className="flex items-center gap-2 text-[14.5px]">
          <input type="checkbox" className="h-5 w-5 accent-[var(--accent)]" checked={push} onChange={(e) => setPush(e.target.checked)} />
          לשלוח גם התראה לטלפון
        </label>
        <p className="text-[12.5px] text-muted">
          ההודעה מופיעה בראש המפה לכל מי שנכנס, עד שהוא סוגר אותה. התראה לטלפון מגיעה רק למי שהפעיל תזכורות (כרגע {reach} טלפונים).
        </p>
        {title.trim() && (
          <div className="phone-lock rounded-2xl p-2.5">
            <div className="phone-notif flex gap-2.5 rounded-xl p-2.5 text-[13.5px]">
              <span className="text-2xl">🔔</span>
              <div className="min-w-0">
                <b className="block">{title}</b>
                <span className="line-clamp-2">{body}</span>
              </div>
            </div>
          </div>
        )}
        {msg && <p className="rounded-xl bg-accent-soft px-3 py-2 text-[14px]">{msg}</p>}
        <button type="button" className={`${btn.primary} w-full`} disabled={busy || !title.trim() || (!toAll && !picked && !allStaff)} onClick={() => void sendIt()}>
          {busy ? "שולח..." : toAll ? "שליחה לכולם" : "שליחה"}
        </button>
      </section>

      <section className="space-y-2">
        <div className="font-bold text-accent">נשלחו</div>
        {sent.length === 0 && <p className="py-4 text-center text-muted">עוד לא נשלחו הודעות</p>}
        {sent.map((m) => (
          <div key={m.id} className={`${card} p-3`}>
            <div className="flex items-center gap-2 text-[12.5px] text-muted">
              <span>{m.personal ? "✉️" : "📣"} אל: {nameOf(m.personal ? (m as SentMessage & { to_email: string }).to_email : null)}</span>
              <span className="ms-auto">{when(m.created_at)}</span>
            </div>
            <div className="mt-1 font-semibold">{m.title}</div>
            {m.body && <p className="text-[14px] whitespace-pre-wrap">{m.body}</p>}
            <div className="mt-1.5 flex gap-3 text-[12.5px] text-muted">
              <span>👀 {m.reads} קראו</span>
              {m.push && <span>🔔 {m.pushed} התראות</span>}
              <span>
                מאת <bdi>{m.sender_name}</bdi>
              </span>
              <button type="button" className="ms-auto underline" style={{ color: "var(--c-important)" }} onClick={() => void remove(m.id)}>
                מחיקה
              </button>
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}
