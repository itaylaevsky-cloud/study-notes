// GET: the public key phones subscribe with. POST: save a subscription. DELETE: remove one.
// POST ?test=1 also sends a test notification right away.
import { notifyAll, publicKey, removeSubscription, saveSubscription } from "@/lib/server/push";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return Response.json({ publicKey: await publicKey() });
  } catch (e) {
    console.error(e);
    return Response.json({ error: "שגיאה בשרת" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const sub = await request.json();
    await saveSubscription(sub);
    if (new URL(request.url).searchParams.get("test")) {
      await notifyAll({ title: "סיכומים", body: "התזכורות פועלות. כל ערב תקבל תזכורת אם עוד לא עשית מבחן חזרה.", url: "/", tag: "study-test" });
    }
    return Response.json({ ok: true });
  } catch (e) {
    console.error(e);
    return Response.json({ error: "ההרשמה נכשלה" }, { status: 400 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { endpoint } = await request.json();
    if (typeof endpoint === "string") await removeSubscription(endpoint);
    return Response.json({ ok: true });
  } catch {
    return Response.json({ ok: true });
  }
}
