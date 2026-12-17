import { test } from "node:test";
import assert from "node:assert/strict";
import { buildStats, cleanProgressReport, parseRosterInput, progressReport, type ProgressReport } from "../src/lib/staff";
import type { Roadmap } from "../src/lib/roadmap";

test("a phone's report is a summary, and odd reports are cleaned", () => {
  const r = progressReport(
    { strength: { a: 0.2 }, attempts: [{ kind: "stage", score: 80, at: "x" }], stages: { "conv-1": { stars: 2, best: 80, at: "x" } }, days: ["2026-12-16", "2026-12-17"], xp: 70 },
    "2026-12-17",
  );
  assert.deepEqual(r, { stages: { "conv-1": 2 }, xp: 70, streak: 2, last_day: "2026-12-17", practice_days: 2, lessons: 1 });
  assert.equal(cleanProgressReport(null), null);
  const c = cleanProgressReport({ stages: { "conv-1": 9, "BAD KEY!": 1 }, xp: -5, streak: 2.6, last_day: "yesterday", practice_days: "3" });
  assert.deepEqual(c, { stages: { "conv-1": 3 }, xp: 0, streak: 3, last_day: null, practice_days: 0, lessons: 0 });
});

test("emails typed or pasted into the course list", () => {
  const { ok, bad } = parseRosterInput("A@Mail.tau.ac.il\nb@mail.tau.ac.il, דנה, כהן\nכהן\tנועה\tc@mail.tau.ac.il\nnot an email\na@mail.tau.ac.il\n\n");
  assert.deepEqual(ok, [
    { email: "a@mail.tau.ac.il", first_name: "", last_name: "" },
    { email: "b@mail.tau.ac.il", first_name: "דנה", last_name: "כהן" },
    { email: "c@mail.tau.ac.il", first_name: "כהן", last_name: "נועה" },
  ]);
  assert.deepEqual(bad, ["not an email"]);
});

test("staff numbers: who signed in, practised, and where they are", () => {
  const roadmap: Roadmap = { units: [{ title: "U", stages: [{ key: "s1", title: "שלב 1", concepts: [] }, { key: "s2", title: "שלב 2", concepts: [] }] }] };
  const roster = [
    { email: "a@x.il", first_name: "א", last_name: "א", role: "student" },
    { email: "b@x.il", first_name: "ב", last_name: "ב", role: "student" },
    { email: "c@x.il", first_name: "ג", last_name: "ג", role: "student" },
    { email: "t@x.il", first_name: "מ", last_name: "ת", role: "staff" },
  ];
  const logins = [
    { email: "a@x.il", name: "A", last_login: "2026-12-17T10:00:00Z", logins: 3 },
    { email: "b@x.il", name: "B", last_login: "2026-12-10T10:00:00Z", logins: 1 },
    { email: "t@x.il", name: "T", last_login: "2026-12-17T10:00:00Z", logins: 1 },
  ];
  const base = { xp: 0, streak: 0, practice_days: 1, lessons: 1 };
  const progress: (ProgressReport & { email: string })[] = [
    { email: "a@x.il", ...base, stages: { s1: 3, s2: 2 }, last_day: "2026-12-17" },
    { email: "b@x.il", ...base, stages: { s1: 1 }, last_day: "2026-12-05" },
    { email: "t@x.il", ...base, stages: { s1: 3 }, last_day: "2026-12-17" },
  ];
  const s = buildStats(roadmap, roster, logins, progress, "2026-12-17");
  assert.equal(s.roster, 3);
  assert.equal(s.signed_in, 2);
  assert.equal(s.practiced, 2);
  assert.equal(s.active_week, 1);
  assert.equal(s.today, 1);
  assert.deepEqual(s.stages.map((x) => [x.key, x.passed, x.avg_stars]), [["s1", 2, 2], ["s2", 1, 2]]);
  const row = (e: string) => s.rows.find((r) => r.email === e)!;
  assert.equal(row("a@x.il").at_stage, "סיימו הכל");
  assert.equal(row("b@x.il").at_stage, "שלב 2");
  assert.equal(row("c@x.il").at_stage, null);
  assert.equal(row("c@x.il").logins, 0);
});
