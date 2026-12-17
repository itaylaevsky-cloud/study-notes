// Phone notifications (Web Push), as in Recipe Book: the server makes its own key pair once and keeps
// it in study.settings, so there is nothing to set up in Vercel.
import "server-only";
import * as webpush from "web-push";
import { db, must } from "./db";
import { reminderFor, type StreakReport } from "../streakReminder";

type Vapid = { publicKey: string; privateKey: string };
let cached: Vapid | null = null;

async function vapid(): Promise<Vapid> {
  if (cached) return cached;
  const row = must(await db().from("settings").select("value").eq("key", "vapid").maybeSingle()) as { value: Vapid } | null;
  if (row) return (cached = row.value);
  const keys = webpush.generateVAPIDKeys();
  // Two servers starting at once: the first one wins, everyone reads it back.
  await db().from("settings").upsert({ key: "vapid", value: keys }, { onConflict: "key", ignoreDuplicates: true });
  const again = must(await db().from("settings").select("value").eq("key", "vapid").single()) as { value: Vapid };
  return (cached = again.value);
}

export async function publicKey(): Promise<string> {
  return (await vapid()).publicKey;
}

export async function saveSubscription(sub: { endpoint?: string; keys?: { p256dh?: string; auth?: string } }): Promise<void> {
  if (!sub?.endpoint || !sub.keys?.p256dh || !sub.keys?.auth || !/^https:\/\//.test(sub.endpoint)) throw new Error("bad subscription");
  must(await db().from("push_subscriptions").upsert({ endpoint: sub.endpoint, p256dh: sub.keys.p256dh, auth: sub.keys.auth }, { onConflict: "endpoint" }));
}

export async function removeSubscription(endpoint: string): Promise<void> {
  await db().from("push_subscriptions").delete().eq("endpoint", endpoint);
}

export async function subscriptionCount(): Promise<number> {
  const r = await db().from("push_subscriptions").select("endpoint", { count: "exact", head: true });
  return r.count ?? 0;
}

/** Send to every subscribed phone. Never throws; drops phones that unsubscribed. */
export async function notifyAll(msg: { title: string; body: string; url: string; tag?: string }): Promise<number> {
  try {
    const subs = must(await db().from("push_subscriptions").select("endpoint, p256dh, auth")) as { endpoint: string; p256dh: string; auth: string }[];
    if (!subs.length) return 0;
    const keys = await vapid();
    webpush.setVapidDetails("https://github.com/itaylaevsky-cloud/study-notes", keys.publicKey, keys.privateKey);
    let sent = 0;
    await Promise.all(
      subs.map(async (s) => {
        try {
          await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(msg), { TTL: 12 * 60 * 60, urgency: "normal" });
          sent++;
        } catch (e) {
          const code = (e as { statusCode?: number }).statusCode;
          if (code === 404 || code === 410) await removeSubscription(s.endpoint);
          else console.error("push failed", code);
        }
      }),
    );
    return sent;
  } catch (e) {
    console.error(e);
    return 0;
  }
}

// Student app: streak reminders. Each phone's row also holds its last practice day and streak.

type SubRow = { endpoint: string; p256dh: string; auth: string; last_day: string | null; streak: number; reminded_day: string | null };

export async function saveStreakSubscription(sub: { endpoint?: string; keys?: { p256dh?: string; auth?: string } }, report: StreakReport, email: string | null = null): Promise<void> {
  if (!sub?.endpoint || !sub.keys?.p256dh || !sub.keys?.auth || !/^https:\/\//.test(sub.endpoint) || sub.endpoint.length > 1000) throw new Error("bad subscription");
  must(await db().from("push_subscriptions").upsert({ endpoint: sub.endpoint, p256dh: sub.keys.p256dh, auth: sub.keys.auth, ...report, ...(email ? { email } : {}) }, { onConflict: "endpoint" }));
}

/** A phone finished a lesson: update its day and streak (only for a phone that already subscribed).
 *  The signed-in student's email is kept with it, for personal messages from staff. */
export async function reportStreak(endpoint: string, report: StreakReport, email: string | null = null): Promise<void> {
  must(await db().from("push_subscriptions").update({ ...report, ...(email ? { email } : {}) }).eq("endpoint", endpoint));
}

const MESSAGE_LOOK = { icon: "/icons/fourier-192.png", badge: "/icons/fourier-192.png", vibrate: [120, 60, 120], renotify: true };

/** A staff message: to one student's phones (email) or to every phone with an email (null). */
export async function sendPushTo(email: string | null, msg: { title: string; body: string; url: string; tag: string }): Promise<number> {
  try {
    let q = db().from("push_subscriptions").select("endpoint, p256dh, auth");
    q = email ? q.eq("email", email) : q.not("email", "is", null);
    const subs = must(await q) as { endpoint: string; p256dh: string; auth: string }[];
    if (!subs.length) return 0;
    const keys = await vapid();
    const results = await Promise.all(subs.map((s) => send(s, { ...MESSAGE_LOOK, ...msg }, keys)));
    return results.filter(Boolean).length;
  } catch (e) {
    console.error("message push", e);
    return 0;
  }
}

async function send(s: { endpoint: string; p256dh: string; auth: string }, msg: object, keys: Vapid): Promise<boolean> {
  try {
    await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(msg), { TTL: 4 * 60 * 60, urgency: "high", vapidDetails: { subject: "https://github.com/itaylaevsky-cloud/study-notes", ...keys } });
    return true;
  } catch (e) {
    const code = (e as { statusCode?: number }).statusCode;
    if (code === 404 || code === 410) await removeSubscription(s.endpoint);
    else console.error("push failed", code);
    return false;
  }
}

const STREAK_LOOK = { icon: "/icons/fourier-192.png", badge: "/icons/fourier-192.png", vibrate: [180, 90, 180, 90, 180, 400, 180, 90, 180, 90, 180], requireInteraction: true, renotify: true, tag: "streak" };

/** Right after subscribing: one test notification to that phone only. */
export async function testStreakReminder(endpoint: string, url: string): Promise<void> {
  const row = must(await db().from("push_subscriptions").select("endpoint, p256dh, auth").eq("endpoint", endpoint).maybeSingle()) as SubRow | null;
  if (row) await send(row, { ...STREAK_LOOK, title: "🔔 התזכורות פועלות", body: "אם הסטריק יהיה בסכנה, פורייה יזכיר לכם בערב.", url }, await vapid());
}

/** The evening cron in the student app: remind phones whose streak breaks tonight. At most once a day each. */
export async function sendStreakReminders(today: string, url: string): Promise<{ sent: number; phones: number }> {
  const rows = must(await db().from("push_subscriptions").select("endpoint, p256dh, auth, last_day, streak, reminded_day")) as SubRow[];
  const keys = await vapid();
  let sent = 0;
  for (const r of rows) {
    const msg = reminderFor(r, today);
    if (!msg) continue;
    if (await send(r, { ...STREAK_LOOK, ...msg, url }, keys)) {
      sent++;
      await db().from("push_subscriptions").update({ reminded_day: today }).eq("endpoint", r.endpoint);
    }
  }
  return { sent, phones: rows.length };
}
