// Staff email-code sign-in, step 2: check the code and set the same session cookie as Google sign-in.
import { NextResponse } from "next/server";
import { cleanCode, cleanEmail, emailCodeEnabled } from "@/lib/emailCode";
import { SESSION_DAYS, USER_COOKIE, safeNext, signSession } from "@/lib/googleAuth";
import { verifyCode } from "@/lib/server/emailCode";
import { recordStudentLogin } from "@/lib/server/students";

export const dynamic = "force-dynamic";

const MESSAGES = {
  wrong: "הקוד לא נכון. בדקו ונסו שוב",
  expired: "הקוד פג תוקף. בקשו קוד חדש",
  tries: "יותר מדי ניסיונות. בקשו קוד חדש",
};

export async function POST(request: Request) {
  if (!emailCodeEnabled()) return Response.json({ error: "הכניסה עם קוד עוד לא הופעלה" }, { status: 404 });
  const body = await request.json().catch(() => ({}));
  const email = cleanEmail(body?.email);
  const code = cleanCode(body?.code);
  if (!email || !code) return Response.json({ error: "צריך מייל וקוד בן 6 ספרות" }, { status: 400 });
  try {
    const r = await verifyCode(email, code);
    if (!r.ok) return Response.json({ error: MESSAGES[r.error], code: r.error }, { status: 400 });
    await recordStudentLogin(r.email, r.name).catch((e) => console.error("record login", e));
    const exp = Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000;
    const res = NextResponse.json({ ok: true, next: safeNext(typeof body?.next === "string" ? body.next : "/") });
    res.cookies.set(USER_COOKIE, await signSession({ email: r.email, name: r.name, exp }, process.env.GOOGLE_CLIENT_SECRET!.trim()), {
      httpOnly: true,
      secure: true,
      sameSite: "lax",
      path: "/",
      maxAge: SESSION_DAYS * 24 * 60 * 60,
    });
    return res;
  } catch (e) {
    console.error("email code verify", e);
    return Response.json({ error: "הבדיקה נכשלה. נסו שוב" }, { status: 500 });
  }
}
