import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanProgress, mergeProgress, sameProgress, withXpLog, xpFromLog } from "../src/lib/cloudProgress";
import { EMPTY, applyLesson, type Progress } from "../src/lib/localProgress";
import { currentStage, unlocked } from "../src/lib/roadmap";

const right = (k: string) => ({ question_id: k, concept_key: k, correct: true });
const wrong = (k: string) => ({ question_id: k, concept_key: k, correct: false });

/** One lesson on a record, with a fixed lesson id and time. */
function lesson(p: Progress, stage: string | null, day: string, at: string, id: string, ok = true): Progress {
  return applyLesson(p, [right("x"), ok ? right("y") : wrong("y")], stage, day, at, undefined, id).next;
}

test("two phones practising apart: nothing lost, nothing counted twice, in any order", () => {
  const base = lesson(EMPTY, "a1", "2026-12-18", "2026-12-18T10:00:00.000Z", "L1");
  // Both phones start from the same synced record, then each does its own lesson.
  const phoneA = lesson(base, "a2", "2026-12-19", "2026-12-19T08:00:00.000Z", "LA");
  const phoneB = lesson(base, null, "2026-12-20", "2026-12-20T09:00:00.000Z", "LB");
  const ab = mergeProgress(phoneA, phoneB);
  const ba = mergeProgress(phoneB, phoneA);
  assert.ok(sameProgress(ab, ba), "order does not matter");
  assert.equal(ab.xp, 25 * 3, "three lessons of 25 XP each, the shared one once");
  assert.deepEqual(ab.days, ["2026-12-18", "2026-12-19", "2026-12-20"]);
  assert.deepEqual(Object.keys(ab.stages ?? {}).sort(), ["a1", "a2"]);
  assert.deepEqual(ab.xpDays, { "2026-12-18": 25, "2026-12-19": 25, "2026-12-20": 25 });
  // Merging again changes nothing.
  assert.ok(sameProgress(mergeProgress(ab, phoneA), ab));
  assert.ok(sameProgress(mergeProgress(ab, ab), ab));
});

test("stages keep the best result; strength keeps the newest value", () => {
  const weak = lesson(EMPTY, "a1", "2026-12-18", "2026-12-18T10:00:00.000Z", "L1", false); // 50%, 1 star
  const strong = lesson(EMPTY, "a1", "2026-12-18", "2026-12-18T11:00:00.000Z", "L2", true); // 100%, 3 stars
  const m = mergeProgress(weak, strong);
  assert.equal(m.stages?.a1.stars, 3);
  assert.equal(m.stages?.a1.best, 100);
  // y was answered wrong at 10:00 and right at 11:00: the 11:00 value wins.
  assert.equal(m.strength.y, strong.strength.y);
  assert.ok(sameProgress(m, mergeProgress(strong, weak)));
});

test("a reset (newer generation) wins over the old record on another phone", () => {
  const old = lesson(EMPTY, "a1", "2026-12-18", "2026-12-18T10:00:00.000Z", "L1");
  const reset: Progress = { ...EMPTY, gen: 1766100000000 };
  const m = mergeProgress(old, reset);
  assert.equal(m.xp ?? 0, 0);
  assert.deepEqual(m.stages ?? {}, {});
  // After the reset, new practice on the reset phone merges normally.
  const after = lesson(reset, "a1", "2026-12-19", "2026-12-19T10:00:00.000Z", "L2");
  assert.equal(after.gen, reset.gen);
  assert.equal(mergeProgress(after, old).xp, 25);
});

test("old records (XP without a log): two phones add up, the same phone never twice", () => {
  const old: Progress = { strength: {}, attempts: [], xp: 100, xpDays: { "2026-12-17": 40, "2026-12-18": 25 } };
  const a = withXpLog(old, "phoneA");
  assert.equal(a.xp, 100);
  assert.deepEqual(a.xpDays, { "2026-12-17": 40, "2026-12-18": 25 });
  const b = withXpLog({ strength: {}, attempts: [], xp: 30 }, "phoneB");
  assert.equal(mergeProgress(a, b).xp, 130);
  assert.equal(mergeProgress(a, withXpLog(old, "phoneA")).xp, 100);
  assert.equal(xpFromLog({}).xp, 0);
});

test("cleanProgress keeps a good record and drops junk", () => {
  const p = lesson(EMPTY, "a1", "2026-12-18", "2026-12-18T10:00:00.000Z", "L1");
  const back = cleanProgress(JSON.parse(JSON.stringify(p)));
  assert.ok(back && sameProgress(back, p));
  assert.equal(cleanProgress(null), null);
  assert.equal(cleanProgress({ strength: {} }), null);
  const junk = cleanProgress({ strength: { x: 7, "bad key!": 0.5, y: 0.4 }, attempts: [{ kind: "x", score: 2, at: "now" }], xpLog: { a: ["2026-12-18", -5], b: ["yesterday", 5], c: ["2026-12-18", 10] }, days: ["2026-12-18", "nope"] });
  assert.deepEqual(junk?.strength, { y: 0.4 });
  assert.deepEqual(junk?.attempts, []);
  assert.equal(junk?.xp, 10);
  assert.deepEqual(junk?.days, ["2026-12-18"]);
});

test("after the release: convolution done, the start and the next stage are open", () => {
  const R = {
    units: [
      { title: "1", stages: [{ key: "u1-def", title: "a", concepts: ["x"] }, { key: "u1-check", title: "b", concepts: ["x"] }] },
      { title: "9", stages: [{ key: "conv-1", title: "c", concepts: ["x"] }, { key: "conv-2", title: "d", concepts: ["x"] }, { key: "conv-3", title: "e", concepts: ["x"] }] },
    ],
  };
  const passed = new Set(["conv-1"]);
  assert.deepEqual([...unlocked(R, passed)].sort(), ["conv-1", "conv-2", "u1-def"]);
  assert.equal(currentStage(R, passed), "conv-2");
});
