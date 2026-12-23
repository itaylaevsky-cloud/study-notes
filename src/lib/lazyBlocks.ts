// The guessed height of a sheet block before it is drawn (LazyBlock.tsx), so the scroll bar and the
// jumps of a long sheet are about right. Pure, for a phone's width.
import type { SheetBlock } from "./types";

const LINE = 28;
const CHARS_PER_LINE = 42;

/** Height of markdown text: long lines wrap, a formula line and a gap between paragraphs are taller. */
function textHeight(md: string): number {
  let h = 0;
  for (const line of md.split("\n")) {
    if (!line.trim()) h += 10;
    else if (/^\s*\$\$.*\$\$[\s.,]*$/.test(line)) h += 60;
    // Formula commands are much longer in the source than on the screen.
    else h += LINE * Math.ceil(line.replace(/\\[a-zA-Z]+|[{}$*_^]/g, "").length / CHARS_PER_LINE || 1);
  }
  return h;
}

export function blockHeight(b: SheetBlock): number {
  switch (b.type) {
    case "figure":
      return 300 + textHeight(b.caption);
    case "widget":
      return 480;
    case "box":
      return 70 + textHeight(b.md);
    default:
      return textHeight(b.md);
  }
}
