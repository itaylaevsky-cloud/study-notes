import { test } from "node:test";
import assert from "node:assert/strict";
import { afterStage, checkRoadmap, currentStage, dayOf, jumpQuestions, stageCards, stageQuestions, stars, streak, unlocked, week, type Roadmap } from "../src/lib/roadmap";
import { EMPTY, applyLesson } from "../src/lib/localProgress";
import { seeded, type Question } from "../src/lib/quiz";
import type { Sheet } from "../src/lib/types";

const R: Roadmap = {
  units: [
    { title: "A", stages: [{ key: "a1", title: "1", concepts: ["x"] }, { key: "a2", title: "2", concepts: ["y"] }] },
    { title: "B", stages: [{ key: "b1", title: "3", concepts: ["z"] }] },
  ],
};

test("unlocked: passed stages and the first one not passed", () => {
  assert.deepEqual([...unlocked(R, new Set())], ["a1"]);
  assert.deepEqual([...unlocked(R, new Set(["a1"]))].sort(), ["a1", "a2"]);
  assert.deepEqual([...unlocked(R, new Set(["a1", "a2"]))].sort(), ["a1", "a2", "b1"]);
});

test("unlocked: units added before work already done keep it open, and the start is open too", () => {
  // A student passed a2 (a unit later moved after new units): the first stage, a2 itself and the stage after it are open.
  assert.deepEqual([...unlocked(R, new Set(["a2"]))].sort(), ["a1", "a2", "b1"]);
  // Passed only b1 (the last stage): b1 and the first stage are open, a2 stays locked.
  assert.deepEqual([...unlocked(R, new Set(["b1"]))].sort(), ["a1", "b1"]);
});

test("currentStage: continues after the furthest passed stage", () => {
  assert.equal(currentStage(R, new Set()), "a1");
  assert.equal(currentStage(R, new Set(["a1"])), "a2");
  assert.equal(currentStage(R, new Set(["a2"])), "b1");
  assert.equal(currentStage(R, new Set(["b1"])), "a1");
  assert.equal(currentStage(R, new Set(["a1", "a2", "b1"])), undefined);
});

test("streak counts days in a row and survives until the end of today", () => {
  assert.equal(streak(["2026-12-12", "2026-12-13", "2026-12-14"], "2026-12-14"), 3);
  assert.equal(streak(["2026-12-12", "2026-12-13"], "2026-12-14"), 2);
  assert.equal(streak(["2026-12-11", "2026-12-13"], "2026-12-15"), 0);
  assert.equal(streak(["2026-02-28", "2026-03-01"], "2026-03-01"), 2);
  assert.equal(streak([], "2026-12-14"), 0);
  const w = week(["2026-12-14"], "2026-12-14");
  assert.equal(w.length, 7);
  assert.deepEqual(w[6], { day: "2026-12-14", done: true });
  assert.equal(w[0].day, "2026-12-08");
  assert.equal(dayOf(new Date(2026, 0, 5, 23, 59)), "2026-01-05");
});

test("stage cards take blocks of the stage concepts, with unkeyed blocks joining the next keyed one", () => {
  const sheet: Sheet = {
    title: "t",
    sections: [
      {
        topic: "s",
        title_he: "ס",
        blocks: [
          { type: "prose", md: "intro" },
          { type: "box", box_type: "concept", title: "x def", md: "", concept_key: "x" },
          { type: "box", box_type: "intuition", title: "why", md: "" },
          { type: "box", box_type: "formula", title: "y", md: "", concept_key: "y" },
          { type: "prose", md: "closing" },
        ],
      },
    ],
  };
  assert.deepEqual(stageCards(sheet, ["x"]).map((c) => (c.block.type === "prose" ? c.block.md : c.block.type === "box" ? c.block.title : "")), ["intro", "x def"]);
  assert.deepEqual(stageCards(sheet, ["y"]).map((c) => (c.block.type === "prose" ? c.block.md : c.block.type === "box" ? c.block.title : "")), ["why", "y", "closing"]);
});

const q = (id: string, concept: string, kind: "mcq" | "open" = "mcq"): Question => ({
  id, session_id: null, concept_key: concept, kind, in_session_test: true, difficulty: 2, question_md: id,
  options: kind === "mcq" ? ["a", "b", "c", "d"] : null, correct_index: kind === "mcq" ? 0 : null, answer_md: null, explanation_md: null,
});

