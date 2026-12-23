import test from "node:test";
import assert from "node:assert/strict";
import { boostAt, boosts, boostXpId, clock, cleanChests, mergeChests, openChest, PRIZES, rollPrize, savedBoosts, startBoost, timeLeft, waitingChest, type Chest } from "../src/lib/chest";
import { applyLesson, EMPTY, type Progress } from "../src/lib/localProgress";
import { cleanProgress, mergeProgress } from "../src/lib/cloudProgress";
import { weekXp } from "../src/lib/leagues";
import { balance, openStreakMissing } from "../src/lib/shop";
import { dailyXpId } from "../src/lib/roadmap";

const DAY = "2026-12-22";
const T = (hhmm: string) => `${DAY}T${hhmm}:00.000Z`;
const ms = (hhmm: string) => Date.parse(T(hhmm));
const right = (at?: number) => ({ question_id: "q", concept_key: "c", correct: true, at });
const X2 = { x: 2, min: 5 };

test("prizes: 70% x2, 20% x2.5, 10% x3", () => {
  assert.equal(PRIZES.reduce((a, p) => a + p.chance, 0).toFixed(3), "1.000");
  const n: Record<string, number> = {};
  for (let i = 0; i < 1000; i++) {
    const p = rollPrize(i / 1000);
    n[`${p.x}/${p.min}`] = (n[`${p.x}/${p.min}`] ?? 0) + 1;
  }
  assert.deepEqual(n, { "2/5": 700, "2.5/10": 200, "3/20": 100 });
});

test("a chest is won only the first time a stage is passed", () => {
  const a = applyLesson(EMPTY, [right()], "s1", DAY, T("10:00"), undefined, "l1", X2);
  assert.equal(a.outcome.chest, true);
  assert.equal(waitingChest(a.next)?.key, "s1");
  assert.equal(applyLesson(a.next, [right()], "s1", DAY, T("10:05"), undefined, "l2", X2).outcome.chest, false, "again");
  assert.equal(applyLesson(EMPTY, [{ ...right(), correct: false }], "s1", DAY, T("10:00"), undefined, "l1", X2).outcome.chest, false, "failed");
  assert.equal(applyLesson(EMPTY, [right()], null, DAY, T("10:00"), undefined, "l1", X2).outcome.chest, false, "daily practice");
  assert.equal(applyLesson(EMPTY, [right()], "s1", DAY, T("10:00")).next.chests, undefined, "no chests in this course");
});

test("the boost counts by the minute of each answer, in the total and not in the league", () => {
  let p = applyLesson(EMPTY, [right()], "s1", DAY, T("10:00"), undefined, "l1", X2).next;
  assert.equal(p.xp, 15);
  assert.equal(boostAt(p, ms("10:01")), null, "a closed chest does nothing");
  p = openChest(p, "s1", T("10:00"));
  assert.equal(openChest(p, "s1", T("10:03")), p, "opens once");
  assert.equal(waitingChest(p), null);
  assert.equal(boostAt(p, ms("10:01")), null, "a saved boost does nothing yet");
  p = startBoost(p, "s1", T("10:01"));
  assert.equal(startBoost(p, "s1", T("10:03")), p, "starts once");
  // Two answers inside the 5 minutes, one after them, finished after them.
  const { next, outcome } = applyLesson(p, [right(ms("10:02")), right(ms("10:05")), right(ms("10:06"))], null, DAY, T("10:07"), undefined, "l2");
  assert.equal(outcome.xp, 35);
  assert.equal(outcome.boost, 20);
  assert.equal(next.xp, 70);
  assert.equal(balance(next), 70);
  assert.equal(weekXp(next.xpDays, DAY), 50, "the league gets the usual XP");
  assert.deepEqual(next.xpLog?.[boostXpId(dailyXpId(DAY))], [DAY, 20]);
  const back = cleanProgress(JSON.parse(JSON.stringify(next)))!;
  assert.equal(back.xp, 70);
  assert.equal(weekXp(back.xpDays, DAY), 50);
  assert.deepEqual(back.chests, next.chests);
});

test("a finished lesson inside a x2.5 boost, rounded to whole XP", () => {
  const p: Progress = { ...EMPTY, chests: { s1: { x: 2.5, min: 10, won: T("10:00"), opened: T("10:00") } } };
  const { outcome } = applyLesson(p, [right(ms("10:02"))], null, DAY, T("10:03"), undefined, "l");
  assert.equal(outcome.boost, 23); // 15 + 7.5
});

test("a chest opened during a boost waits for it to end", () => {
  const chests: Record<string, Chest> = {
    b: { x: 2, min: 5, won: T("10:02"), opened: T("10:03") },
    a: { x: 3, min: 20, won: T("10:00"), opened: T("10:01") },
  };
  const p: Progress = { ...EMPTY, chests };
  assert.deepEqual(boosts(p).map((b) => [b.key, b.from, b.until]), [["a", ms("10:01"), ms("10:21")], ["b", ms("10:21"), ms("10:26")]]);
  assert.equal(boostAt(p, ms("10:20"))?.x, 3);
  assert.equal(boostAt(p, ms("10:21"))?.x, 2);
  assert.equal(boostAt(p, ms("10:26")), null);
});

