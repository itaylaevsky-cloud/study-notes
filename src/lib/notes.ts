// Student app: personal notes and highlights on the cheat sheet, kept only on this phone
// (localStorage "sn-notes:<slug>"). A note belongs to a block by a fingerprint of the block's content,
// so it stays with its block when new sessions add sections. If the block's text changes later, the
// note is not lost: it shows at the bottom of the page under "הערות שהתוכן שלהן השתנה".
import type { SheetBlock } from "./types";

export type Note = {
  /** The note itself, markdown with $$math$$. Empty when only highlighted. */
  md: string;
  /** Highlighted with a marker. */
  mark?: boolean;
  /** Title or first words of the block, to show a note whose block changed. */
  label: string;
  at: string;
};

export type Notes = Record<string, Note>;

/** Short hash of a string (FNV-1a, 32 bit, base 36). */
export function hash(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
}

function blockText(b: SheetBlock): string {
  switch (b.type) {
    case "box":
      return `box|${b.box_type}|${b.title}|${b.md}`;
    case "widget":
      return `widget|${b.title}|${b.html}`;
    case "figure":
      return `figure|${b.figure_id}|${b.caption}`;
    default:
      return `prose|${b.md}`;
  }
}

/** The key a note is saved under for this block. */
export function blockKey(b: SheetBlock): string {
  return hash(blockText(b));
}

/** A short label for the block (shown with a note whose block changed). */
export function blockLabel(b: SheetBlock): string {
  const t = b.type === "box" || b.type === "widget" ? b.title : b.type === "figure" ? b.caption : b.md;
  const plain = t.replace(/\$\$[^$]*\$\$/g, "…").replace(/[*#`>_]/g, "").replace(/\s+/g, " ").trim();
  return plain.length > 60 ? `${plain.slice(0, 60)}…` : plain;
}

export function storageKey(slug: string): string {
  return `sn-notes:${slug}`;
}

/** Reads the saved notes; anything broken is dropped, never thrown. */
export function parseNotes(raw: string | null): Notes {
  if (!raw) return {};
  try {
    const v = JSON.parse(raw);
    if (!v || typeof v !== "object") return {};
    const out: Notes = {};
    for (const [k, n] of Object.entries(v as Record<string, Partial<Note>>)) {
      if (!n || typeof n !== "object") continue;
      const md = typeof n.md === "string" ? n.md : "";
      if (!md.trim() && !n.mark) continue;
      out[k] = { md, mark: !!n.mark, label: typeof n.label === "string" ? n.label : "", at: typeof n.at === "string" ? n.at : "" };
    }
    return out;
  } catch {
    return {};
  }
}

/** Sets or clears one block's note; a note with no text and no highlight is removed. */
export function withNote(notes: Notes, key: string, patch: Partial<Note> & { label: string }, at: string): Notes {
  const old = notes[key];
  const next: Note = { md: old?.md ?? "", mark: old?.mark ?? false, ...patch, at };
  const out = { ...notes };
  if (!next.md.trim() && !next.mark) delete out[key];
  else out[key] = next;
  return out;
}

/** Notes whose block is no longer on the page (its text changed or it was removed). */
export function orphanNotes(notes: Notes, keys: Set<string>): [string, Note][] {
  return Object.entries(notes).filter(([k, n]) => !keys.has(k) && n.md.trim());
}

/** Snippets for the editor's quick buttons. `sel` is the selected text, if any. */
export const SNIPPETS: { label: string; title: string; wrap: (sel: string) => string }[] = [
  { label: "B", title: "מודגש", wrap: (s) => `**${s || "טקסט מודגש"}**` },
  { label: "∑", title: "נוסחה", wrap: (s) => `$$${s || "x^2"}$$` },
  { label: "a/b", title: "שבר", wrap: (s) => `$$\\frac{${s || "a"}}{b}$$` },
  { label: "•", title: "רשימה", wrap: (s) => `\n- ${s || "פריט"}\n- פריט`},
  { label: "!", title: "חשוב", wrap: (s) => `**⚠ ${s || "חשוב"}:** ` },
];
