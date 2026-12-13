import { test } from "node:test";
import assert from "node:assert/strict";
import { rehypeMathGlue, touching } from "../src/lib/mathGlue";

const k = (v: string) => ({ type: "element", tagName: "span", properties: { className: ["katex"] }, children: [{ type: "text", value: v }] });

test("touching splits only the run with no whitespace", () => {
  assert.deepEqual(touching("רק ל-", "end"), ["רק ", "ל-"]);
  assert.deepEqual(touching("), הומוגנית", "start"), [" הומוגנית", "),"]);
  assert.deepEqual(touching(" ומקיימת", "start"), [" ומקיימת", ""]);
});

test("glues prefix and punctuation to an inline formula", () => {
  const p = { type: "element", tagName: "p", children: [{ type: "text", value: "רק ל-" }, k("v=0"), { type: "text", value: "), הומוגנית" }] };
  rehypeMathGlue()({ type: "root", children: [p] });
  assert.equal(p.children.length, 3);
  const g = p.children[1] as unknown as { properties: { className: string[] }; children: { value?: string }[] };
  assert.deepEqual(g.properties.className, ["math-glue"]);
  assert.equal(g.children[0].value, "ל-");
  assert.equal(g.children[2].value, "),");
  assert.equal((p.children[0] as { value: string }).value, "רק ");
  assert.equal((p.children[2] as { value: string }).value, " הומוגנית");
});

test("leaves formulas with spaces around them and display math alone", () => {
  const p = { type: "element", tagName: "p", children: [{ type: "text", value: "מקיימת " }, k("x"), { type: "text", value: " וגם" }] };
  const d = { type: "element", tagName: "span", properties: { className: ["katex-display"] }, children: [k("y")] };
  rehypeMathGlue()({ type: "root", children: [p, d] });
  assert.equal((p.children[1] as { properties: { className: string[] } }).properties.className[0], "katex");
  assert.equal((d.children[0] as { properties: { className: string[] } }).properties.className[0], "katex");
});
