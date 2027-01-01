import { test } from "node:test";
import assert from "node:assert/strict";
import { findVisuals, topicColor, visualKey } from "../src/lib/topics";
import type { Sheet } from "../src/lib/types";

const sheet: Sheet = {
  title: "x",
  sections: [
    {
      topic: "a",
      title_he: "א",
      blocks: [
        { type: "prose", md: "טקסט" },
        { type: "figure", figure_id: "f1", caption: "איור" },
        { type: "widget", title: "רכיב", html: "<b>1</b>" },
      ],
    },
  ],
};

test("visuals are found by figure id or widget title, once each", () => {
  const v = findVisuals(sheet, [{ figure_id: "f1" }, { widget: "רכיב" }, { widget: "רכיב" }, null, undefined]);
  assert.deepEqual(Object.keys(v).sort(), ["f:f1", "w:רכיב"]);
  assert.equal(v[visualKey({ figure_id: "f1" })].type, "figure");
});

test("a visual that left the sheet, or a course with no sheet, gives nothing", () => {
  assert.deepEqual(findVisuals(sheet, [{ figure_id: "gone" }]), {});
  assert.deepEqual(findVisuals(null, [{ figure_id: "f1" }]), {});
});

test("18 topics in a row all get different colours, and then they repeat", () => {
  assert.equal(new Set(Array.from({ length: 18 }, (_, i) => topicColor(i))).size, 18);
  assert.equal(topicColor(18), topicColor(0));
});
