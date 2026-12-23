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

import { cleanCode, cleanEmail, hashCode, isUniversityEmail, makeCode, waitBeforeSend } from "../src/lib/emailCode";

test("email codes: six digits, clean input, hash tied to email, send limits", async () => {
  for (let i = 0; i < 50; i++) assert.match(makeCode(), /^\d{6}$/);
  assert.equal(cleanCode(" 12 34-56 "), "123456");
  assert.equal(cleanCode("12345"), null);
  assert.equal(cleanEmail(" Yohaim@TAUEX.tau.ac.il "), "yohaim@tauex.tau.ac.il");
  assert.equal(cleanEmail("no-at-sign"), null);
  for (const e of ["a@mail.tau.ac.il", "a@tauex.tau.ac.il", "a@tau.ac.il"]) assert.ok(isUniversityEmail(e), e);
  for (const e of ["a@gmail.com", "a@eviltau.ac.il", "a@tau.ac.il.evil.com"]) assert.ok(!isUniversityEmail(e), e);
  const a = await hashCode("a@x.il", "123456", "s");
  assert.equal(a, await hashCode("a@x.il", "123456", "s"));
  assert.notEqual(a, await hashCode("b@x.il", "123456", "s"));
  assert.notEqual(a, await hashCode("a@x.il", "123456", "t"));
  const now = Date.parse("2026-12-18T10:00:00Z");
  assert.equal(waitBeforeSend(null, now), 0);
  assert.equal(waitBeforeSend({ sent_at: "2026-12-18T09:59:30Z", hour_start: "2026-12-18T09:30:00Z", sent_in_hour: 1 }, now), 30);
  assert.equal(waitBeforeSend({ sent_at: "2026-12-18T09:58:00Z", hour_start: "2026-12-18T09:30:00Z", sent_in_hour: 5 }, now), 1800);
  assert.equal(waitBeforeSend({ sent_at: "2026-12-18T09:58:00Z", hour_start: "2026-12-18T08:30:00Z", sent_in_hour: 5 }, now), 0);
});
