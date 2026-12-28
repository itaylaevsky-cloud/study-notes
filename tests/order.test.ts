import { test } from "node:test";
import assert from "node:assert/strict";
import { buildHistory, closestOrder, historyWeight, isClosed, orderCorrect, orderSlots, pickTopics, seeded, type Question } from "../src/lib/quiz";
import { orderProblem } from "../src/lib/pkg";

test("an order answer is right only when it equals an accepted order", () => {
  const orders = [
    [0, 2, 3],
    [1, 2, 3],
  ];
  assert.equal(orderSlots(orders), 3);
  assert.equal(orderCorrect(orders, [0, 2, 3]), true);
  assert.equal(orderCorrect(orders, [1, 2, 3]), true);
  assert.equal(orderCorrect(orders, [2, 0, 3]), false);
  assert.equal(orderCorrect(orders, [0, 2, null]), false);
  assert.equal(orderCorrect([], [0]), false);
  assert.equal(isClosed({ kind: "order" }), true);
});

test("the closest accepted order is the one with most slots in place", () => {
  assert.deepEqual(
    closestOrder(
      [
        [0, 2, 3],
        [1, 2, 3],
      ],
      [1, 3, 2],
    ),
    [1, 2, 3],
  );
});

test("order questions are checked: bank size, same lengths, distinct indices", () => {
  assert.equal(orderProblem(["a", "b", "c", "d"], [[0, 1, 2]]), null);
  assert.equal(orderProblem(["a", "b", "c", "d"], [[0, 1], [2, 3]]), null);
  assert.ok(orderProblem(["a", "b"], [[0, 1]]));
  assert.ok(orderProblem(["a", "b", "c"], [[0, 0, 1]]));
  assert.ok(orderProblem(["a", "b", "c"], [[0, 1, 5]]));
  assert.ok(orderProblem(["a", "b", "c", "d"], [[0, 1, 2], [0, 1]]));
  assert.ok(orderProblem(["a", "a", "c"], [[0, 1]]));
});

test("history: newest answer decides, never seen and last wrong weigh more", () => {
  const h = buildHistory([
    { answers: [{ question_id: "a", correct: false }, { question_id: "b", correct: true }] },
    { answers: [{ question_id: "a", correct: true }] },
  ]);
  assert.deepEqual(h.a, { seen: 2, lastWrong: true });
  assert.deepEqual(h.b, { seen: 1, lastWrong: false });
  assert.equal(historyWeight("a", h), 2.5);
  assert.equal(historyWeight("b", h), 1);
  assert.equal(historyWeight("c", h), 2);
  assert.equal(historyWeight("c", undefined), 1);
});

test("pickTopics asks unseen and wrong questions more often", () => {
  const q = (id: string): Question => ({ id, session_id: "s", concept_key: "k", kind: "mcq", in_session_test: true, difficulty: 2, question_md: id, options: ["1", "2", "3", "4"], correct_index: 0, answer_md: null, explanation_md: null });
  const pool = [q("seen"), q("wrong"), q("new")];
  const history = { seen: { seen: 3, lastWrong: false }, wrong: { seen: 1, lastWrong: true } };
  const first: Record<string, number> = { seen: 0, wrong: 0, new: 0 };
  const rand = seeded("weights");
  for (let i = 0; i < 3000; i++) {
    const [one] = pickTopics(pool, {}, 1, rand, history);
    first[one.id]++;
  }
  assert.ok(first.wrong > first.seen * 2, JSON.stringify(first));
  assert.ok(first.new > first.seen * 1.6, JSON.stringify(first));
});
