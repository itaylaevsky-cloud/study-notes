import { test } from "node:test";
import assert from "node:assert/strict";
import { checkPackage, extractJson } from "../src/lib/pkg";

const good = () => ({
  rules_version: 1,
  made_by: "gemini",
  course: { slug: "tachan", name_he: "תכן" },
  session: { kind: "recitation", number: 6, title: "Testbench & threads", date: "2026-12-17" },
  concepts: [{ key: "mailbox", topic: "Threads", title: "תיבת דואר", box_type: "concept", body_md: "..." }],
  cheat_sheet_append: { glossary: [], sections: [{ topic: "Threads", title_he: "חוטים", blocks: [] }] },
  questions: [
    { kind: "mcq", question_md: "?", options: ["a", "b", "c", "d"], correct_index: 2, explanation_md: "x", concept_key: "mailbox" },
    { kind: "mcq", question_md: "?", options: ["a", "b", "c", "d"], correct_index: 0, explanation_md: "x", concept_key: "mailbox" },
    { kind: "mcq", question_md: "?", options: ["a", "b", "c", "d"], correct_index: 1, explanation_md: "x", concept_key: "mailbox" },
    { kind: "open", question_md: "?", answer_md: "step by step", concept_key: "mailbox" },
  ],
});

test("a good package passes and is summarised", () => {
  const r = checkPackage(good(), 1);
  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.equal(r.summary.mcq, 3);
  assert.equal(r.summary.open, 1);
  assert.equal(r.summary.sheet, "append");
  assert.equal(r.summary.sections, 1);
  assert.match(r.summary.session, /תרגול 6/);
  assert.deepEqual(r.warnings, []);
});

test("an old rules version is refused", () => {
  const r = checkPackage(good(), 2);
  assert.equal(r.ok, false);
  if (r.ok) return;
  assert.match(r.errors.join(" "), /גרסת הכללים/);
});

test("a multiple-choice question needs 4 options and an index 0 to 3", () => {
  const p = good();
  p.questions[0].options = ["a", "b", "c"];
  p.questions[1].correct_index = 4;
  const r = checkPackage(p, 1);
  assert.equal(r.ok, false);
  if (r.ok) return;
  assert.equal(r.errors.length, 2);
});

test("an open question needs a worked answer", () => {
  const p = good();
  delete (p.questions[3] as Record<string, unknown>).answer_md;
  const r = checkPackage(p, 1);
  assert.equal(r.ok, false);
});

test("a package without any cheat sheet is refused", () => {
  const p = good() as Record<string, unknown>;
  delete p.cheat_sheet_append;
  const r = checkPackage(p, 1);
  assert.equal(r.ok, false);
});

test("long dashes and few multiple-choice questions are warnings, not errors", () => {
  const p = good();
  p.session.title = "Threads — part 1";
  p.questions = [p.questions[3], p.questions[3], p.questions[0]];
  const r = checkPackage(p, 1);
  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.equal(r.warnings.length, 2);
});

test("extractJson finds the object inside fences or extra text", () => {
  assert.deepEqual(extractJson('Here you go:\n```json\n{"a": 1}\n```\nDone'), { a: 1 });
  assert.deepEqual(extractJson('  {"b": [1, 2]} '), { b: [1, 2] });
  assert.throws(() => extractJson("no json here"), /לא נמצא/);
  assert.throws(() => extractJson("{bad json}"), /לא תקין/);
});

test("interactive blocks are counted, and unsafe or empty ones refused", () => {
  const p = good() as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
  p.cheat_sheet_append.sections[0].blocks = [
    { type: "widget", title: "fork", html: "<button>go</button><script>1</script>" },
  ];
  const ok = checkPackage(p, 1);
  assert.equal(ok.ok, true);
  if (ok.ok) assert.equal(ok.summary.widgets, 1);
  p.cheat_sheet_append.sections[0].blocks.push({ type: "widget", title: "bad", html: '<script src="https://evil.example/x.js"></script>' });
  p.cheat_sheet_append.sections[0].blocks.push({ type: "widget", title: "empty", html: "" });
  const bad = checkPackage(p, 1);
  assert.equal(bad.ok, false);
  if (!bad.ok) assert.equal(bad.errors.length, 2);
});

test("figure blocks need a uuid and a caption, and are counted", () => {
  const p = good();
  p.cheat_sheet_append.sections[0].blocks = [
    { type: "figure", figure_id: "0b6f6a4e-3c1d-4e0a-9a51-2f4b8d1c7e90", caption: "מעגל משוב" },
  ] as never[];
  const r = checkPackage(p, 1);
  assert.equal(r.ok, true);
  if (r.ok) assert.equal(r.summary.figures, 1);

  const bad = good();
  bad.cheat_sheet_append.sections[0].blocks = [{ type: "figure", figure_id: "fig-1", caption: "" }] as never[];
  const r2 = checkPackage(bad, 1);
  assert.equal(r2.ok, false);
  if (!r2.ok) assert.equal(r2.errors.length, 2);
});

test("true/false and matching questions are checked", async () => {
  const { checkPackage } = await import("../src/lib/pkg");
  const base = {
    rules_version: 3,
    made_by: "claude",
    course: { slug: "c", name_he: "ק" },
    session: { kind: "recitation", number: 1, title: "t" },
    concepts: [],
    cheat_sheet: { sections: [] },
  };
  const tf = { kind: "tf", question_md: "q", options: ["כן", "לא"], correct_index: 1, explanation_md: "e" };
  const match = { kind: "match", question_md: "q", pairs: [{ item: "a", target: "x" }, { item: "b", target: "y" }, { item: "c", target: "x" }], explanation_md: "e" };
  assert.equal(checkPackage({ ...base, questions: [tf, match] }, 3).ok, true);
  const bad = checkPackage({ ...base, questions: [{ ...tf, options: ["a", "b", "c"] }, { ...match, pairs: match.pairs.slice(0, 2) }, { ...match, pairs: [{ item: "a", target: "x" }, { item: "b", target: "x" }, { item: "c", target: "x" }] }] }, 3);
  assert.equal(bad.ok, false);
  if (!bad.ok) assert.equal(bad.errors.length, 3);
});

test("calc marks a calculation question, only on questions the app grades", () => {
  const p = good() as ReturnType<typeof good> & { questions: Record<string, unknown>[] };
  p.questions[0].calc = true;
  assert.equal(checkPackage(p, 1).ok, true);
  p.questions[1].calc = "yes";
  p.questions[3].calc = true;
  const r = checkPackage(p, 1);
  assert.equal(r.ok, false);
  if (r.ok) return;
  assert.equal(r.errors.length, 2);
});
