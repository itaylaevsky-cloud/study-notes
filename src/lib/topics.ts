// Topics and visuals of the questions in the owner's app, with no server or browser parts
// (tested in tests/topics.test.ts). A topic is one session of the course.
import type { Sheet, SheetBlock } from "./types";

/** A topic as a test shows it: the name and colour above each question. */
export type Topic = { title: string; color: string };

// Mid-light tones that read as a dot, a frame or a light tint on both a white and a dark page.
// The order keeps neighbouring topics far apart in hue.
const COLORS = ["#3b7dd8", "#e07b1f", "#2f9e64", "#c2489b", "#0f9aa8", "#d1493f", "#7a5bd0", "#a88a12", "#4f8f2f", "#d9577a", "#5a6fdc", "#b0643a", "#23a08a", "#9a4fc0", "#6b8299", "#1f93c9", "#94705c", "#7fa02a"];

/** The colour of a topic by its place in the course (repeats after 18 topics). */
export function topicColor(index: number): string {
  return COLORS[((index % COLORS.length) + COLORS.length) % COLORS.length];
}

/** Points at a drawing or an interactive block of the course's sheet (questions.visual, migration 023). */
export type VisualRef = { figure_id: string } | { widget: string };
export type VisualBlock = Extract<SheetBlock, { type: "figure" | "widget" }>;

/** One text per visual, so questions that share a visual send it to the phone once. */
export function visualKey(ref: VisualRef): string {
  return "figure_id" in ref ? `f:${ref.figure_id}` : `w:${ref.widget}`;
}

/** The blocks the questions point at. A block that is no longer in the sheet is left out: its button does not show. */
export function findVisuals(sheet: Sheet | null, refs: (VisualRef | null | undefined)[]): Record<string, VisualBlock> {
  const want = new Set(refs.filter((r): r is VisualRef => !!r).map(visualKey));
  const out: Record<string, VisualBlock> = {};
  if (!sheet || !want.size) return out;
  for (const b of [...(sheet.refresher ?? []), ...sheet.sections.flatMap((s) => s.blocks)]) {
    if (b.type !== "figure" && b.type !== "widget") continue;
    const key = visualKey(b.type === "figure" ? { figure_id: b.figure_id } : { widget: b.title });
    if (want.has(key) && !(key in out)) out[key] = b;
  }
  return out;
}
