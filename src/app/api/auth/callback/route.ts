// Google sends the browser back here with ?code&state. Checks state, trades the code for an ID token
// (server to server), checks the token's claims and the email's domain, then sets the session cookie.
import { NextResponse, type NextRequest } from "next/server";
import {
  OAUTH_COOKIE,
  SESSION_DAYS,
  USER_COOKIE,
  checkClaims,
  emailAllowed,
  extraEmails,
  decodeIdToken,
  googleEnabled,
  safeNext,
  signSession,
} from "@/lib/googleAuth";
import { recordStudentLogin, rosterStatus } from "@/lib/server/students";

export const dynamic = "force-dynamic";

function fail(request: NextRequest, error: string) {
  const res = NextResponse.redirect(new URL(`/login?error=${error}`, request.url));
  res.cookies.delete({ name: OAUTH_COOKIE, path: "/api/auth" });
  return res;
}

export async function GET(request: NextRequest) {
  if (!googleEnabled()) return NextResponse.redirect(new URL("/login", request.url));
  const q = request.nextUrl.searchParams;
  if (q.get("error")) return fail(request, q.get("error") === "access_denied" ? "cancelled" : "failed");

  let saved: { state?: string; nonce?: string; next?: string } = {};
  try {
    saved = JSON.parse(request.cookies.get(OAUTH_COOKIE)?.value ?? "{}");
  } catch {}
  const code = q.get("code");
  if (!saved.state || !saved.nonce) return fail(request, "expired");
  if (!code || q.get("state") !== saved.state) return fail(request, "failed");

  const clientId = process.env.GOOGLE_CLIENT_ID!.trim();
  const secret = process.env.GOOGLE_CLIENT_SECRET!.trim();
  let idToken = "";
  try {
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: secret,
        redirect_uri: `${request.nextUrl.origin}/api/auth/callback`,
        grant_type: "authorization_code",
      }),
      cache: "no-store",
    });
    const body = await tokenRes.json();
    if (!tokenRes.ok || typeof body.id_token !== "string") {
      console.error("google token exchange failed", tokenRes.status, body?.error);
      return fail(request, "failed");
    }
    idToken = body.id_token;
  } catch (e) {
    console.error("google token exchange error", e);
    return fail(request, "failed");
  }

  const result = checkClaims(decodeIdToken(idToken), { clientId, nonce: saved.nonce, anyDomain: true });
  if (!result.ok) return fail(request, result.error);

  // Who may enter: ALLOWED_EMAILS always; anyone on the course list (study.roster), from any domain
  // (staff with tauex addresses); otherwise an allowed domain, and only while the list is empty.
  // A database error refuses.
  if (!extraEmails().includes(result.email)) {
    try {
      const { empty, listed } = await rosterStatus(result.email);
      if (!listed) {
        if (!emailAllowed(result.email)) return fail(request, "domain");
        if (!empty) return fail(request, "roster");
      }
    } catch (e) {
      console.error("roster check", e);
      return fail(request, "failed");
    }
  }

  // Keep a list of who signed in; never blocks the login.
  await recordStudentLogin(result.email, result.name).catch((e) => console.error("record login", e));

  const exp = Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000;
  const res = NextResponse.redirect(new URL(safeNext(saved.next), request.url));
  res.cookies.set(USER_COOKIE, await signSession({ email: result.email, name: result.name, exp }, secret), {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  });
  res.cookies.delete({ name: OAUTH_COOKIE, path: "/api/auth" });
  return res;
}
