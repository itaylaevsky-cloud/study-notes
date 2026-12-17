// GET ?next=/path -> sends the browser to Google's sign-in, limited to the university domain.
// state and nonce go in a short-lived cookie and are checked in /api/auth/callback.
import { NextResponse, type NextRequest } from "next/server";
import { OAUTH_COOKIE, allowedDomains, googleEnabled, randomToken, safeNext } from "@/lib/googleAuth";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  if (!googleEnabled()) return NextResponse.redirect(new URL("/login", request.url));
  const state = randomToken();
  const nonce = randomToken();
  const next = safeNext(request.nextUrl.searchParams.get("next"));
  const origin = request.nextUrl.origin;

  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.searchParams.set("client_id", process.env.GOOGLE_CLIENT_ID!.trim());
  url.searchParams.set("redirect_uri", `${origin}/api/auth/callback`);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", "openid email profile");
  url.searchParams.set("state", state);
  url.searchParams.set("nonce", nonce);
  url.searchParams.set("prompt", "select_account");
  // Points Google's account picker at the university domain; the server still checks the email.
  // ?any=1 (staff with other university addresses, e.g. tauex) shows every account instead.
  const domains = allowedDomains();
  if (domains.length === 1 && request.nextUrl.searchParams.get("any") !== "1") url.searchParams.set("hd", domains[0]);

  const res = NextResponse.redirect(url);
  res.cookies.set(OAUTH_COOKIE, JSON.stringify({ state, nonce, next }), {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/api/auth",
    maxAge: 60 * 10,
  });
  return res;
}
