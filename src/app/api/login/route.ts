// POST { password } -> sets the auth cookie for a year when it matches APP_PASSWORD, or the guest
// cookie when it is the code of an active guest (owner's app only).
import { NextResponse } from "next/server";
import { AUTH_COOKIE, authToken, passwordEnabled, sameToken } from "@/lib/auth";
import { GUEST_COOKIE, guestCookie } from "@/lib/guest";
import { studentCourse } from "@/lib/mode";
import { guestByCode } from "@/lib/server/guests";

const COOKIE = { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 365 } as const;

export async function POST(request: Request) {
  if (!passwordEnabled()) return NextResponse.json({ error: "כניסה בסיסמה לא פעילה" }, { status: 404 });
  let password = "";
  try {
    password = String((await request.json())?.password ?? "");
  } catch {
    return NextResponse.json({ error: "בקשה לא תקינה" }, { status: 400 });
  }
  const expected = await authToken(process.env.APP_PASSWORD!);
  const given = await authToken(password);
  if (!sameToken(given, expected)) {
    const guest = studentCourse() ? null : await guestByCode(password).catch(() => null);
    if (guest) {
      const res = NextResponse.json({ ok: true });
      res.cookies.set(GUEST_COOKIE, await guestCookie(guest.id, guest.code_hash, process.env.APP_PASSWORD!), COOKIE);
      res.cookies.delete(AUTH_COOKIE); // one identity per device: the owner's cookie would win
      return res;
    }
    // A short pause makes guessing slow.
    await new Promise((r) => setTimeout(r, 800));
    return NextResponse.json({ error: "סיסמה שגויה" }, { status: 401 });
  }
  const res = NextResponse.json({ ok: true });
  res.cookies.set(AUTH_COOKIE, expected, COOKIE);
  res.cookies.delete(GUEST_COOKIE);
  return res;
}
