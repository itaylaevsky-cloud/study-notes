import { test } from "node:test";
import assert from "node:assert/strict";
import { authToken, isPublicPath, sameToken } from "../src/lib/auth";

test("the cookie token is a stable hash, never the password", async () => {
  const a = await authToken("secret");
  assert.equal(a, await authToken(" secret "));
  assert.equal(a.length, 64);
  assert.ok(!a.includes("secret"));
  assert.ok(sameToken(a, a));
  assert.ok(!sameToken(await authToken("other"), a));
  assert.ok(!sameToken(undefined, a));
});

test("only login, app files and secret-carrying routes are open", () => {
  for (const p of ["/login", "/privacy", "/api/login", "/sw.js", "/manifest.webmanifest", "/api/cron/daily", "/api/backup/export", "/icons/x.png"]) assert.ok(isPublicPath(p), p);
  for (const p of ["/", "/c/x/sheet", "/api/fig/123", "/api/pdf/x", "/api/import", "/api/rules", "/settings"]) assert.ok(!isPublicPath(p), p);
});
