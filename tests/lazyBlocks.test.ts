import assert from "node:assert/strict";
import { test } from "node:test";
import { blockHeight } from "../src/lib/lazyBlocks";
import type { SheetBlock } from "../src/lib/types";

const box = (md: string) => ({ type: "box", box_type: "concept", title: "x", md }) as SheetBlock;

test("every kind of block gets a positive height", () => {
  assert.ok(blockHeight(box("")) > 0);
  assert.ok(blockHeight({ type: "prose", md: "שורה" } as SheetBlock) > 0);
  assert.ok(blockHeight({ type: "figure", figure_id: "1", caption: "" } as SheetBlock) > 0);
  assert.ok(blockHeight({ type: "widget", title: "x", html: "<p>x</p>" } as SheetBlock) > 0);
});

test("longer text is taller, formula commands do not count as text", () => {
  assert.ok(blockHeight(box("א".repeat(400))) > blockHeight(box("א".repeat(40))));
  assert.equal(blockHeight(box("ab $$\\varepsilon\\varepsilon\\varepsilon\\varepsilon\\varepsilon$$ c")), blockHeight(box("ab c")));
});
