import { test } from "node:test";
import assert from "node:assert/strict";
import { weekXp } from "../src/lib/leagues";
import { balance, buy, canRevive, cleanPurchases, hasUnlockAll, mergePurchases, openPurchase, openPurchaseId, openXpId, PRICES, reviveOffer, revivePrice, spentXp, streakDays, whyNoRevive } from "../src/lib/shop";
import { cleanProgress, mergeProgress, xpFromLog } from "../src/lib/cloudProgress";
import { applyLesson, EMPTY, type Progress } from "../src/lib/localProgress";
import { streak } from "../src/lib/roadmap";
import { cleanGrade, cleanOpenQuestion, closesAt, currentQuestion, hideQuestion, newQuestionMessage, OPEN_CLOSE_MIN, OPEN_GRACE_SEC, OPEN_SOLVE_MIN, statusNow, readPhotos, suggestedXp, type OpenQuestion } from "../src/lib/openQuestion";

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

test("revive: a missed Thursday can be revived until Sunday, not on Monday", () => {
  const days = ["2027-01-05", "2027-01-06", "2027-01-08", "2027-01-09"];
  assert.deepEqual(reviveOffer(rich(days), "2027-01-10")?.missing, ["2027-01-07"]);
  assert.equal(reviveOffer(rich([...days, "2027-01-10"]), "2027-01-11"), null);
  // Kept Friday but not Shabbat: Saturday first, then Thursday.
  const one = buy({ ...rich(["2027-01-06", "2027-01-08"]), xp: 5000 }, "revive", "2027-01-10", AT);
  assert.ok("next" in one);
  assert.deepEqual(reviveOffer(one.next, "2027-01-10")?.missing, ["2027-01-07"]);
  assert.equal(canRevive(rich(["2027-01-06", "2027-01-08"]), ["2027-01-07"], "2027-01-10"), true);
  assert.equal(canRevive(rich(["2027-01-06", "2027-01-08"]), ["2027-01-07"], "2027-01-11"), false);
  assert.equal(canRevive(rich(["2027-01-04"]), ["2027-01-07", "2027-01-08"], "2027-01-10"), false);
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

const Q = (id: number, opens: string, closes: string | null = null): OpenQuestion => ({ id, course: "c", title: "t", source: "", body: "b", photos: 0, max_xp: 2000, opens_at: opens, closes_at: closes, created_at: opens });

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
  assert.ok("error" in cleanOpenQuestion({ title: "a", body: " ", max_xp: 1 }, now), "no text and no photo");
  assert.ok(!("error" in cleanOpenQuestion({ title: "a", body: "", max_xp: 1 }, now, 1)), "a photo is enough");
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

test("new question message says how long there is, that each question is paid separately and fits the limits", () => {
  const m = newQuestionMessage({ title: "א".repeat(80), max_xp: 20000 });
  assert.ok(m.title.length <= 60 && m.body.length <= 300, `${m.title.length} ${m.body.length}`);
  assert.match(m.body, new RegExp(`${PRICES.open} XP`));
  assert.match(m.body, /לכל שאלה בנפרד/);
  assert.match(m.body, new RegExp(`${OPEN_CLOSE_MIN} דקות`));
  assert.ok(!newQuestionMessage({ title: "טור של $$|x|$$", max_xp: 400 }).body.includes("$$"));
});

test("each revival makes the next one 100 XP dearer", () => {
  const p = rich(["2026-12-17", "2026-12-18"], 700);
  assert.equal(revivePrice(p), 200);
  const a = buy(p, "revive", "2026-12-20", AT);
  assert.ok("next" in a);
  assert.equal(balance(a.next), 500);
  assert.equal(revivePrice(a.next), 300);
  // Practised on the 20th, missed the 21st.
  const b = buy({ ...a.next, days: [...a.next.days!, "2026-12-20"] }, "revive", "2026-12-22", AT);
  assert.ok("next" in b);
  assert.equal(balance(b.next), 200);
  assert.equal(revivePrice(b.next), 400);
  const poor = buy({ ...b.next, days: [...b.next.days!, "2026-12-22"] }, "revive", "2026-12-24", AT);
  assert.ok("error" in poor, "400 is more than the 200 left");
});

test("why there is nothing to revive", () => {
  assert.match(whyNoRevive(rich(["2026-12-20", "2026-12-21"]), "2026-12-21"), /2 ימים ברצף/);
  assert.match(whyNoRevive(rich([]), "2026-12-21"), /עוד לא התחלתם/);
  assert.match(whyNoRevive(rich(["2026-12-01"]), "2026-12-21"), /יותר מדי זמן/);
});

test("photos of a posted form are checked", async () => {
  const form = new FormData();
  form.set("photo0", new Blob([new Uint8Array([1, 2])], { type: "image/jpeg" }), "a.jpg");
  form.set("photo2", new Blob([new Uint8Array([3])], { type: "image/png" }), "b.png");
  const ok = await readPhotos(form);
  assert.ok(Array.isArray(ok) && ok.length === 2 && ok[1].mime === "image/png");
  form.set("photo1", new Blob(["<svg/>"], { type: "image/svg+xml" }), "c.svg");
  assert.ok("error" in (await readPhotos(form)));
});

test("the open question's clock: runs from the purchase, a short grace, then expired", () => {
  const row = { status: "started" as const, created_at: AT };
  const close = closesAt(AT).getTime();
  assert.equal(close - Date.parse(AT), OPEN_CLOSE_MIN * 60_000);
  assert.ok(OPEN_SOLVE_MIN < OPEN_CLOSE_MIN);
  assert.equal(statusNow(row, new Date(close)), "started");
  assert.equal(statusNow(row, new Date(close + OPEN_GRACE_SEC * 1000 + 1)), "expired");
  assert.equal(statusNow({ ...row, status: "pending" }, new Date(close * 2)), "pending", "a sent answer never expires");
});

test("a question that was not bought hides its text, photos and source", () => {
  const h = hideQuestion({ ...Q(1, AT), body: "secret", photos: 2, source: "exam" });
  assert.deepEqual([h.body, h.photos, h.source, h.title], ["", 0, "", "t"]);
});

test("a refund returns the XP once, and no phone can undo or double it", () => {
  const xpLog: Progress["xpLog"] = { a: ["2026-12-21", 500] };
  const bought: Progress = { ...EMPTY, xpLog, ...xpFromLog(xpLog!), purchases: openPurchase(7, AT) };
  assert.equal(balance(bought), 500 - PRICES.open);
  const id = openPurchaseId(7);
  const back: Progress = { ...bought, purchases: { [id]: { ...bought.purchases![id], refunded: true } } };
  assert.equal(balance(back), 500);
  // The other phone still has the purchase as paid, maybe with another time.
  for (const old of [bought, { ...bought, purchases: openPurchase(7, "2026-12-20T10:00:00.000Z") }, { ...bought, purchases: openPurchase(7, "2026-12-22T10:00:00.000Z") }]) {
    const m = mergeProgress(old, back);
    assert.deepEqual(m, mergeProgress(back, old));
    assert.deepEqual(mergeProgress(m, back), m);
    assert.equal(balance(m), 500);
    assert.equal(m.xp, 500, "earned XP does not grow");
  }
  assert.deepEqual(cleanProgress(JSON.parse(JSON.stringify(back)))!.purchases, back.purchases);
  assert.ok(!("refunded" in cleanPurchases({ unlock: { item: "unlock", xp: 1000, at: AT, refunded: true } }).unlock));
});
