import { test } from "node:test";
import assert from "node:assert/strict";
import { checkClaims, decodeIdToken, emailAllowed, loginError, readSession, safeNext, signSession } from "../src/lib/googleAuth";
import { isPublicPath } from "../src/lib/auth";

const D = ["mail.tau.ac.il"];

test("only university emails (and listed extras) may enter", () => {
  assert.ok(emailAllowed("Student@Mail.TAU.ac.il", D, []));
  for (const e of ["a@gmail.com", "a@tauex.tau.ac.il", "a@evil-mail.tau.ac.il", "a@mail.tau.ac.il.evil.com", "mail.tau.ac.il", "@mail.tau.ac.il", "a@"])
    assert.ok(!emailAllowed(e, D, []), e);
  assert.ok(emailAllowed("owner@gmail.com", D, ["owner@gmail.com"]));
});

test("a session cookie round-trips, and tampering or expiry rejects it", async () => {
  const s = { email: "a@mail.tau.ac.il", name: "דנה", exp: Date.now() + 60_000 };
  const c = await signSession(s, "secret");
  assert.deepEqual(await readSession(c, "secret"), s);
  assert.equal(await readSession(c, "other"), null);
  const forged = Buffer.from(JSON.stringify({ ...s, email: "x@mail.tau.ac.il" })).toString("base64url");
  assert.equal(await readSession(`${forged}.${c.split(".")[1]}`, "secret"), null);
  assert.equal(await readSession(c, "secret", s.exp + 1), null);
  assert.equal(await readSession(undefined, "secret"), null);
  assert.equal(await readSession("garbage", "secret"), null);
});

function jwt(claims: object) {
  return `x.${Buffer.from(JSON.stringify(claims)).toString("base64url")}.sig`;
}

test("ID token claims are checked", () => {
  const now = Date.now();
  const good = { iss: "https://accounts.google.com", aud: "cid", exp: now / 1000 + 300, nonce: "n", email: "S@mail.tau.ac.il", email_verified: true, name: "S" };
  const opts = { clientId: "cid", nonce: "n", now, domains: D, extra: [] };
  assert.deepEqual(checkClaims(decodeIdToken(jwt(good)), opts), { ok: true, email: "s@mail.tau.ac.il", name: "S" });
  const bad = (patch: object) => checkClaims(decodeIdToken(jwt({ ...good, ...patch })), opts);
  assert.deepEqual(bad({ aud: "other" }), { ok: false, error: "invalid" });
  assert.deepEqual(bad({ iss: "evil" }), { ok: false, error: "invalid" });
  assert.deepEqual(bad({ nonce: "x" }), { ok: false, error: "invalid" });
  assert.deepEqual(bad({ exp: now / 1000 - 1 }), { ok: false, error: "invalid" });
  assert.deepEqual(bad({ email_verified: false }), { ok: false, error: "unverified" });
  assert.deepEqual(bad({ email: "a@gmail.com" }), { ok: false, error: "domain" });
  assert.deepEqual(checkClaims(decodeIdToken("not.a"), opts), { ok: false, error: "invalid" });
  // anyDomain leaves the domain to the course list, but every other check still applies.
  assert.deepEqual(checkClaims(decodeIdToken(jwt({ ...good, email: "T@tauex.tau.ac.il" })), { ...opts, anyDomain: true }), { ok: true, email: "t@tauex.tau.ac.il", name: "S" });
  assert.deepEqual(checkClaims(decodeIdToken(jwt({ ...good, email: "t@tauex.tau.ac.il", email_verified: false })), { ...opts, anyDomain: true }), { ok: false, error: "unverified" });
});

test("next only goes to a path on this site; errors have Hebrew text; auth routes are open", () => {
  assert.equal(safeNext("/c/x"), "/c/x");
  for (const n of ["//evil.com", "https://evil.com", "/\\evil.com", null, ""]) assert.equal(safeNext(n), "/");
  assert.ok(loginError("domain")?.includes("mail.tau.ac.il"));
  assert.ok(loginError("roster")?.includes("רשימת הסטודנטים"));
  assert.equal(loginError(undefined), null);
  for (const p of ["/api/auth/google", "/api/auth/callback", "/api/auth/logout"]) assert.ok(isPublicPath(p), p);
});
