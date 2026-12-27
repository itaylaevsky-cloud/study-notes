"use client";

// Add a guest, choose which courses each guest sees, switch a guest off, make a new code, remove.
// A code is shown once, right after it was made, together with a message that is ready to send.
import { useState } from "react";
import { CopyButton } from "@/components/CopyButton";
import { btn, card, field, formatDate } from "@/components/ui";
import type { GuestRow } from "@/lib/server/guests";

type CourseChoice = { slug: string; name_he: string };

async function call(body: Record<string, unknown>) {
  const res = await fetch("/api/guests", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const a = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(a.error ?? "הפעולה נכשלה");
  return a as { id: string; code: string };
}

function CoursePicks({ courses, chosen, disabled, onChange }: { courses: CourseChoice[]; chosen: string[]; disabled?: boolean; onChange: (next: string[]) => void }) {
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label="קורסים פתוחים">
      {courses.map((c) => {
        const on = chosen.includes(c.slug);
        return (
          <button
            key={c.slug}
            type="button"
            aria-pressed={on}
            disabled={disabled}
            onClick={() => onChange(on ? chosen.filter((s) => s !== c.slug) : [...chosen, c.slug])}
            className={`min-h-11 rounded-full px-4 text-[15px] font-medium transition active:scale-[0.98] disabled:opacity-50 ${on ? "bg-accent text-[var(--on-accent)]" : "text-muted ring-1 ring-line"}`}
          >
            <span aria-hidden>{on ? "✓ " : "+ "}</span>
            {c.name_he}
          </button>
        );
      })}
    </div>
  );
}

function NewCode({ name, code, onClose }: { name: string; code: string; onClose: () => void }) {
  const message = `היי ${name}, פתחתי לך גישה לאפליקציית הסיכומים שלי:\n${window.location.origin}\n\nקוד הכניסה שלך: ${code}\nמדביקים אותו פעם אחת במסך הכניסה, והטלפון זוכר.`;
  return (
    <div className="rise mt-3 rounded-2xl bg-accent-soft p-4">
      <div className="text-[14px] text-muted">קוד הכניסה של {name}</div>
      <div className="mt-1 text-center font-mono text-2xl font-bold tracking-wide text-accent select-all" dir="ltr">
        {code}
      </div>
      <p className="mt-2 text-[14px]">הקוד מוצג רק עכשיו. אם הוא יאבד, אפשר ליצור חדש.</p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <CopyButton label="העתקת הודעה" text={message} className={`${btn.primary} !px-3 !text-[15px]`} />
        <a className={`${btn.ghost} bg-card !px-3 !text-[15px]`} href={`https://wa.me/?text=${encodeURIComponent(message)}`} target="_blank" rel="noreferrer">
          שליחה בוואטסאפ
        </a>
      </div>
      <button type="button" className="mt-2 min-h-11 w-full text-[14px] text-muted underline" onClick={onClose}>
        שמרתי, אפשר להסתיר
      </button>
    </div>
  );
}

