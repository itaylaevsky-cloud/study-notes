import { test } from "node:test";
import assert from "node:assert/strict";
import { buildStats, cleanDevice, cleanProgressReport, mergeProgress, parseRosterInput, progressReport, roleLabel, type DeviceReport, type ProgressReport } from "../src/lib/staff";
import type { Roadmap } from "../src/lib/roadmap";

test("a phone's report is a summary, and odd reports are cleaned", () => {
  const r = progressReport(
    { strength: { a: 0.2 }, attempts: [{ kind: "stage", score: 80, at: "x" }], stages: { "conv-1": { stars: 2, best: 80, at: "x" } }, days: ["2026-12-16", "2026-12-17"], xp: 70 },
    "2026-12-17",
  );
  assert.deepEqual(r, { stages: { "conv-1": 2 }, xp: 70, streak: 2, last_day: "2026-12-17", practice_days: 2, lessons: 1, days: ["2026-12-16", "2026-12-17"], calm: false });
  assert.equal(cleanProgressReport(null), null);
  const c = cleanProgressReport({ stages: { "conv-1": 9, "BAD KEY!": 1 }, xp: -5, streak: 2.6, last_day: "yesterday", practice_days: "3", days: ["2026-12-17", "x", "2026-12-17", 5], calm: "yes" });
  assert.deepEqual(c, { stages: { "conv-1": 3 }, xp: 0, streak: 3, last_day: null, practice_days: 0, lessons: 0, days: ["2026-12-17"], calm: false });
  assert.equal(cleanDevice("abcdef123456"), "abcdef123456");
  assert.equal(cleanDevice("bad id!"), "legacy");
  assert.equal(cleanDevice(undefined), "legacy");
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
  const base = { xp: 0, streak: 0, practice_days: 1, lessons: 1, days: [] as string[], calm: false };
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

test("a student who started in the middle of the map is shown at the stage after the furthest one", () => {
  const stage = (key: string) => ({ key, title: key, concepts: [] });
  const roadmap: Roadmap = { units: [{ title: "new", stages: [stage("u1")] }, { title: "old", stages: [stage("conv-1"), stage("conv-2")] }] };
  const roster = [{ email: "a@x.il", first_name: "a", last_name: "a", role: "student" }];
  const progress = [{ email: "a@x.il", xp: 0, streak: 0, practice_days: 1, lessons: 1, days: [], calm: false, stages: { "conv-1": 3 }, last_day: "2026-12-17" }];
  assert.equal(buildStats(roadmap, roster, [], progress, "2026-12-17").rows[0].at_stage, "conv-2");
});

test("one row per student from all devices; the old single report counts only alone", () => {
  const dev = (email: string, device: string, r: Partial<DeviceReport>): DeviceReport => ({
    email, device, updated_at: "2026-12-17T10:00:00Z", stages: {}, xp: 0, streak: 0, last_day: null, practice_days: 0, lessons: 0, days: [], calm: false, ...r,
  });
  const merged = mergeProgress(
    [
      // Phone and computer of the same student: best stars, XP added, days joined into one streak.
      dev("a@x", "phone0001", { stages: { s1: 3, s2: 1 }, xp: 120, lessons: 3, days: ["2026-12-15", "2026-12-16"] }),
      dev("a@x", "laptop001", { stages: { s2: 2 }, xp: 30, lessons: 1, days: ["2026-12-17"], calm: true, updated_at: "2026-12-17T11:00:00Z" }),
      // The old row from before the update is the same phone: ignored once a device reported.
      dev("a@x", "legacy", { stages: { s1: 3 }, xp: 120, lessons: 3 }),
      // Only an old row: used as it is.
      dev("b@x", "legacy", { stages: { s1: 1 }, xp: 40, streak: 2, last_day: "2026-12-16", practice_days: 2, lessons: 2 }),
    ],
    "2026-12-17",
  );
  const a = merged.find((m) => m.email === "a@x")!;
  assert.deepEqual(a.stages, { s1: 3, s2: 2 });
  assert.equal(a.xp, 150);
  assert.equal(a.lessons, 4);
  assert.equal(a.streak, 3);
  assert.equal(a.practice_days, 3);
  assert.equal(a.last_day, "2026-12-17");
  assert.equal(a.calm, true);
  const b = merged.find((m) => m.email === "b@x")!;
  assert.deepEqual([b.xp, b.streak, b.practice_days, b.last_day], [40, 2, 2, "2026-12-16"]);
  assert.equal(roleLabel("lecturer"), "מרצה");
  assert.equal(roleLabel("staff"), "מתרגל");
});

test("lecturers count as staff, and active now", () => {
  const roster = [
    { email: "a@x", first_name: "א", last_name: "", role: "student" },
    { email: "l@x", first_name: "מ", last_name: "", role: "lecturer" },
  ];
  const now = new Date("2026-12-17T20:00:00Z");
  const logins = [
    { email: "a@x", name: "A", last_login: "2026-12-17T19:00:00Z", logins: 1, last_seen: "2026-12-17T19:57:00Z" },
    { email: "l@x", name: "L", last_login: "2026-12-17T19:00:00Z", logins: 1, last_seen: "2026-12-17T19:59:00Z" },
  ];
  const s = buildStats(null, roster, logins, [], "2026-12-17", now);
  assert.equal(s.roster, 1);
  assert.equal(s.signed_in, 1);
  assert.equal(s.online, 1);
  assert.equal(s.rows.find((r) => r.email === "l@x")!.role, "lecturer");
  assert.equal(buildStats(null, roster, logins, [], "2026-12-17", new Date("2026-12-17T20:10:00Z")).online, 0);
});