test("stage quiz covers every concept before repeating, ends with one open question", () => {
  const pool = [q("x1", "x"), q("x2", "x"), q("x3", "x"), q("y1", "y"), q("o", "y", "open"), q("z1", "z")];
  const picked = stageQuestions(pool, ["x", "y"], seeded("s"), 4);
  assert.equal(picked.length, 4);
  assert.deepEqual(new Set(picked.slice(0, 2).map((p) => p.concept_key)), new Set(["x", "y"]));
  assert.equal(picked[3].id, "o");
  assert.ok(!picked.some((p) => p.concept_key === "z"));
});

test("jump-only questions stay out of stage quizzes and come first in jump tests", () => {
  const heavy = (id: string, concept: string): Question => ({ ...q(id, concept), difficulty: 4 });
  const pool = [q("x1", "x"), q("x2", "x"), heavy("xh", "x"), q("y1", "y"), heavy("yh", "y")];
  for (const seed of ["a", "b", "c"]) assert.ok(!stageQuestions(pool, ["x", "y"], seeded(seed), 7).some((p) => p.difficulty === 4));
  const jump = jumpQuestions(pool, ["x", "y"], seeded("j"), 3);
  assert.equal(jump.length, 3);
  assert.deepEqual(new Set(jump.filter((p) => p.difficulty === 4).map((p) => p.id)), new Set(["xh", "yh"]));
});

test("a lesson adds XP, the day, and the best stars of a passed stage", () => {
  const right = { question_id: "1", concept_key: "x", correct: true };
  const wrong = { ...right, correct: false };
  const a = applyLesson(EMPTY, [right, right, wrong], "a1", "2026-12-14", "t");
  assert.equal(a.outcome.passed, true);
  assert.equal(a.outcome.xp, 25);
  assert.equal(a.outcome.streak, 1);
  assert.equal(a.outcome.firstToday, true);
  assert.equal(a.next.stages?.a1.stars, 1);
  const b = applyLesson(a.next, [wrong, wrong], "a1", "2026-12-14", "t");
  assert.equal(b.outcome.passed, false);
  assert.equal(b.outcome.firstToday, false);
  assert.equal(b.next.stages?.a1.best, 67);
  assert.equal(b.next.xp, 30);
  const c = applyLesson(b.next, [right], null, "2026-12-15", "t");
  assert.equal(c.outcome.streak, 2);
  assert.equal(stars(95), 3);
  assert.equal(stars(40), 0);
});

test("checkRoadmap refuses unknown concepts and duplicate keys", () => {
  const known = new Set(["x", "y", "z"]);
  assert.equal(checkRoadmap(R, known), null);
  assert.match(checkRoadmap(R, new Set(["x"])) ?? "", /unknown concept/);
  assert.match(checkRoadmap({ units: [{ title: "A", stages: [R.units[0].stages[0], R.units[0].stages[0]] }] }, known) ?? "", /duplicate/);
  assert.equal(checkRoadmap({}, known), "no units");
});

test("jump: skips the unpassed stages before the unit, and passes them only with every answer right", async () => {
  const { jumpTarget } = await import("../src/lib/roadmap");
  assert.equal(jumpTarget(R, 0, new Set()), null);
  const t = jumpTarget(R, 1, new Set(["a1"]));
  assert.deepEqual(t?.skip.map((s) => s.key), ["a2"]);
  assert.deepEqual(t?.concepts, ["y"]);
  assert.equal(jumpTarget(R, 1, new Set(["a1", "a2"])), null);
  const right = { question_id: "1", concept_key: "y", correct: true };
  const ok = applyLesson(EMPTY, [right, right], null, "2026-12-14", "t", ["a1", "a2"]);
  assert.equal(ok.outcome.passed, true);
  assert.deepEqual(Object.keys(ok.next.stages ?? {}).sort(), ["a1", "a2"]);
  assert.equal(ok.next.stages?.a1.stars, 0);
  assert.deepEqual([...unlocked(R, new Set(Object.keys(ok.next.stages ?? {})))].sort(), ["a1", "a2", "b1"]);
  const bad = applyLesson(EMPTY, [right, { ...right, correct: false }], null, "2026-12-14", "t", ["a1", "a2"]);
  assert.equal(bad.outcome.passed, false);
  assert.deepEqual(bad.next.stages, {});
  assert.match(checkRoadmap({ units: [{ title: "A", stages: [{ key: "jump-1", title: "x", concepts: ["x"] }] }] }, new Set(["x"])) ?? "", /reserved/);
});

