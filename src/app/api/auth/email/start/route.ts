// Email-code sign-in, step 1: send a code to the address if it is on the course list.
// An address that is not on the list gets the same "sent" answer, so nobody is told who is listed.
import { cleanEmail, emailCodeEnabled, isUniversityEmail } from "@/lib/emailCode";
import { startCode } from "@/lib/server/emailCode";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!emailCodeEnabled()) return Response.json({ error: "הכניסה עם קוד עוד לא הופעלה" }, { status: 404 });
  const body = await request.json().catch(() => ({}));
  const email = cleanEmail(body?.email);
  if (!email) return Response.json({ error: "כתובת המייל לא תקינה" }, { status: 400 });
  if (!isUniversityEmail(email)) return Response.json({ error: "צריך את המייל של האוניברסיטה, שמסתיים ב-tau.ac.il" }, { status: 400 });
  try {
    const { wait } = await startCode(email);
    if (wait) return Response.json({ error: wait > 90 ? `נשלחו כבר כמה קודים. אפשר לבקש שוב בעוד ${Math.ceil(wait / 60)} דקות` : `אפשר לבקש קוד חדש בעוד ${wait} שניות`, wait }, { status: 429 });
    return Response.json({ ok: true });
  } catch (e) {
    console.error("email code start", e);
    return Response.json({ error: "שליחת המייל נכשלה. נסו שוב בעוד רגע" }, { status: 500 });
  }
}
