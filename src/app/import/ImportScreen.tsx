"use client";

// Paste a session package, check it, see what it adds, then save it.
import Link from "next/link";
import { useState } from "react";
import { btn, card, field, Notice } from "@/components/ui";
import type { PkgSummary } from "@/lib/pkg";

type Answer =
  | { ok: false; errors: string[] }
  | { ok: true; summary: PkgSummary; warnings?: string[]; pushed?: boolean; result?: { cheat_sheet_version: number } };

export function ImportScreen() {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [slug, setSlug] = useState<string | null>(null);

  async function send(confirm: boolean) {
    setBusy(true);
    try {
      const res = await fetch("/api/import", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text, confirm }) });
      const a = (await res.json()) as Answer;
      setAnswer(a);
      if (a.ok && a.pushed) {
        try {
          const m = text.match(/"slug"\s*:\s*"([^"]+)"/);
          setSlug(m ? m[1] : null);
        } catch {
          setSlug(null);
        }
        setText("");
      }
    } catch {
      setAnswer({ ok: false, errors: ["אין חיבור לשרת"] });
    } finally {
      setBusy(false);
    }
  }

  async function paste() {
    try {
      setText(await navigator.clipboard.readText());
      setAnswer(null);
    } catch {
      /* the phone refused; the user can long-press and paste */
    }
  }

  if (answer?.ok && answer.pushed) {
    return (
      <Notice title="נשמר">
        <p>
          {answer.summary.session} נוסף ל{answer.summary.course}: {answer.summary.concepts} מושגים, {answer.summary.questions} שאלות, דף הסיכום בגרסה {answer.result?.cheat_sheet_version}.
        </p>
        <div className="mt-3 flex gap-2">
          {slug && (
            <Link href={`/c/${slug}`} className={btn.primary}>
              לקורס
            </Link>
          )}
          <button type="button" className={btn.ghost} onClick={() => setAnswer(null)}>
            ייבוא נוסף
          </button>
        </div>
      </Notice>
    );
  }

  return (
    <div className="space-y-3">
      <ol className="list-decimal space-y-1 ps-5 text-[15px] text-muted">
        <li>במסך הקורס: העתק הקשר ל-AI, והדבק אותו ב-Gem יחד עם הסיכומים החדשים.</li>
        <li>ב-Gemini: העתק את התשובה (החבילה).</li>
        <li>כאן: הדבק, בדוק ושמור.</li>
      </ol>
      <textarea
        className={`${field} min-h-48 font-mono text-[13px]`}
        dir="ltr"
        placeholder='{"rules_version": 1, ...}'
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setAnswer(null);
        }}
      />
      <div className="flex gap-2">
        <button type="button" className={`${btn.soft} flex-1`} onClick={paste}>
          הדבק
        </button>
        <button type="button" className={`${btn.primary} flex-1`} disabled={busy || !text.trim()} onClick={() => send(false)}>
          {busy ? "בודק..." : "בדוק"}
        </button>
      </div>

      {answer && !answer.ok && (
        <Notice tone="error" title="החבילה לא נשמרה">
          <ul className="list-disc space-y-1 ps-5">
            {answer.errors.map((e, i) => (
              <li key={i}>{e}</li>
            ))}
          </ul>
        </Notice>
      )}

      {answer?.ok && !answer.pushed && (
        <div className={`${card} space-y-2 p-4`}>
          <div className="text-lg font-bold text-accent">מה ייכנס</div>
          <div>
            <b>{answer.summary.course}</b>: {answer.summary.session}
          </div>
          <div className="text-[15px] text-muted">
            {answer.summary.concepts} מושגים · {answer.summary.mcq} אמריקאיות · {answer.summary.open} פתוחות ·{" "}
            {answer.summary.sheet === "full" ? `דף סיכום מלא (${answer.summary.sections} פרקים)` : `${answer.summary.sections} פרקים חדשים לדף הסיכום`}
            {answer.summary.widgets ? ` · ${answer.summary.widgets} רכיבים אינטראקטיביים` : ""}{answer.summary.figures ? ` · ${answer.summary.figures} איורים` : ""} · נוצר ב-
            {answer.summary.madeBy === "gemini" ? "Gemini" : "Claude"}
          </div>
          {answer.warnings?.length ? (
            <ul className="list-disc space-y-1 ps-5 text-[14px]" style={{ color: "var(--c-concept)" }}>
              {answer.warnings.map((w, i) => (
                <li key={i}>{w}</li>
              ))}
            </ul>
          ) : null}
          <button type="button" className={`${btn.primary} mt-2 w-full`} disabled={busy} onClick={() => send(true)}>
            {busy ? "שומר..." : "אישור ושמירה"}
          </button>
        </div>
      )}
    </div>
  );
}
