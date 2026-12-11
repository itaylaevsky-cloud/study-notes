// POST { password } -> sets the auth cookie for a year when it matches APP_PASSWORD.
import { NextResponse } from "next/server";
import { AUTH_COOKIE, authEnabled, authToken, sameToken } from "@/lib/auth";

export async function POST(request: Request) {
  if (!authEnabled()) return NextResponse.json({ ok: true });
  let password = "";
  try {
    password = String((await request.json())?.password ?? "");
  } catch {
    return NextResponse.json({ error: "בקשה לא תקינה" }, { status: 400 });
  }
  const expected = await authToken(process.env.APP_PASSWORD!);
  const given = await authToken(password);
  if (!sameToken(given, expected)) {
    // A short pause makes guessing slow.
    await new Promise((r) => setTimeout(r, 800));
    return NextResponse.json({ error: "סיסמה שגויה" }, { status: 401 });
  }
  const res = NextResponse.json({ ok: true });
  res.cookies.set(AUTH_COOKIE, expected, {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
  return res;
}
