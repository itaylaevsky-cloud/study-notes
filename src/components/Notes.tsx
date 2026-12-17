"use client";

// Student app: personal notes and highlights on the cheat sheet, saved only on this phone.
// The editor has quick buttons (bold, formula, fraction, list), a live preview and a short how-to.
import { useRef, useState, useSyncExternalStore } from "react";
import { Md } from "./Md";
import { btn, field } from "./ui";
import { SNIPPETS, parseNotes, storageKey, withNote, type Note, type Notes } from "@/lib/notes";

const EVENT = "sn-notes-change";
const cache = new Map<string, { raw: string | null; notes: Notes }>();
const NONE: Notes = {};

function read(slug: string): Notes {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(storageKey(slug));
  } catch {}
  const c = cache.get(slug);
  if (c && c.raw === raw) return c.notes;
  const notes = parseNotes(raw);
  cache.set(slug, { raw, notes });
  return notes;
}

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

export function useNotes(slug: string): Notes {
  return useSyncExternalStore(subscribe, () => read(slug), () => NONE);
}

/** Saves a change to one block's note; returns false if the phone refused to store it. */
export function saveNote(slug: string, key: string, patch: Partial<Note> & { label: string }): boolean {
  try {
    const next = withNote(read(slug), key, patch, new Date().toISOString());
    localStorage.setItem(storageKey(slug), JSON.stringify(next));
    window.dispatchEvent(new Event(EVENT));
    return true;
  } catch {
    return false;
  }
}

/** A saved note under its block. */
export function NoteCard({ note, onEdit }: { note: Note; onEdit?: () => void }) {
  if (!note.md.trim()) return null;
  return (
    <div className="my-note mt-1.5 rounded-xl px-3.5 py-2.5">
      <div className="mb-1 flex items-center gap-2 text-[12.5px] font-semibold">
        <span>📝 ההערה שלי</span>
        {onEdit && (
          <button type="button" onClick={onEdit} className="ms-auto rounded-lg px-2 py-0.5 text-[12.5px] underline">
            עריכה
          </button>
        )}
      </div>
      <Md className="text-[15px]">{note.md}</Md>
    </div>
  );
}

/** How to write notes: shown folded under the editor. */
export function NotesHowTo() {
  const rows: [string, string][] = [
    ["**מודגש**", "מודגש"],
    ["$$x^2+y^2$$", "נוסחה"],
    ["$$\\frac{1}{2\\pi}\\int_{-\\pi}^{\\pi} f(x)\\,dx$$", "שבר ואינטגרל"],
    ["$$\\sum_{n=1}^{\\infty} \\frac{1}{n^2}$$", "סכום"],
    ["$$\\hat f(n)$$  $$\\overline{z}$$  $$\\langle f,g \\rangle$$", "כובע, צמוד, מכפלה פנימית"],
    ["- פריט ראשון\n- פריט שני", "רשימה"],
  ];
  return (
    <details className="rounded-xl bg-accent-soft/60 px-3 py-2 text-[14px]">
      <summary className="cursor-pointer font-semibold text-accent">איך כותבים נוסחאות והדגשות?</summary>
      <p className="mt-2 text-muted">
        נוסחה כותבים בין שני זוגות דולרים: <span dir="ltr" className="font-mono">$$...$$</span>, בשפת LaTeX. טקסט מודגש בין שתי כוכביות. הכפתורים
        שמעל התיבה מוסיפים את זה בשבילכם, וגם עוטפים טקסט שסימנתם.
      </p>
      <div className="mt-2 space-y-2">
        {rows.map(([src, what]) => (
          <div key={src} className="rounded-lg bg-card p-2 ring-1 ring-line">
            <div className="text-[12px] text-muted">{what}</div>
            <pre dir="ltr" className="mt-0.5 overflow-x-auto font-mono text-[12.5px] whitespace-pre-wrap">{src}</pre>
            <div className="mt-1 border-t border-line pt-1">
              <Md className="text-[14.5px]">{src}</Md>
            </div>
          </div>
        ))}
      </div>
      <p className="mt-2 text-muted">
        עוד: <span dir="ltr" className="font-mono">{"\\alpha \\pi \\infty \\le \\ge \\ne \\cdot \\sqrt{x} x_n"}</span>
      </p>
    </details>
  );
}

/** Editor for one block's note. */
export function NoteEditor({ initial, onSave, onCancel, onDelete }: { initial: string; onSave: (md: string) => void; onCancel: () => void; onDelete?: () => void }) {
  const [md, setMd] = useState(initial);
  const ta = useRef<HTMLTextAreaElement>(null);

  function insert(wrap: (sel: string) => string) {
    const el = ta.current;
    if (!el) return setMd((m) => m + wrap(""));
    const { selectionStart: a, selectionEnd: b } = el;
    const piece = wrap(md.slice(a, b));
    const next = md.slice(0, a) + piece + md.slice(b);
    setMd(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(a + piece.length, a + piece.length);
    });
  }

  return (
    <div className="my-note mt-1.5 space-y-2 rounded-xl p-3">
      <div className="text-[13px] font-semibold">📝 ההערה שלי (נשמרת רק בטלפון הזה)</div>
      <div className="flex flex-wrap gap-1.5" role="toolbar" aria-label="עיצוב">
        {SNIPPETS.map((s) => (
          <button key={s.title} type="button" title={s.title} aria-label={s.title} onClick={() => insert(s.wrap)} className="note-tool min-w-10 rounded-lg px-2.5 py-1.5 text-[14px] font-bold">
            {s.label}
          </button>
        ))}
      </div>
      <textarea ref={ta} className={`${field} min-h-32 text-[15px] leading-relaxed`} dir="auto" value={md} onChange={(e) => setMd(e.target.value)} placeholder="כתבו כאן הערה, דוגמה משלכם או טריק לזכור" autoFocus />
      {md.trim() && (
        <div className="rounded-lg bg-card p-2.5 ring-1 ring-line">
          <div className="mb-1 text-[12px] text-muted">תצוגה מקדימה</div>
          <Md className="text-[15px]">{md}</Md>
        </div>
      )}
      <NotesHowTo />
      <div className="flex gap-2">
        <button type="button" className={`${btn.primary} flex-1 !py-2.5`} onClick={() => onSave(md)}>
          שמירה
        </button>
        <button type="button" className={`${btn.ghost} !py-2.5`} onClick={onCancel}>
          ביטול
        </button>
        {onDelete && (
          <button type="button" className={`${btn.ghost} !py-2.5`} onClick={onDelete} aria-label="מחיקת ההערה">
            🗑
          </button>
        )}
      </div>
    </div>
  );
}
