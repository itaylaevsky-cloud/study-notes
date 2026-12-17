// Shapes of the data the AI pushes (see STUDY_RULES.md in the database, table study.rules).

export const BOX_TYPES = ["concept", "intuition", "important", "formula", "example", "proof"] as const;
export type BoxType = (typeof BOX_TYPES)[number];

export type Tag = "lecture" | "recitation";

export type SheetBlock =
  | { type: "prose"; md: string; hand_edited?: boolean }
  | {
      type: "box";
      box_type: BoxType;
      title: string;
      md: string;
      concept_key?: string;
      session?: string;
      tag?: Tag;
      hand_edited?: boolean;
    }
  | {
      /** An interactive block: self-contained HTML + inline JS, shown in a sandboxed frame (src/lib/widget.ts). */
      type: "widget";
      title: string;
      html: string;
      /** One line: what to do with it ("move gnt and watch the assertion"). */
      hint?: string;
      concept_key?: string;
      session?: string;
      tag?: Tag;
      hand_edited?: boolean;
    }
  | {
      /** A drawing: an image stored in study.figures (cropped from the source, or redrawn as SVG). */
      type: "figure";
      figure_id: string;
      caption: string;
      concept_key?: string;
      session?: string;
      tag?: Tag;
      hand_edited?: boolean;
    };

export type SheetSection = { topic: string; title_he: string; blocks: SheetBlock[] };

export type GlossaryItem = { he: string; en?: string; def: string };

export type Sheet = {
  title: string;
  glossary?: GlossaryItem[];
  refresher?: SheetBlock[];
  sections: SheetSection[];
};

export type Course = {
  id: string;
  slug: string;
  name_he: string;
  name_en: string | null;
  lecturer: string | null;
  ta: string | null;
};

export type Session = {
  id: string;
  course_id: string;
  kind: Tag;
  number: number;
  title: string;
  session_date: string | null;
  summary: string | null;
  transcript_md: string | null;
  source_files: string[] | null;
  made_by: "claude" | "gemini";
  rules_version: number;
  created_at: string;
};

export type Concept = {
  key: string;
  topic: string;
  title: string;
  body_md: string;
  box_type: BoxType;
  source_session: string | null;
  tag: Tag;
};

/** Hebrew label and colour of each box type (Itay Laevsky's latex-study-summary palette). */
export const BOX_META: Record<BoxType, { label: string; color: string; desc: string; numbered: boolean }> = {
  concept: { label: "מושג", color: "#D9730D", desc: "מושג חדש או הגדרה פורמלית", numbered: true },
  intuition: { label: "הסבר", color: "#2E8B57", desc: "הסבר אינטואיטיבי, 'למה זה עובד'", numbered: false },
  important: { label: "חשוב", color: "#C0392B", desc: "נקודה חשובה או טעות נפוצה", numbered: false },
  formula: { label: "נוסחה", color: "#1F5FBF", desc: "משפט, נוסחה או תוצאה מרכזית", numbered: true },
  example: { label: "דוגמה", color: "#7D3C98", desc: "דוגמה פתורה", numbered: true },
  proof: { label: "הוכחה", color: "#5D6D7E", desc: "הוכחה או פיתוח מתמטי", numbered: false },
};

/** A box title without a repeat of the box's own name: "דוגמה: f(x)=x" in an example box becomes
 *  "f(x)=x", since the box already says "דוגמה 1.2:". Empty if nothing else is left. */
export function boxTitle(kind: string, title: string): string {
  const label = BOX_META[kind as BoxType]?.label;
  const t = (title ?? "").trim();
  if (!label) return t;
  if (t === label) return "";
  const m = t.match(new RegExp(`^${label}\\s*[:：\\-]\\s*`));
  return m ? t.slice(m[0].length).trim() : t;
}

export function kindLabel(kind: Tag): string {
  return kind === "lecture" ? "הרצאה" : "תרגול";
}
