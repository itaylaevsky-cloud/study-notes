import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanNickname, daysLeft, dueSettles, guardWeek, keptStreak, moveNotice, phase, settleStreak, leaguesOpen, nicknameKey, settleWeek, sumWeeks, weekStart, weekWinners, weekXp, winnersText, zones, type Member } from "../src/lib/leagues";
import { applyLesson, EMPTY } from "../src/lib/localProgress";

test("weeks start on Sunday; weekly XP counts only this week", () => {
  assert.equal(weekStart("2026-12-17"), "2026-12-13"); // Thursday -> Sunday
  assert.equal(weekStart("2026-12-13"), "2026-12-13");
  assert.equal(weekStart("2026-12-19"), "2026-12-13"); // Saturday
  assert.equal(daysLeft("2026-12-13"), 7);
  assert.equal(daysLeft("2026-12-19"), 1);
  assert.equal(weekXp({ "2026-12-12": 50, "2026-12-13": 10, "2026-12-17": 25, "2026-12-20": 99 }, "2026-12-17"), 35);
});

test("a lesson adds its XP to today's count", () => {
  const ans = [{ question_id: "q", concept_key: null, correct: true }, { question_id: "q2", concept_key: null, correct: true }];
  const a = applyLesson(EMPTY, ans as never, null, "2026-12-17", "t").next;
  const b = applyLesson(a, ans as never, null, "2026-12-17", "t").next;
  assert.equal(b.xpDays?.["2026-12-17"], b.xp);
});

test("nicknames", () => {
  assert.equal(cleanNickname("  גאוס   הגדול "), "גאוס הגדול");
  assert.equal(cleanNickname("Riemann_42"), "Riemann_42");
  for (const bad of ["a", "x".repeat(17), "<script>", "a@b", 5, null]) assert.equal(cleanNickname(bad), null, String(bad));
  assert.equal(nicknameKey("Gauss  Rules"), nicknameKey("gauss rules"));
});

test("end of week: top 5 up, bottom 5 down, small leagues only drop the idle", () => {
  const big: Member[] = Array.from({ length: 14 }, (_, i) => ({ email: `b${i}`, league: 2 }));
  const xp = new Map(big.map((m, i) => [m.email, i * 10])); // b13 best, b0 worst (0 XP)
  const moves = settleWeek(big, xp, "2026-12-27");
  assert.deepEqual([...moves].filter(([, l]) => l === 3).map(([e]) => e).sort(), ["b10", "b11", "b12", "b13", "b9"]);
  assert.deepEqual([...moves].filter(([, l]) => l === 1).map(([e]) => e).sort(), ["b0", "b1", "b2", "b3", "b4"]);

  const small: Member[] = [
    { email: "s1", league: 3 },
    { email: "s2", league: 3 },
    { email: "s3", league: 3 },
    { email: "r1", league: 1 },
    { email: "r2", league: 1 },
  ];
  const m2 = settleWeek(small, new Map([["s1", 50], ["s2", 0], ["s3", 20], ["r1", 30], ["r2", 0]]), "2026-12-27");
  assert.equal(m2.get("s2"), 2); // idle in Fourier drops
  assert.equal(m2.has("s1"), false); // Fourier is the top
  assert.equal(m2.get("r1"), 2); // active in Riemann moves up
  assert.equal(m2.has("r2"), false); // nothing below Riemann
});

test("first league week only: 8 more places move up from Riemann", () => {
  const members: Member[] = Array.from({ length: 17 }, (_, i) => ({ email: `m${String(i).padStart(2, "0")}`, league: 1 }));
  const xp = new Map(members.map((m, i) => [m.email, i < 15 ? 200 - i * 10 : 0]));
  const up = (week: string) => [...settleWeek(members, xp, week)].filter(([, l]) => l === 2).map(([e]) => e).sort();
  assert.deepEqual(up("2026-12-20"), members.slice(0, 13).map((m) => m.email));
  assert.deepEqual(up("2026-12-27"), members.slice(0, 5).map((m) => m.email));
  const rows = members.map((m) => ({ nickname: m.email, xp: xp.get(m.email)!, week: 0, me: false }));
  assert.equal(zones(rows, 1, "2026-12-20").filter((r) => r.zone === "up").length, 13);
  assert.equal(settleWeek(members.slice(14), xp, "2026-12-20").size, 1); // still only those with XP
  assert.equal(settleWeek([{ email: "m00", league: 3 }], xp, "2026-12-20").size, 0);
});

