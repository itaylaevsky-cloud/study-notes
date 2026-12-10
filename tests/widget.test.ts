import { test } from "node:test";
import assert from "node:assert/strict";
import { widgetDoc, widgetProblem } from "../src/lib/widget";

test("the block page has no network and reports its height", () => {
  const doc = widgetDoc("<p>hi</p>");
  assert.match(doc, /default-src 'none'/);
  assert.match(doc, /connect-src 'none'/);
  assert.match(doc, /studyWidgetHeight/);
  assert.match(doc, /<p>hi<\/p>/);
  assert.match(doc, /dir="rtl"/);
});

test("problems", () => {
  assert.equal(widgetProblem("<div>ok</div><script>let a=1</script>"), null);
  assert.match(widgetProblem("")!, /חסר/);
  assert.match(widgetProblem("x".repeat(50_000))!, /גדול/);
  assert.match(widgetProblem("<iframe></iframe>")!, /iframe/);
  assert.match(widgetProblem('<img src="https://a.b/c.png">')!, /מבחוץ/);
  assert.match(widgetProblem('<script src="//cdn.x/y.js"></script>')!, /מבחוץ/);
});
