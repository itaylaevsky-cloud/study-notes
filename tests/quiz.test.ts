import { test } from "node:test";
import assert from "node:assert/strict";
import { canSkip, optionOrder, percent, pickReview, pickTopics, type Question } from "../src/lib/quiz";

// A repeatable "random" so the tests always pick the same way.
function seeded(seed = 1) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

const q = (id: string, session: string, concept: string): Question => ({
  id,
  session_id: session,
  concept_key: concept,
  kind: "mcq",
  in_session_test: true,
  difficulty: 2,
  question_md: id,
  options: ["a", "b", "c", "d"],
  correct_index: 0,
  answer_md: null,
  explanation_md: "x",
});

const bank = [
  ...Array.from({ length: 15 }, (_, i) => q(`new${i}`, "s5", i < 5 ? "weak" : "ok")),
  ...Array.from({ length: 15 }, (_, i) => q(`old${i}`, "s4", "old")),
];

test("a review test has 10 different questions, about 70% recent and 30% older", () => {
  const picked = pickReview(bank, {}, ["s5"], 10, seeded(7));
  assert.equal(picked.length, 10);
  assert.equal(new Set(picked.map((p) => p.id)).size, 10);
  assert.equal(picked.filter((p) => p.session_id === "s5").length, 7);
  assert.equal(picked.filter((p) => p.session_id === "s4").length, 3);
});

test("weak concepts come up more often", () => {
  let weak = 0;
  let strong = 0;
  for (let seed = 1; seed <= 300; seed++) {
    const picked = pickReview(bank, { weak: 0.1, ok: 0.9 }, ["s5"], 4, seeded(seed));
    weak += picked.filter((p) => p.concept_key === "weak").length;
    strong += picked.filter((p) => p.concept_key === "ok").length;
  }
  // 5 weak questions vs 10 strong ones, but weak weight 2.8 vs 1.2: weak should be picked more per question.
  assert.ok(weak / 5 > (strong / 10) * 1.5, `weak ${weak}, strong ${strong}`);
});

test("a small bank gives what it has, and older questions fill in for missing recent ones", () => {
  assert.equal(pickReview(bank.slice(0, 3), {}, ["s5"], 10, seeded(2)).length, 3);
  const mostlyOld = [...bank.slice(0, 2), ...bank.slice(15)];
  const picked = pickReview(mostlyOld, {}, ["s5"], 10, seeded(3));
  assert.equal(picked.length, 10);
  assert.equal(picked.filter((p) => p.session_id === "s5").length, 2);
});

test("option order is a shuffle of all the options", () => {
  const order = optionOrder(4, seeded(5));
  assert.deepEqual([...order].sort(), [0, 1, 2, 3]);
});

test("percent", () => {
  assert.equal(percent([]), 0);
  assert.equal(
    percent([
      { question_id: "a", concept_key: null, correct: true },
      { question_id: "b", concept_key: null, correct: false },
      { question_id: "c", concept_key: null, correct: true },
    ]),
    67,
  );
});

test("mastery counts only tested concepts", async () => {
  const { mastery, scoreTone } = await import("../src/lib/quiz");
  assert.equal(mastery([], 10), null);
  assert.deepEqual(mastery([0.5, 1, 0.3], 10), { percent: 60, tested: 3, total: 10 });
  assert.deepEqual(mastery([0.8], 0), { percent: 80, tested: 1, total: 1 });
  assert.equal(scoreTone(70), "good");
  assert.equal(scoreTone(69), "mid");
  assert.equal(scoreTone(49), "bad");
});

test("seeded shuffle is repeatable", async () => {
  const { seeded, optionOrder } = await import("../src/lib/quiz");
  assert.deepEqual(optionOrder(4, seeded("abc")), optionOrder(4, seeded("abc")));
  const r = seeded("x");
  for (let k = 0; k < 100; k++) {
    const v = r();
    assert.ok(v >= 0 && v < 1);
  }
});

test("match questions: right only when every item is on its own target; targets may repeat", async () => {
  const { matchCorrect, matchTargets, isClosed } = await import("../src/lib/quiz");
  const pairs = [
    { item: "a", target: "דיריכלה" },
    { item: "b", target: "פרסבל" },
    { item: "c", target: "שניהם" },
    { item: "d", target: "פרסבל" },
  ];
  assert.deepEqual(matchTargets(pairs), ["דיריכלה", "פרסבל", "שניהם"]);
  assert.equal(matchCorrect(pairs, ["דיריכלה", "פרסבל", "שניהם", "פרסבל"]), true);
  assert.equal(matchCorrect(pairs, ["דיריכלה", "פרסבל", "שניהם", "שניהם"]), false);
  assert.equal(matchCorrect(pairs, ["דיריכלה", "פרסבל", "שניהם", null]), false);
  assert.equal(isClosed({ kind: "tf" }), true);
  assert.equal(isClosed({ kind: "match" }), true);
  assert.equal(isClosed({ kind: "open" }), false);
});

test("only a calculation question may be skipped, and never the last one left to count", () => {
  assert.equal(canSkip({ calc: true }, 7, 0), true);
  assert.equal(canSkip({ calc: false }, 7, 0), false);
  assert.equal(canSkip({}, 7, 0), false);
  assert.equal(canSkip({ calc: true }, 7, 5), true);
  assert.equal(canSkip({ calc: true }, 7, 6), false);
  assert.equal(canSkip({ calc: true }, 1, 0), false);
});

test("questions by topic are shared evenly between the topics, without repeats or jump questions", () => {
  const topics = [...bank, ...Array.from({ length: 2 }, (_, i) => q(`tiny${i}`, "s3", "tiny")), { ...q("jump", "s3", "tiny"), difficulty: 4 }];
  const picked = pickTopics(topics, {}, 12, seeded(3));
  assert.equal(picked.length, 12);
  assert.equal(new Set(picked.map((p) => p.id)).size, 12);
  assert.equal(picked.filter((p) => p.session_id === "s3").length, 2);
  assert.equal(picked.filter((p) => p.session_id === "s4").length, 5);
  assert.equal(picked.filter((p) => p.session_id === "s5").length, 5);
  assert.ok(!picked.some((p) => p.id === "jump"));
});

test("asking for more questions than there are gives each question once", () => {
  assert.equal(pickTopics(bank, {}, 100, seeded(3)).length, bank.length);
});
