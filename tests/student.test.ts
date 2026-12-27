import { test } from "node:test";
import assert from "node:assert/strict";
import { blockedForStudents, otherCourse, shopEnabled } from "../src/lib/mode";
import { tabOf } from "../src/components/StudentShell";
import { tabsFor } from "../src/lib/tabs";
import { EMPTY, applyAnswers } from "../src/lib/localProgress";

test("student mode blocks owner tools only", () => {
  for (const p of ["/import", "/api/import", "/api/rules", "/api/context/x", "/api/attempt", "/api/push", "/api/backup/export", "/api/fig/upload", "/api/sheet/x/restore", "/c/x/versions", "/c/x/topics"]) {
    assert.equal(blockedForStudents(p), true, p);
  }
  for (const p of ["/c/x", "/c/x/sheet", "/c/x/test", "/c/x/pdf", "/s/abc", "/api/pdf/x", "/api/pdf/x/file", "/api/fig/abc", "/settings", "/login", "/api/login", "/api/cron/daily", "/api/streak-push", "/api/sheet/x/edit", "/staff", "/api/feedback", "/api/progress"]) {
    assert.equal(blockedForStudents(p), false, p);
  }
});

test("student mode keeps to its one course", () => {
  assert.equal(otherCourse("/c/harmonic/sheet", "harmonic"), false);
  assert.equal(otherCourse("/c/analog-circuits", "harmonic"), true);
  assert.equal(otherCourse("/api/pdf/other/file", "harmonic"), true);
  assert.equal(otherCourse("/s/123", "harmonic"), false);
  assert.equal(otherCourse("/settings", "harmonic"), false);
});

test("device progress moves strength 30% toward the result, like record_attempt", () => {
  const p1 = applyAnswers(
    EMPTY,
    [
      { question_id: "a", concept_key: "inner-product", correct: true },
      { question_id: "b", concept_key: "norm", correct: false },
      { question_id: "c", concept_key: null, correct: true },
    ],
    "review",
    "2026-12-13T10:00:00Z",
  );
  assert.equal(p1.strength["inner-product"], 0.65);
  assert.equal(p1.strength["norm"], 0.35);
  assert.equal(Object.keys(p1.strength).length, 2);
  assert.equal(p1.attempts.length, 1);
  assert.equal(p1.attempts[0].score, 0.667);
  const p2 = applyAnswers(p1, [{ question_id: "a", concept_key: "norm", correct: true }], "session", "x");
  assert.equal(p2.strength["norm"], 0.545);
  assert.equal(p1.strength["norm"], 0.35, "does not change the old object");
});

test("device progress keeps the last 30 tests", () => {
  let p = EMPTY;
  for (let i = 0; i < 35; i++) p = applyAnswers(p, [{ question_id: "a", concept_key: "k", correct: true }], "review", String(i));
  assert.equal(p.attempts.length, 30);
  assert.equal(p.attempts[0].at, "5");
});

test("the tab bar has the shop only where the shop is on", () => {
  assert.deepEqual(tabsFor("c", false).map((t) => t.key), ["map", "sheet", "leagues", "settings"]);
  assert.deepEqual(tabsFor("c", true).map((t) => t.key), ["map", "sheet", "shop", "leagues", "settings"]);
  assert.equal(tabOf("/c/c/shop", "c"), "shop");
  assert.equal(tabOf("/c/c/learn/x", "c"), null);
});

test("the shop is on for the live and staging course, and SHOP_COURSES can turn it off", () => {
  const old = { ...process.env };
  try {
    delete process.env.STUDENT_COURSE;
    delete process.env.SHOP_COURSES;
    assert.equal(shopEnabled("h"), false, "owner's app");
    process.env.STUDENT_COURSE = "h";
    assert.equal(shopEnabled("h"), true);
    assert.equal(shopEnabled("h-next"), true);
    assert.equal(shopEnabled("other"), false);
    process.env.SHOP_COURSES = "none";
    assert.equal(shopEnabled("h"), false);
  } finally {
    process.env = old;
  }
});
