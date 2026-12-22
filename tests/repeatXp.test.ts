import test from "node:test";
import assert from "node:assert/strict";
import { applyLesson, EMPTY, type Progress } from "../src/lib/localProgress";
import { mergeProgress } from "../src/lib/cloudProgress";

const DAY = "2026-12-22";
const AT = `${DAY}T10:00:00.000Z`;
const answers = (right: number, total = 7) => Array.from({ length: total }, (_, i) => ({ question_id: `q${i}`, concept_key: "c", correct: i < right }));
const play = (p: Progress, right: number, stage: string | null, jump?: string[], day = DAY) => applyLesson(p, answers(right), stage, day, AT, jump);

test("a new stage pays in full, repeating it pays 10", () => {
  const first = play(EMPTY, 7, "s1");
  assert.equal(first.outcome.xp, 75);
  assert.equal(first.outcome.small, null);
  let p = first.next;
  for (let i = 0; i < 5; i++) {
    const again = play(p, 7, "s1");
    assert.equal(again.outcome.xp, 10);
    assert.equal(again.outcome.small, "repeat");
    p = again.next;
  }
  assert.equal(p.xp, 125);
  assert.equal(p.xpDays?.[DAY], 125);
  assert.equal(play(p, 7, "s2").outcome.xp, 75, "the next stage pays in full");
});

test("each new star of a repeated stage pays once", () => {
  const one = play(EMPTY, 4, "s1");
  assert.deepEqual([one.outcome.stars, one.outcome.xp], [1, 45]);
  const three = play(one.next, 7, "s1");
  assert.equal(three.outcome.xp, 50);
  const worse = play(three.next, 4, "s1");
  assert.equal(worse.outcome.xp, 10);
  assert.equal(play(worse.next, 7, "s1").outcome.xp, 10, "the stars were already won");
});

test("a failed stage pays little, and passing it later pays in full", () => {
  const bad = play(EMPTY, 3, "s1");
  assert.deepEqual([bad.outcome.xp, bad.outcome.small], [10, "failed"]);
  assert.equal(play(EMPTY, 0, "s1").outcome.xp, 5);
  assert.equal(play(bad.next, 7, "s1").outcome.xp, 75);
});

test("the daily practice pays in full once a day", () => {
  const a = play(EMPTY, 7, null);
  assert.equal(a.outcome.xp, 75);
  const b = play(a.next, 7, null);
  assert.deepEqual([b.outcome.xp, b.outcome.small], [10, "daily"]);
  assert.equal(play(b.next, 7, null, undefined, "2026-12-23").outcome.xp, 75);
  const stageFirst = play(play(EMPTY, 7, "s1").next, 7, null);
  assert.equal(stageFirst.outcome.xp, 75, "a stage today does not use it up");
  assert.equal(mergeProgress(a.next, play(EMPTY, 6, null).next).xp, 75, "two phones on one day: the better one counts");
});

test("a jump test pays in full only when passed, and so does the first real go at a jumped stage", () => {
  assert.equal(play(EMPTY, 6, null, ["s1"]).outcome.xp, 10);
  const jump = play(EMPTY, 7, null, ["s1"]);
  assert.equal(jump.outcome.xp, 75);
  const real = play(jump.next, 7, "s1");
  assert.equal(real.outcome.xp, 75);
  assert.equal(play(real.next, 7, "s1").outcome.xp, 10);
});

test("a boost does not apply to repeats", () => {
  const p: Progress = { ...play(EMPTY, 7, "s1").next, chests: { s1: { x: 3, min: 20, won: AT, opened: AT } } };
  assert.equal(play(p, 7, "s1").outcome.boost, 0);
  assert.equal(play(p, 7, "s2").outcome.boost, 150);
});
