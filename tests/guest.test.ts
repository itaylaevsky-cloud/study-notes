import { test } from "node:test";
import assert from "node:assert/strict";
import { checkGuest, guestCodeHash, guestCookie, guestMayUse, newGuestCode, readGuestCookie } from "../src/lib/guest";
import { blockedForStudents } from "../src/lib/mode";

const ID = "3c7018b9-00ab-457a-a99f-ddcd1f6b8b1d";

test("codes are easy to type and differ every time", async () => {
  const codes = Array.from({ length: 200 }, newGuestCode);
  assert.equal(new Set(codes).size, 200);
  for (const c of codes) assert.match(c, /^[a-hjkmnp-z2-9]{4}-[a-hjkmnp-z2-9]{4}-[a-hjkmnp-z2-9]{4}$/);
  assert.equal(await guestCodeHash(codes[0]), await guestCodeHash(` ${codes[0].toUpperCase().replaceAll("-", " ")} `));
  assert.equal(await guestCodeHash("short"), null);
});

test("a cookie works only with our signature, for the same guest and code", async () => {
  const hash = (await guestCodeHash(newGuestCode()))!;
  const c = await guestCookie(ID, hash, "secret");
  assert.deepEqual(await readGuestCookie(c, "secret"), { id: ID, tag: hash.slice(0, 16) });
  assert.equal(await readGuestCookie(c, "other password"), null);
  assert.equal(await readGuestCookie(c.replace("3c70", "3c71"), "secret"), null);
  for (const bad of [undefined, "", "a.b.c", `${ID}.${hash.slice(0, 16)}`, `${c}.x`]) assert.equal(await readGuestCookie(bad, "secret"), null);
});

test("a guest may study, and nothing else", () => {
  for (const p of ["/", "/settings", "/c/a", "/c/a/sheet", "/c/a/test", "/c/a/topics", "/c/a/pdf", `/s/${ID}`, `/api/fig/${ID}`, "/api/pdf/a", "/api/pdf/a/file"]) assert.equal(guestMayUse("GET", p), true, p);
  for (const p of ["/api/attempt", "/api/pdf/a"]) assert.equal(guestMayUse("POST", p), true, p);
  for (const p of ["/guests", "/import", "/c/a/versions", "/api/rules", "/api/context/a", "/api/guests", "/staff", "/c/a/learn/1"]) assert.equal(guestMayUse("GET", p), false, p);
  for (const p of ["/api/guests", "/api/import", "/api/sheet/a/edit", "/api/sheet/a/restore", "/api/push", "/api/rules", "/", "/c/a"]) assert.equal(guestMayUse("POST", p), false, p);
  for (const m of ["PUT", "PATCH", "DELETE"]) assert.equal(guestMayUse(m, "/api/attempt"), false, m);
});

test("the control screen does not exist in the student app", () => {
  assert.equal(blockedForStudents("/guests"), true);
  assert.equal(blockedForStudents("/api/guests"), true);
});

test("a guest needs a name and real courses", () => {
  assert.deepEqual(checkGuest("  נועה   כהן ", ["b", "a"], ["a", "b", "c"]), { name: "נועה כהן", courses: ["a", "b"] });
  assert.ok("error" in checkGuest(" ", ["a"], ["a"]));
  assert.ok("error" in checkGuest("x".repeat(41), ["a"], ["a"]));
  assert.ok("error" in checkGuest("נועה", ["zzz"], ["a"]));
  assert.ok("error" in checkGuest("נועה", "a", ["a"]));
});