test("board zones", () => {
  const rows = [
    { nickname: "a", xp: 30, week: 0, me: false },
    { nickname: "b", xp: 0, week: 0, me: true },
    { nickname: "c", xp: 10, week: 0, me: false },
  ];
  const z = zones(rows, 2, "2026-12-27");
  assert.deepEqual(z.map((r) => [r.nickname, r.rank, r.zone]), [["a", 1, "up"], ["c", 2, "up"], ["b", 3, "down"]]);
  assert.deepEqual(zones(rows, 3, "2026-12-27").map((r) => r.zone), ["stay", "stay", "down"]);
});

test("nobody is marked up or down until someone in the league has XP", () => {
  const rows = Array.from({ length: 12 }, (_, i) => ({ nickname: `n${i}`, xp: 0, week: 0, me: i === 0 }));
  for (const league of [1, 2, 3] as const)
    for (const size of [5, 12]) assert.ok(zones(rows.slice(0, size), league, "2026-12-27").every((r) => r.zone === "stay"));
  const started = rows.slice(0, 5).map((r, i) => ({ ...r, xp: i === 4 ? 15 : 0 }));
  assert.deepEqual(zones(started, 2, "2026-12-27").map((r) => r.zone), ["up", "down", "down", "down", "down"]);
});

test("split weeks: XP counts Sunday to Wednesday, from 3.1.2027", () => {
  assert.equal(phase("2027-01-02"), "xp"); // the last old week runs to Saturday
  assert.deepEqual(["2027-01-03", "2027-01-06", "2027-01-07", "2027-01-09", "2027-01-10"].map(phase), ["xp", "xp", "streak", "streak", "xp"]);
  assert.deepEqual(["2027-01-02", "2027-01-03", "2027-01-06", "2027-01-07"].map(daysLeft), [1, 4, 1, 0]);
  const days = { "2027-01-03": 10, "2027-01-06": 20, "2027-01-07": 400 };
  assert.equal(weekXp(days, "2027-01-08"), 30);
  assert.equal(weekXp({ "2026-12-31": 40, "2027-01-02": 5 }, "2027-01-02"), 45);
});

test("what is due: the ranking on Thursday, the streak check on Monday", () => {
  const due = (d: string) => dueSettles(d).map((s) => `${s.key} ${s.kind} ${s.week}`);
  assert.deepEqual(due("2026-12-26"), []);
  assert.deepEqual(due("2026-12-27"), ["2026-12-27 xp 2026-12-20"]);
  assert.deepEqual(due("2027-01-06"), ["2026-12-27 xp 2026-12-20", "2027-01-03 xp 2026-12-27"]);
  assert.deepEqual(due("2027-01-07").slice(2), ["2027-01-07 xp 2027-01-03"]);
  assert.deepEqual(due("2027-01-10").slice(2), ["2027-01-07 xp 2027-01-03"]); // Sunday: still time to revive
  assert.deepEqual(due("2027-01-11").slice(2), ["2027-01-07 xp 2027-01-03", "2027-01-11 streak 2027-01-03"]);
  assert.deepEqual(["2027-01-02", "2027-01-03", "2027-01-06", "2027-01-07", "2027-01-10", "2027-01-11"].map(guardWeek), [null, null, null, "2027-01-03", "2027-01-03", null]);
});

test("streak check: Thursday and Friday, Saturday is free, nobody drops twice", () => {
  const W = "2027-01-03";
  const both = ["2027-01-07", "2027-01-08"];
  assert.equal(keptStreak(both, W), true);
  assert.equal(keptStreak(["2027-01-07", "2027-01-09", "2027-01-10"], W), false);
  const m = (email: string, league: 1 | 2 | 3, last_move = 0, last_move_week: string | null = null) => ({ email, league, last_move, last_move_week });
  const members = [m("kept", 3), m("missed", 3), m("none", 2), m("riemann", 1), m("ranked", 2, -1, "2027-01-07"), m("oldDrop", 2, -1, "2027-01-04"), m("climbed", 2, 1, "2027-01-07")];
  const moves = settleStreak(members, new Map([["kept", both], ["missed", ["2027-01-07"]], ["climbed", ["2027-01-08"]]]), W);
  assert.deepEqual([...moves], [["missed", 2], ["none", 1], ["oldDrop", 1], ["climbed", 1]]);
});

