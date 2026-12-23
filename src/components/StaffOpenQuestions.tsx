"use client";

// Staff screen, the weekly open question: publish a question (an exam question: markdown with $$ math, up to 3 photos of it, or both),
// see the answers (text and photos) and grade each one with a score, XP and a short note.
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Md, MdInline } from "./Md";
import { appendPhotos, PhotoPicker, QuestionPhotos, type Photo } from "./PhotoPicker";
import { btn, card, field } from "./ui";
import { OPEN_CLOSE_MIN, OPEN_SOLVE_MIN, statusNow, suggestedXp, type OpenAnswer, type OpenQuestion } from "@/lib/openQuestion";
import { PRICES } from "@/lib/shop";
import { ZoomImage } from "./ZoomImage";

export type OpenCourseData = { slug: string; label: string; questions: OpenQuestion[]; answers: OpenAnswer[] };

async function send(method: string, body: unknown) {
  const res = await fetch("/api/staff/open", body instanceof FormData ? { method, body } : { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const a = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(a.error ?? "הפעולה נכשלה");
  return a;
}

// In Israel time, so the server and the phone write the same text.
function when(iso: string): string {
  const d = new Date(iso);
  return `${d.toLocaleDateString("he-IL", { day: "numeric", month: "numeric", timeZone: "Asia/Jerusalem" })} ${d.toLocaleTimeString("he-IL", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jerusalem" })}`;
}

function isOpen(q: OpenQuestion): boolean {
  const now = new Date().toISOString();
  return q.opens_at <= now && (!q.closes_at || q.closes_at > now);
}

function GradeForm({ a, maxXp, onDone }: { a: OpenAnswer; maxXp: number; onDone: (msg: string) => void }) {
  const [score, setScore] = useState(a.score ?? 0);
  const [xp, setXp] = useState(a.xp ?? 0);
  const [xpTouched, setXpTouched] = useState(a.xp !== null);
  const [feedback, setFeedback] = useState(a.feedback);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  return (
    <div className="mt-3 space-y-2 rounded-xl bg-accent-soft p-3">
      <div className="grid grid-cols-2 gap-2">
        <label className="text-[13px]">
          ציון (0-100)
          <input
            className={`${field} mt-1 py-2.5 tabular-nums`}
            type="number"
            inputMode="numeric"
            min={0}
            max={100}
            value={score}
            onChange={(e) => {
              const s = Math.max(0, Math.min(100, Math.round(Number(e.target.value) || 0)));
              setScore(s);
              if (!xpTouched) setXp(suggestedXp(s, maxXp));
            }}
          />
        </label>
        <label className="text-[13px]">
          XP לסטודנט
          <input
            className={`${field} mt-1 py-2.5 tabular-nums`}
            type="number"
            inputMode="numeric"
            min={0}
            max={20000}
            value={xp}
            onChange={(e) => {
              setXpTouched(true);
              setXp(Math.max(0, Math.min(20000, Math.round(Number(e.target.value) || 0))));
            }}
          />
        </label>
      </div>
      <textarea className={`${field} min-h-20 text-[14px]`} placeholder="הערה לסטודנט (לא חובה). אפשר נוסחאות עם $$...$$" value={feedback} maxLength={2000} onChange={(e) => setFeedback(e.target.value)} />
      {err && <p className="text-[13px]" style={{ color: "var(--c-important)" }}>{err}</p>}
      <button
        type="button"
        className={`${btn.primary} w-full py-2.5 text-[15px]`}
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setErr(null);
          try {
            await send("PATCH", { id: a.id, score, xp, feedback });
            onDone(`נשמר: ${a.name || a.email} קיבל/ה ${xp} XP, ונשלחה הודעה.`);
          } catch (e) {
            setErr((e as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy ? "שומר..." : a.status === "graded" ? "עדכון הציון" : "שמירת ציון ושליחת XP"}
      </button>
      <p className="text-[12px] text-muted">ה-XP מוצע לפי הציון מתוך {maxXp}, ואפשר לשנות. שינוי אחרי שמירה יכול רק להוסיף XP לסטודנט, לא להוריד.</p>
    </div>
  );
}

function AnswerLine({ a, maxXp, onDone }: { a: OpenAnswer; maxXp: number; onDone: (msg: string) => void }) {
  return (
    <details className={`${card} p-3`} open={a.status === "pending"}>
      <summary className="flex cursor-pointer items-center gap-2 text-[14.5px]">
        <span className="min-w-0 flex-1 truncate font-semibold">{a.name || a.email}</span>
        {a.status === "graded" ? (
          <span className="shrink-0 rounded-full px-2 text-[12.5px] tabular-nums" style={{ background: "color-mix(in srgb, var(--good) 18%, transparent)" }}>
            {a.score}/100 · ⚡{a.xp}
          </span>
        ) : (
          <span className="shrink-0 rounded-full bg-accent-soft px-2 text-[12.5px]">ממתינה</span>
        )}
        <span className="shrink-0 text-[12px] text-muted">{when(a.submitted_at ?? a.created_at)}</span>
      </summary>
      <div dir="ltr" className="mt-1 text-end text-[12.5px] text-muted">{a.email}</div>
      {a.body && <p className="mt-2 whitespace-pre-wrap text-[15px]">{a.body}</p>}
      {a.photos > 0 && (
        <div className="mt-2 space-y-2">
          {Array.from({ length: a.photos }, (_, n) => (
            <ZoomImage key={n} src={`/api/open/photo/${a.id}/${n}`} alt={`תמונה ${n + 1}`} className="w-full rounded-lg ring-1 ring-line" lazy />
          ))}
        </div>
      )}
      <GradeForm a={a} maxXp={maxXp} onDone={onDone} />
    </details>
  );
}

function NewQuestionForm({ slug, onDone }: { slug: string; onDone: (msg: string) => void }) {
  const [title, setTitle] = useState("");
  const [source, setSource] = useState("");
  const [body, setBody] = useState("");
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [maxXp, setMaxXp] = useState(PRICES.open * 2);
  const [closes, setCloses] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  return (
    <section className={`${card} space-y-2 p-4`}>
      <div className="font-bold text-accent">שאלה חדשה</div>
      <p className="text-[13px] text-muted">שאלה חדשה מחליפה את השאלה הפתוחה הנוכחית (הישנה נשארת כאן עם התשובות שלה). סטודנט משלם {PRICES.open} XP כדי לפתוח את השאלה, ורק אז רואה אותה. מאותו רגע יש לו {OPEN_CLOSE_MIN} דקות להגשה, ומומלץ לו לפתור ב-{OPEN_SOLVE_MIN} ולהשאיר את השאר לצילום מסודר. כדאי לבנות את השאלה ל-{OPEN_SOLVE_MIN} דקות. מי שלא הגיש מקבל את ה-XP בחזרה. לפני הפתיחה רואים רק את הכותרת, אז אל תגלו בה את השאלה. בפרסום נשלחת הודעה לכל הסטודנטים (בתצוגה המקדימה: רק אליכם), אז כדאי לבדוק את הנוסח לפני.</p>
      <input className={field} placeholder="כותרת, למשל: שאלה על טורי פורייה" value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} />
      <input className={field} placeholder="מקור (לא חובה), למשל: מבחן 2024 מועד א" value={source} maxLength={80} onChange={(e) => setSource(e.target.value)} />
      <textarea className={`${field} min-h-40 text-[14px]`} placeholder="נוסח השאלה (לא חובה אם מצרפים תמונה). נוסחאות בין $$...$$, למשל $$\int_{-\pi}^{\pi} f(x)\,dx$$" value={body} maxLength={4000} onChange={(e) => setBody(e.target.value)} />
      <p className="text-[13px] text-muted">אפשר גם לצרף את השאלה כתמונה, צילום או צילום מסך מהמבחן, במקום להקליד נוסחאות:</p>
      <PhotoPicker photos={photos} onChange={setPhotos} />
      {body.trim() && (
        <div className="rounded-xl bg-accent-soft p-3">
          <div className="mb-1 text-[12px] font-semibold text-muted">תצוגה מקדימה</div>
          <Md>{body}</Md>
        </div>
      )}
      <div className="grid grid-cols-2 gap-2">
        <label className="text-[13px]">
          XP מרבי לתשובה מלאה
          <input className={`${field} mt-1 py-2.5 tabular-nums`} type="number" min={0} max={20000} value={maxXp} onChange={(e) => setMaxXp(Math.round(Number(e.target.value) || 0))} />
        </label>
        <label className="text-[13px]">
          נסגרת ב (לא חובה)
          <input className={`${field} mt-1 py-2.5`} type="date" value={closes} onChange={(e) => setCloses(e.target.value)} />
        </label>
      </div>
      {err && <p className="text-[13px]" style={{ color: "var(--c-important)" }}>{err}</p>}
      <button
        type="button"
        className={`${btn.primary} w-full`}
        disabled={busy || !title.trim() || (!body.trim() && !photos.length)}
        onClick={async () => {
          setBusy(true);
          setErr(null);
          try {
            // A closing date means the end of that day, Israel time (23:59).
            const closes_at = closes ? new Date(`${closes}T23:59:00+02:00`).toISOString() : null;
            const form = new FormData();
            form.set("course", slug);
            form.set("data", JSON.stringify({ title, source, body, max_xp: maxXp, closes_at }));
            appendPhotos(form, photos);
            const r = await send("POST", form);
            setTitle("");
            setSource("");
            setBody("");
            setPhotos([]);
            setCloses("");
            onDone(`השאלה פורסמה. היא מופיעה עכשיו בחנות ובכרטיס החנות במפה. ${r.notified ? "ההודעה נשלחה." : "ההודעה לא נשלחה, אפשר לשלוח אותה מלשונית ההודעות."}`);
          } catch (e) {
            setErr((e as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy ? "מפרסם..." : "פרסום השאלה"}
      </button>
    </section>
  );
}

export function StaffOpenQuestions({ courses }: { courses: OpenCourseData[] }) {
  const router = useRouter();
  const [slug, setSlug] = useState(courses[0]?.slug ?? "");
  const [msg, setMsg] = useState<string | null>(null);
  const data = courses.find((c) => c.slug === slug) ?? courses[0];
  const byQuestion = useMemo(() => {
    const m = new Map<number, OpenAnswer[]>();
    for (const a of data?.answers ?? []) m.set(a.question_id, [...(m.get(a.question_id) ?? []), a]);
    return m;
  }, [data]);

  if (!data) return <p className="py-8 text-center text-muted">השאלה הפתוחה עוד לא פתוחה באף קורס.</p>;

  const done = (m: string) => {
    setMsg(m);
    router.refresh();
  };
  const act = async (method: string, id: number, ask: string, ok: string) => {
    if (!confirm(ask)) return;
    try {
      await send(method, { id });
      done(ok);
    } catch (e) {
      setMsg((e as Error).message);
    }
  };

  return (
    <div className="space-y-3">
      {courses.length > 1 && (
        <div className="flex gap-1.5 text-[13px]">
          {courses.map((c) => (
            <button key={c.slug} type="button" onClick={() => setSlug(c.slug)} className={`rounded-full px-3 py-1 ${c.slug === data.slug ? "bg-accent text-[var(--on-accent)]" : "bg-accent-soft"}`}>
              {c.label}
            </button>
          ))}
        </div>
      )}
      {msg && <p className="rounded-xl bg-accent-soft px-3 py-2 text-[14px]">{msg}</p>}
      <NewQuestionForm slug={data.slug} onDone={done} />
      {data.questions.length === 0 && <p className="py-4 text-center text-muted">עוד לא פורסמו שאלות</p>}
      {data.questions.map((q) => {
        const all = byQuestion.get(q.id) ?? [];
        const answers = all.filter((a) => a.status === "pending" || a.status === "graded");
        const waiting = all.filter((a) => a.status === "started" || a.status === "expired").map((a) => ({ ...a, status: statusNow(a, new Date()) }));
        const solving = waiting.filter((a) => a.status === "started");
        const expired = waiting.filter((a) => a.status === "expired");
        const pending = answers.filter((a) => a.status === "pending").length;
        const live = isOpen(q);
        return (
          <details key={q.id} className={`${card} p-4`} open={live || pending > 0}>
            <summary className="flex cursor-pointer items-center gap-2">
              <span className="min-w-0 flex-1">
                <span className="block font-bold text-accent"><MdInline>{q.title}</MdInline></span>
                <span className="block text-[12.5px] text-muted">
                  {live ? "🟢 פתוחה עכשיו" : "סגורה"} · פורסמה {when(q.opens_at)}
                  {q.source ? ` · ${q.source}` : ""} · עד ⚡{q.max_xp}
                </span>
              </span>
              <span className="shrink-0 text-[13px] tabular-nums">
                {answers.length} תשובות{pending ? ` · ${pending} ממתינות` : ""}
              </span>
            </summary>
            <div className="mt-3 rounded-xl bg-accent-soft p-3">
              {q.body && <Md>{q.body}</Md>}
              <QuestionPhotos id={q.id} count={q.photos} />
            </div>
            <div className="mt-2 flex gap-4 text-[13px]">
              {live && (
                <button type="button" className="underline" onClick={() => act("PUT", q.id, "לסגור את השאלה עכשיו? אף אחד לא יוכל לפתוח אותה יותר. מי שכבר פתח יוכל לסיים.", "השאלה נסגרה")}>
                  סגירת השאלה
                </button>
              )}
              <button
                type="button"
                className="underline"
                style={{ color: "var(--c-important)" }}
                onClick={() => act("DELETE", q.id, `למחוק את השאלה ואת כל ${answers.length} התשובות? ה-XP שסטודנטים שילמו לא יחזור.`, "השאלה נמחקה")}
              >
                מחיקה
              </button>
            </div>
            {solving.length > 0 && <p className="mt-2 text-[13px] text-muted">פותרים עכשיו: {solving.map((a) => a.name || a.email).join(", ")}</p>}
            {expired.length > 0 && <p className="mt-2 text-[13px] text-muted">פתחו ולא הגישו בזמן (ה-XP הוחזר): {expired.map((a) => a.name || a.email).join(", ")}</p>}
            <div className="mt-3 space-y-2">
              {answers.map((a) => (
                <AnswerLine key={a.id} a={a} maxXp={q.max_xp} onDone={done} />
              ))}
            </div>
          </details>
        );
      })}
    </div>
  );
}