export function GuestManager({ initial, courses }: { initial: GuestRow[]; courses: CourseChoice[] }) {
  const [guests, setGuests] = useState(initial);
  const [codes, setCodes] = useState<Record<string, string>>({});
  const [name, setName] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<{ at: string; text: string } | null>(null);
  const [confirm, setConfirm] = useState<string | null>(null); // "reset:<id>" or "delete:<id>"

  async function run(at: string, work: () => Promise<void>) {
    setBusy(at);
    setError(null);
    try {
      await work();
    } catch (e) {
      setError({ at, text: (e as Error).message });
    } finally {
      setBusy(null);
    }
  }

  const add = () =>
    run("new", async () => {
      const a = await call({ action: "create", name, courses: picked });
      setGuests((l) => [...l, { id: a.id, name: name.trim(), courses: picked, active: true, created_at: new Date().toISOString(), last_seen: null, tests: 0 }]);
      setCodes((c) => ({ ...c, [a.id]: a.code }));
      setName("");
      setPicked([]);
    });

  const change = (g: GuestRow, fields: Partial<Pick<GuestRow, "courses" | "active">>) =>
    run(g.id, async () => {
      const next = { ...g, ...fields };
      await call({ action: "update", id: g.id, name: next.name, courses: next.courses, active: next.active });
      setGuests((l) => l.map((x) => (x.id === g.id ? next : x)));
    });

  const reset = (g: GuestRow) =>
    run(g.id, async () => {
      const a = await call({ action: "reset", id: g.id });
      setCodes((c) => ({ ...c, [g.id]: a.code }));
      setConfirm(null);
    });

  const remove = (g: GuestRow) =>
    run(g.id, async () => {
      await call({ action: "delete", id: g.id });
      setGuests((l) => l.filter((x) => x.id !== g.id));
      setConfirm(null);
    });

  const hideCode = (id: string) => setCodes((c) => Object.fromEntries(Object.entries(c).filter(([k]) => k !== id)));
  const errorAt = (at: string) =>
    error?.at === at && (
      <p role="alert" className="mt-2 text-[15px]" style={{ color: "var(--c-important)" }}>
        {error.text}
      </p>
    );

  return (
    <div className="space-y-4">
      <p className="text-[15px] text-muted">כל אורח נכנס עם קוד משלו ורואה רק את הקורסים שסימנת. ההתקדמות שלו נפרדת משלך, והוא לא יכול לערוך כלום.</p>

      <form
        className={`${card} p-4`}
        onSubmit={(e) => {
          e.preventDefault();
          void add();
        }}
      >
        <label className="block text-lg font-bold text-accent" htmlFor="guest-name">
          הוספת אורח
        </label>
        <input id="guest-name" className={`${field} mt-2`} placeholder="שם" maxLength={40} autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} />
        <div className="mt-3 mb-2 text-[14px] text-muted">אילו קורסים לפתוח?</div>
        <CoursePicks courses={courses} chosen={picked} onChange={setPicked} />
        {errorAt("new")}
        <button type="submit" className={`${btn.primary} mt-4 w-full`} disabled={busy !== null || !name.trim() || picked.length === 0}>
          {busy === "new" ? "יוצר..." : "יצירת קוד כניסה"}
        </button>
      </form>

      {guests.length === 0 && <p className="py-4 text-center text-muted">עוד אין אורחים</p>}

      {guests.map((g) => (
        <section key={g.id} className={`${card} p-4`} aria-label={g.name}>
          <div className="flex items-start gap-3">
            <div className="min-w-0 flex-1">
              <h2 className="truncate text-lg font-bold text-accent">{g.name}</h2>
              <p className="text-[13.5px] text-muted">
                {!g.active ? "הגישה חסומה" : g.last_seen ? `כניסה אחרונה ${formatDate(g.last_seen)}` : "עוד לא הייתה כניסה"} · {g.tests} מבחנים
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={g.active}
              aria-label={`גישה פתוחה ל${g.name}`}
              disabled={busy !== null}
              onClick={() => change(g, { active: !g.active })}
              className="relative h-8 w-14 shrink-0 rounded-full transition disabled:opacity-50"
              style={{ background: g.active ? "var(--good)" : "var(--line)" }}
            >
              <span className="absolute top-1 h-6 w-6 rounded-full bg-white shadow transition-all" style={{ insetInlineStart: g.active ? "28px" : "4px" }} />
            </button>
          </div>
          <div className={`mt-3 ${g.active ? "" : "opacity-50"}`}>
            <CoursePicks courses={courses} chosen={g.courses} disabled={busy !== null || !g.active} onChange={(next) => change(g, { courses: next })} />
          </div>
          {g.active && g.courses.length === 0 && <p className="mt-2 text-[14px] text-muted">אין קורס פתוח, אז המסך יהיה ריק.</p>}
          {codes[g.id] && <NewCode name={g.name} code={codes[g.id]} onClose={() => hideCode(g.id)} />}
          {errorAt(g.id)}
          {confirm === `reset:${g.id}` || confirm === `delete:${g.id}` ? (
            <div className="mt-3 border-t border-line pt-3">
              <p className="text-[15px]">{confirm.startsWith("reset") ? "הקוד הישן יפסיק לעבוד, וצריך יהיה להיכנס שוב עם החדש. ההתקדמות נשמרת." : `למחוק את ${g.name}? גם ההתקדמות תימחק, ואי אפשר לשחזר.`}</p>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <button type="button" className={btn.primary} disabled={busy !== null} style={confirm.startsWith("delete") ? { background: "var(--c-important)", color: "#fff" } : undefined} onClick={() => (confirm.startsWith("reset") ? reset(g) : remove(g))}>
                  {confirm.startsWith("reset") ? "קוד חדש" : "מחיקה"}
                </button>
                <button type="button" className={btn.ghost} onClick={() => setConfirm(null)}>
                  ביטול
                </button>
              </div>
            </div>
          ) : (
            <div className="mt-2 flex gap-5 text-[14px] text-muted">
              <button type="button" className="min-h-11 underline" onClick={() => setConfirm(`reset:${g.id}`)}>
                קוד חדש
              </button>
              <button type="button" className="min-h-11 underline" onClick={() => setConfirm(`delete:${g.id}`)}>
                מחיקה
              </button>
            </div>
          )}
        </section>
      ))}
    </div>
  );
}