test("the move is told for a few days, with its reason", () => {
  assert.equal(moveNotice(1, "2026-12-27", "2027-01-02"), "up");
  assert.equal(moveNotice(1, "2026-12-27", "2027-01-03"), null);
  assert.equal(moveNotice(-1, "2027-01-07", "2027-01-10"), "down");
  assert.equal(moveNotice(-1, "2027-01-11", "2027-01-13"), "streak");
  assert.equal(moveNotice(-1, "2027-01-11", "2027-01-15"), null);
  assert.equal(moveNotice(0, null, "2027-01-15"), null);
});

test("rude nicknames are refused, innocent ones pass", async () => {
  const { isRudeNickname } = await import("../src/lib/nicknameFilter");
  for (const bad of ["shit", "Sh1t happens", "f u c k", "fuuuck", "בן זונה", "זונהההה", "כוס", "יא חרא", "sh!t", "מזדיין", "a s s", "Hitler99"]) assert.equal(isRudeNickname(bad), true, bad);
  for (const ok of ["קוסינוס", "גאוס הגדול", "Parseval", "Cassius", "Dickens", "מזין פורייה", "כוסות קפה", "תחתית הטבלה", "רימן 3", "Sextant", "Assaf"]) assert.equal(isRudeNickname(ok), false, ok);
});

test("leagues open on Sunday 20.12.2026, and the lock date is a Sunday", () => {
  assert.equal(leaguesOpen("2026-12-19"), false);
  assert.equal(leaguesOpen("2026-12-20"), true);
  assert.equal(weekStart("2026-12-20"), "2026-12-20");
});

test("one winner per league, only with XP, ties by email", () => {
  const members: Member[] = [
    { email: "b@x", league: 1 },
    { email: "a@x", league: 1 },
    { email: "c@x", league: 2 },
    { email: "d@x", league: 3 },
  ];
  const w = weekWinners(members, new Map([["a@x", 40], ["b@x", 40], ["c@x", 0], ["d@x", 7]]));
  assert.deepEqual(w.get(1), { email: "a@x", xp: 40 });
  assert.equal(w.has(2), false);
  assert.deepEqual(w.get(3), { email: "d@x", xp: 7 });
  assert.equal(winnersText([{ league: 1, nickname: "גאוס", xp: 40 }, { league: 3, nickname: "פרסבל", xp: 7 }]), "🥇 ליגת פורייה: פרסבל, עם \u20667\u00a0XP\u2069\n🥉 ליגת רימן: גאוס, עם \u206640\u00a0XP\u2069");
});

test("the score adds up from week to week; the winner is of that week alone", () => {
  const row = (email: string, week_start: string, xp: number) => ({ email, week_start, xp });
  const rows = [row("a", "2026-12-13", 999), row("a", "2026-12-20", 300), row("a", "2026-12-20", 20), row("b", "2026-12-20", 50), row("b", "2026-12-27", 100), row("c", "2026-12-27", 10), row("c", "2027-01-03", 500)];
  const s = sumWeeks(rows, "2026-12-27");
  assert.deepEqual([...s.total], [["a", 320], ["b", 150], ["c", 10]]); // before the opening and later weeks do not count
  assert.deepEqual([...s.week], [["b", 100], ["c", 10]]);
  const members: Member[] = [..."abc"].map((email) => ({ email, league: 2 }));
  assert.equal(weekWinners(members, s.week).get(2)?.email, "b");
  // Eleven in the league: the total decides who moves up and down, not this week's XP.
  const more: Member[] = Array.from({ length: 11 }, (_, i) => ({ email: `m${String(i).padStart(2, "0")}`, league: 2 }));
  const t = sumWeeks(more.flatMap((m, i) => [row(m.email, "2026-12-20", 1000 - i * 50), row(m.email, "2026-12-27", i)]), "2026-12-27");
  const moves = settleWeek(more, t.total, "2026-12-27");
  assert.deepEqual([...moves].filter(([, l]) => l === 3).map(([e]) => e), ["m00", "m01", "m02", "m03", "m04"]);
  assert.equal(moves.get("m10"), 1);
});
