import { test } from "node:test";
import assert from "node:assert/strict";
import { editBlock, getBlock } from "../src/lib/sheetEdit";
import type { Sheet } from "../src/lib/types";

const sheet = (): Sheet => ({
  title: "t",
  refresher: [{ type: "box", box_type: "formula", title: "r", md: "old r" }],
  sections: [{ topic: "a", title_he: "א", blocks: [{ type: "prose", md: "p" }, { type: "box", box_type: "concept", title: "c", md: "old", session: "lecture-1", tag: "lecture" }] }],
});

test("editing a box changes only that box, keeps its type and session, and marks it hand-edited", () => {
  const s = sheet();
  const out = editBlock(s, { section: 0, block: 1 }, { title: "new title", md: "new text" });
  const b = getBlock(out, { section: 0, block: 1 });
  assert.deepEqual(b, { type: "box", box_type: "concept", title: "new title", md: "new text", session: "lecture-1", tag: "lecture", hand_edited: true });
  assert.deepEqual(getBlock(out, { section: 0, block: 0 }), { type: "prose", md: "p" });
  assert.equal((getBlock(s, { section: 0, block: 1 }) as { md: string }).md, "old", "the original is not changed");
});

test("the refresher can be edited, and an empty title keeps the old one", () => {
  const out = editBlock(sheet(), { section: -1, block: 0 }, { title: "  ", md: "new r" });
  assert.deepEqual(getBlock(out, { section: -1, block: 0 }), { type: "box", box_type: "formula", title: "r", md: "new r", hand_edited: true });
});

test("empty text or a missing block is refused", () => {
  assert.throws(() => editBlock(sheet(), { section: 0, block: 1 }, { md: "  " }));
  assert.throws(() => editBlock(sheet(), { section: 3, block: 0 }, { md: "x" }));
});

test("an interactive block is edited as HTML and keeps its other fields", () => {
  const s: Sheet = { title: "t", sections: [{ topic: "a", title_he: "א", blocks: [{ type: "widget", title: "w", html: "<b>old</b>", hint: "h", session: "recitation-4", tag: "recitation" }] }] };
  const out = editBlock(s, { section: 0, block: 0 }, { title: "", md: "<b>new</b>" });
  assert.deepEqual(getBlock(out, { section: 0, block: 0 }), { type: "widget", title: "w", html: "<b>new</b>", hint: "h", session: "recitation-4", tag: "recitation", hand_edited: true });
});
