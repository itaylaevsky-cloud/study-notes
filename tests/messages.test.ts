import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanMessage, linkUrl } from "../src/lib/messages";

test("staff messages are checked and lead to a page of the app", () => {
  assert.deepEqual(cleanMessage({ title: "  יצא   עדכון ", body: " גרסה חדשה ", link: "leagues", push: true }), { to: null, title: "יצא עדכון", body: "גרסה חדשה", link: "leagues", push: true });
  assert.deepEqual(cleanMessage({ to: "A@Mail.tau.ac.il", title: "היי", link: "evil" }), { to: "a@mail.tau.ac.il", title: "היי", body: "", link: "none", push: false });
  assert.ok("error" in cleanMessage({ title: "" }));
  assert.ok("error" in cleanMessage({ title: "x".repeat(61) }));
  assert.ok("error" in cleanMessage({ title: "ok", body: "x".repeat(301) }));
  assert.equal(linkUrl("sheet", "harmonic"), "/c/harmonic/sheet");
  assert.equal(linkUrl("none", "harmonic"), "");
});

test("box titles do not repeat the box's own name", async () => {
  const { boxTitle } = await import("../src/lib/types");
  assert.equal(boxTitle("example", "דוגמה: $$f(x)=x$$ בקטע"), "$$f(x)=x$$ בקטע");
  assert.equal(boxTitle("example", "דוגמה"), "");
  assert.equal(boxTitle("example", "תרגיל 1: משהו"), "תרגיל 1: משהו");
  assert.equal(boxTitle("formula", "דוגמה: x"), "דוגמה: x");
  assert.equal(boxTitle("concept", "מושג - הגדרה"), "הגדרה");
});
