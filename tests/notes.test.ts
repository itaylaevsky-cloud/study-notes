import { test } from "node:test";
import assert from "node:assert/strict";
import { blockKey, blockLabel, orphanNotes, parseNotes, withNote } from "../src/lib/notes";
import type { SheetBlock } from "../src/lib/types";

const box = { type: "box", box_type: "formula", title: "משפט הקונבולוציה", md: "$$c_n(f*g)=2\\pi c_n(f)c_n(g)$$" } as SheetBlock;

test("a note's key follows the block's content, not its place", () => {
  assert.equal(blockKey(box), blockKey({ ...box } as SheetBlock));
  assert.notEqual(blockKey(box), blockKey({ ...box, md: "changed" } as SheetBlock));
  assert.equal(blockLabel(box), "משפט הקונבולוציה");
  assert.equal(blockLabel({ type: "prose", md: "**שימו לב** ל-$$x$$ כאן" } as SheetBlock), "שימו לב ל-… כאן");
});

test("notes are added, highlighted, cleared, and broken storage is ignored", () => {
  let n = withNote({}, "k", { md: "לזכור!", label: "L" }, "t1");
  assert.equal(n.k.md, "לזכור!");
  n = withNote(n, "k", { mark: true, label: "L" }, "t2");
  assert.deepEqual(n.k, { md: "לזכור!", mark: true, label: "L", at: "t2" });
  n = withNote(n, "k", { md: "", label: "L" }, "t3");
  assert.equal(n.k.mark, true);
  n = withNote(n, "k", { mark: false, label: "L" }, "t4");
  assert.deepEqual(n, {});
  assert.deepEqual(parseNotes("not json"), {});
  assert.deepEqual(parseNotes(JSON.stringify({ a: { md: "x", label: "l", at: "t" }, b: { md: " " }, c: 5 })), { a: { md: "x", mark: false, label: "l", at: "t" } });
});

test("notes whose block changed are listed, highlights alone are not", () => {
  const notes = { a: { md: "on page", label: "", at: "" }, b: { md: "gone", label: "old", at: "" }, c: { md: "", mark: true, label: "", at: "" } };
  assert.deepEqual(orphanNotes(notes, new Set(["a"])).map(([k]) => k), ["b"]);
});