test("two phones: one chest per stage, opened stays opened, in any order", () => {
  const closed: Chest = { x: 2, min: 5, won: T("10:00") };
  const open: Chest = { ...closed, opened: T("10:01") };
  const other: Chest = { x: 3, min: 20, won: T("09:00"), opened: T("10:02") };
  for (const [a, b, want] of [[closed, open, open], [open, other, open], [closed, other, other]] as const) {
    assert.deepEqual(mergeChests({ s: a }, { s: b }), { s: want });
    assert.deepEqual(mergeChests({ s: b }, { s: a }), { s: want });
  }
  const m = mergeProgress({ ...EMPTY, chests: { s: closed } }, { ...EMPTY, chests: { t: open } });
  assert.deepEqual(m.chests, { s: closed, t: open });
});

test("a saved boost can be started for 24 hours, and is gone after that", () => {
  const p: Progress = { ...EMPTY, chests: { s: { ...X2, won: T("09:00"), saved: T("10:00") }, closed: { ...X2, won: T("09:30") } } };
  const end = ms("10:00") + 24 * 3_600_000;
  assert.deepEqual(savedBoosts(p, ms("10:00")), [{ key: "s", ...X2, expires: end }]);
  assert.equal(startBoost(p, "closed", T("10:00")), p, "a closed chest has to be opened first");
  assert.equal(startBoost(p, "s", new Date(end).toISOString()), p, "too late");
  assert.deepEqual(savedBoosts(p, end), []);
  const last = startBoost(p, "s", new Date(end - 1000).toISOString());
  assert.equal(boostAt(last, end + 60_000)?.x, 2, "started in time: runs to its end");
  assert.deepEqual(savedBoosts(last, end - 500), []);
});

test("the student picks the order; one that runs out during another boost can still take its place in line", () => {
  let p: Progress = {
    ...EMPTY,
    chests: { big: { x: 3, min: 20, won: T("09:00"), saved: T("10:00") }, small: { ...X2, won: T("08:00"), saved: T("09:00") } },
  };
  assert.deepEqual(savedBoosts(p, ms("11:00")).map((b) => b.key), ["small", "big"], "the first to expire on top");
  p = startBoost(p, "big", T("11:00"));
  p = startBoost(p, "small", T("11:05"));
  assert.deepEqual(boosts(p).map((b) => [b.key, b.from, b.until]), [["big", ms("11:00"), ms("11:20")], ["small", ms("11:20"), ms("11:25")]]);
  assert.equal(boostAt(p, ms("11:10"))?.x, 3, "no multiplying");
});

test("two phones: started beats saved, saved beats closed, and saved survives the cloud check", () => {
  const closed: Chest = { ...X2, won: T("10:00") };
  const saved: Chest = { ...closed, saved: T("10:01") };
  const later: Chest = { ...closed, saved: T("10:09") };
  const started: Chest = { ...later, opened: T("10:10") };
  for (const [a, b, want] of [[closed, saved, saved], [saved, later, saved], [saved, started, started], [closed, started, started]] as const) {
    assert.deepEqual(mergeChests({ s: a }, { s: b }), { s: want });
    assert.deepEqual(mergeChests({ s: b }, { s: a }), { s: want });
  }
  assert.deepEqual(cleanChests({ s: saved, t: started }), { s: saved, t: started });
});

test("time left in words", () => {
  const h = 3_600_000;
  assert.deepEqual([24 * h - 1000, 2.5 * h, 1.5 * h, h - 1000, 90_000, 5].map(timeLeft), ["23 שעות", "שעתיים", "שעה", "59 דקות", "דקה", "דקה"]);
});

test("made-up prizes are dropped", () => {
  assert.deepEqual(cleanChests({ a: { x: 50, min: 5, won: T("10:00") }, b: { x: 3, min: 600, won: T("10:00") }, c: { x: 2, min: 5 }, d: { x: 2, min: 5, won: T("10:00"), opened: "soon" } }), { d: { x: 2, min: 5, won: T("10:00") } });
  assert.deepEqual(cleanChests(null), {});
});

test("clock", () => {
  assert.equal(clock(187_000), "3:07");
  assert.equal(clock(-5), "0:00");
});

test("the open question needs 3 days in a row, and revived days count", () => {
  const p = (days: string[], extra: Partial<Progress> = {}): Progress => ({ ...EMPTY, days, ...extra });
  assert.equal(openStreakMissing(p([]), DAY), 3);
  assert.equal(openStreakMissing(p(["2026-12-21", "2026-12-22"]), DAY), 1);
  assert.equal(openStreakMissing(p(["2026-12-19", "2026-12-20", "2026-12-21"]), DAY), 0, "not practised yet today: still alive");
  assert.equal(openStreakMissing(p(["2026-12-18", "2026-12-19", "2026-12-20"]), DAY), 3, "broken");
  const revived = p(["2026-12-20", "2026-12-22"], { purchases: { "revive:2026-12-21": { item: "revive", xp: 200, at: T("08:00"), days: ["2026-12-21"] } } });
  assert.equal(openStreakMissing(revived, DAY), 0);
});
