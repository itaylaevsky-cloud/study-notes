import { test } from "node:test";
import assert from "node:assert/strict";
import { weekXp } from "../src/lib/leagues";
import { balance, buy, cleanPurchases, hasUnlockAll, mergePurchases, openXpId, PRICES, reviveOffer, spentXp, streakDays } from "../src/lib/shop";
import { cleanProgress, mergeProgress, xpFromLog } from "../src/lib/cloudProgress";
import { applyLesson, EMPTY, type Progress } from "../src/lib/localProgress";
import { streak } from "../src/lib/roadmap";
import { cleanGrade, cleanOpenQuestion, currentQuestion, newQuestionMessage, suggestedXp, type OpenQuestion } from "../src/lib/openQuestion";

const AT = "2026-12-21T10:00:00.000Z";
const rich = (days: string[], xp = 6000): Progress => ({ ...EMPTY, days, xpLog: { a: ["2026-12-01", xp] }, xp });

test("balance is earned XP minus purchases", () => {
  const p = rich([], 900);
  assert.equal(balance(p), 900);
  const r = buy(p, "unlock", "2026-12-21", AT);
  assert.ok("error" in r);
  const q = rich([], 1200);
  const r2 = buy(q, "unlock", "2026-12-21", AT);
  assert.ok("next" in r2);
  assert.equal(balance(r2.next), 200);
  assert.equal(spentXp(r2.next), PRICES.unlock);
  assert.ok(hasUnlockAll(r2.next));
  assert.equal(r2.next.xp, 1200, "earned XP does not change");
  assert.ok("error" in buy(r2.next, "unlock", "2026-12-21", AT), "cannot buy twice");
});

test("revive: one missed day yesterday", () => {
  const p = rich(["2026-12-17", "2026-12-18", "2026-12-19"]);
  const o = reviveOffer(p, "2026-12-21");
  assert.deepEqual(o?.missing, ["2026-12-20"]);
  assert.equal(o?.lost, 3);
  assert.equal(o?.after, 4);
  const r = buy(p, "revive", "2026-12-21", AT);
  assert.ok("next" in r);
  assert.equal(streak(streakDays(r.next), "2026-12-21"), 4);
  assert.deepEqual(r.next.days, p.days, "revived days are not practice days");
  assert.equal(reviveOffer(r.next, "2026-12-21"), null);
});

test("revive: after practising again today, joins the runs", () => {
  const p = rich(["2026-12-15", "2026-12-16", "2026-12-17", "2026-12-20", "2026-12-21"]);
  const o = reviveOffer(p, "2026-12-21");
  assert.deepEqual(o?.missing, ["2026-12-18", "2026-12-19"]);
  assert.equal(o?.after, 7);
});

test("revive: not when alive, too long ago or too big a gap", () => {
  assert.equal(reviveOffer(rich(["2026-12-19", "2026-12-20"]), "2026-12-21"), null, "alive");
  assert.equal(reviveOffer(rich(["2026-12-10", "2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18", "2026-12-19", "2026-12-20", "2026-12-21"]), "2026-12-21"), null, "broke long ago");
  assert.equal(reviveOffer(rich(["2026-12-14"]), "2026-12-21"), null, "6 missed days");
  assert.ok(reviveOffer(rich(["2026-12-17"]), "2026-12-21"), "3 missed days");
  assert.equal(reviveOffer(rich([]), "2026-12-21"), null, "never practised");
});

test("purchases merge by id and survive cleaning", () => {
  const p = rich(["2026-12-19"]);
  const a = buy(p, "revive", "2026-12-21", AT);
  assert.ok("next" in a);
  const b = buy(p, "revive", "2026-12-21", "2026-12-21T11:00:00.000Z");
  assert.ok("next" in b);
  const m1 = mergeProgress(a.next, b.next);
  const m2 = mergeProgress(b.next, a.next);
  assert.deepEqual(m1, m2);
  assert.equal(spentXp(m1), PRICES.revive, "the same revival on two phones is charged once");
  assert.deepEqual(cleanProgress(JSON.parse(JSON.stringify(m1))), m1);
  assert.deepEqual(cleanPurchases({ x: { item: "gold", xp: 1, at: AT }, y: { item: "revive", xp: 200, at: AT }, "open:5": { item: "open", xp: 1000, at: AT } }), { "open:5": { item: "open", xp: 1000, at: AT } });
  assert.deepEqual(mergePurchases(undefined, undefined), {});
});