test("Fourier's mood follows the streak", async () => {
  const { mascotState, msToMidnight, daysBetween } = await import("../src/lib/roadmap");
  const T = "2026-12-14";
  assert.deepEqual(mascotState([], T).mood, "happy");
  // Before the first practice: happy on the first day the map was opened, worried after it.
  assert.equal(mascotState([], T, T).mood, "happy");
  assert.equal(mascotState([], T, "2026-12-10").mood, "worried");
  assert.equal(mascotState(["2026-12-14"], T).gold, false);
  const g = mascotState(["2026-12-12", "2026-12-13", "2026-12-14"], T);
  assert.equal(g.mood, "happy");
  assert.equal(g.gold, true);
  assert.equal(mascotState(["2026-12-13"], T).mood, "worried");
  assert.equal(mascotState(["2026-12-12"], T).mood, "sad");
  assert.equal(mascotState(["2026-12-11"], T).mood, "sad");
  assert.equal(mascotState(["2026-12-10"], T).mood, "dead");
  assert.equal(daysBetween("2026-02-27", "2026-03-02"), 3);
  assert.equal(msToMidnight(new Date(2026, 11, 14, 23, 0, 0)), 3600000);
});

test("evening streak reminder: at risk, just broke, or nothing", async () => {
  const { reminderFor, cleanReport, israelDay } = await import("../src/lib/streakReminder");
  const T = "2026-12-14";
  assert.match(reminderFor({ last_day: "2026-12-13", streak: 4 }, T)?.body ?? "", /4 ימים/);
  assert.equal(reminderFor({ last_day: "2026-12-13", streak: 4, reminded_day: T }, T), null);
  assert.equal(reminderFor({ last_day: T, streak: 5 }, T), null);
  assert.match(reminderFor({ last_day: "2026-12-12", streak: 3 }, T)?.title ?? "", /עצוב/);
  assert.equal(reminderFor({ last_day: "2026-12-10", streak: 0 }, T), null);
  assert.equal(reminderFor({ last_day: null, streak: 0 }, T), null);
  assert.equal(reminderFor({ last_day: "2026-02-28", streak: 1 }, "2026-03-01")?.title, "⏰ הסטריק בסכנה!");
  assert.deepEqual(cleanReport({ last_day: "2026-12-14", streak: 3 }), { last_day: "2026-12-14", streak: 3 });
  assert.equal(cleanReport({ last_day: "yesterday", streak: 3 }), null);
  assert.equal(cleanReport({ last_day: null, streak: -1 }), null);
  assert.equal(israelDay(new Date("2026-12-14T22:30:00Z")), "2026-12-15");
});

test("afterStage: the next open stage, and whether the unit is finished", () => {
  assert.deepEqual(afterStage(R, "a1", new Set(["a1"])), { unit: 0, unitDone: false, next: { stage: R.units[0].stages[1], unit: 0 } });
  assert.deepEqual(afterStage(R, "a2", new Set(["a1", "a2"])), { unit: 0, unitDone: true, next: { stage: R.units[1].stages[0], unit: 1 } });
  // Stages already passed on the way are stepped over; a stage left behind comes last.
  assert.equal(afterStage(R, "a1", new Set(["a1", "a2"]))?.next?.stage.key, "b1");
  assert.equal(afterStage(R, "b1", new Set(["a1", "b1"]))?.next?.stage.key, "a2");
  assert.deepEqual(afterStage(R, "b1", new Set(["a1", "a2", "b1"])), { unit: 1, unitDone: true, next: null });
  assert.equal(afterStage(R, "nope", new Set()), null);
});

test("applyLesson: newStage only the first time a stage is passed", () => {
  const ok = [{ question_id: "q", concept_key: "x", correct: true }];
  const first = applyLesson(EMPTY, ok, "a1", "2026-12-21", "2026-12-21T10:00:00Z");
  assert.equal(first.outcome.newStage, true);
  assert.equal(applyLesson(first.next, ok, "a1", "2026-12-21", "2026-12-21T11:00:00Z").outcome.newStage, false);
  assert.equal(applyLesson(EMPTY, [{ ...ok[0], correct: false }], "a1", "2026-12-21", "2026-12-21T10:00:00Z").outcome.newStage, false);
});