test("lesson streak counts revived days", () => {
  const p = rich(["2026-12-18", "2026-12-19"]);
  const r = buy(p, "revive", "2026-12-21", AT);
  assert.ok("next" in r);
  const { outcome } = applyLesson(r.next, [{ correct: true, concept_key: "c" }] as never, null, "2026-12-21", AT, undefined, "l1");
  assert.equal(outcome.streak, 4);
});

const Q = (id: number, opens: string, closes: string | null = null): OpenQuestion => ({ id, course: "c", title: "t", source: "", body: "b", max_xp: 2000, opens_at: opens, closes_at: closes, created_at: opens });

test("current open question is the newest open one", () => {
  const now = new Date("2026-12-21T12:00:00Z");
  assert.equal(currentQuestion([Q(1, "2026-12-10T00:00:00Z"), Q(2, "2026-12-20T00:00:00Z")], now)?.id, 2);
  assert.equal(currentQuestion([Q(1, "2026-12-10T00:00:00Z"), Q(2, "2026-12-20T00:00:00Z", "2026-12-21T00:00:00Z")], now)?.id, 1);
  assert.equal(currentQuestion([Q(3, "2026-12-22T00:00:00Z")], now), null);
});

test("open question and grade checks", () => {
  const now = new Date("2026-12-21T12:00:00Z");
  assert.ok("error" in cleanOpenQuestion({ title: "", body: "x", max_xp: 1 }, now));
  assert.ok("error" in cleanOpenQuestion({ title: "a", body: "x", max_xp: 1, closes_at: "2026-12-01" }, now));
  assert.deepEqual(cleanOpenQuestion({ title: " a  b ", body: " x ", max_xp: 1500 }, now), { title: "a b", source: "", body: "x", max_xp: 1500, closes_at: null });
  assert.deepEqual(cleanGrade({ id: 3, score: 80, xp: 1600, feedback: " ok " }), { id: 3, score: 80, xp: 1600, feedback: "ok" });
  assert.ok("error" in cleanGrade({ id: 3, score: 120, xp: 1 }));
  assert.equal(suggestedXp(75, 2000), 1500);
});

test("open question XP can be spent but does not count in the league", () => {
  const xpLog: Progress["xpLog"] = { a: ["2026-12-21", 60], [openXpId(7)]: ["2026-12-21", 400] };
  const p: Progress = { ...EMPTY, xpLog, ...xpFromLog(xpLog!) };
  assert.equal(p.xp, 460);
  assert.equal(balance(p), 460);
  assert.equal(weekXp(p.xpDays, "2026-12-21"), 60);
  const merged = mergeProgress({ ...EMPTY, xpLog: { a: ["2026-12-21", 60] } }, { ...EMPTY, xpLog: { [openXpId(7)]: ["2026-12-21", 400] } });
  assert.equal(balance(merged), 460);
  assert.equal(weekXp(merged.xpDays, "2026-12-21"), 60);
});

test("new question message says each question is paid separately and fits the limits", () => {
  const m = newQuestionMessage({ title: "א".repeat(80), max_xp: 20000 });
  assert.ok(m.title.length <= 60 && m.body.length <= 300, `${m.title.length} ${m.body.length}`);
  assert.match(m.body, new RegExp(`${PRICES.open} XP`));
  assert.match(m.body, /לכל שאלה בנפרד/);
  assert.ok(!newQuestionMessage({ title: "טור של $$|x|$$", max_xp: 400 }).body.includes("$$"));
});
