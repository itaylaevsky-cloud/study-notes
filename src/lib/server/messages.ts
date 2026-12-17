// Student app messages from staff: saved in study.messages, shown on the map until read, and pushed to
// the phones (with reminders on) of the student, or of everyone.
import "server-only";
import { db, must } from "./db";
import { sendPushTo } from "./push";
import type { NewMessage } from "../messages";

/** kind: "staff" (written on the staff screen) or "winners" (the weekly league announcement). */
export type StudentMessage = { id: number; title: string; body: string; url: string; personal: boolean; sender_name: string; created_at: string; kind?: string };
export type SentMessage = StudentMessage & { to_email: string | null; push: boolean; pushed: number; reads: number };

const SHOW_DAYS = 21;

/** Unread messages for one student (personal ones and those to everyone, last 3 weeks). */
export async function unreadMessages(email: string): Promise<StudentMessage[]> {
  const since = new Date(Date.now() - SHOW_DAYS * 864e5).toISOString();
  const [msgs, reads] = await Promise.all([
    db().from("messages").select("id, title, body, url, to_email, sender_name, created_at, kind").or(`to_email.is.null,to_email.eq."${email.replace(/"/g, "")}"`).gte("created_at", since).order("created_at", { ascending: false }).limit(20),
    db().from("message_reads").select("message_id").eq("email", email).limit(500),
  ]);
  const read = new Set((must(reads) as { message_id: number }[]).map((r) => r.message_id));
  return (must(msgs) as (StudentMessage & { to_email: string | null })[])
    .filter((m) => !read.has(m.id))
    .slice(0, 5)
    .map(({ to_email, ...m }) => ({ ...m, personal: !!to_email }));
}

export async function markRead(id: number, email: string): Promise<void> {
  must(await db().from("message_reads").upsert({ message_id: id, email }, { onConflict: "message_id,email", ignoreDuplicates: true }));
}

/** Saves the message and, if asked, pushes it. Returns how many phones got the notification. */
export async function sendMessage(m: NewMessage & { url: string; kind?: string }, sender: { email: string; name: string }): Promise<{ id: number; pushed: number }> {
  const row = must(
    await db()
      .from("messages")
      .insert({ to_email: m.to, title: m.title, body: m.body, url: m.url, sender_email: sender.email, sender_name: sender.name, push: m.push, kind: m.kind ?? "staff" })
      .select("id")
      .single(),
  ) as { id: number };
  let pushed = 0;
  if (m.push) {
    pushed = await sendPushTo(m.to, { title: m.title, body: m.body, url: m.url || "/", tag: `msg-${row.id}` });
    must(await db().from("messages").update({ pushed }).eq("id", row.id));
  }
  return { id: row.id, pushed };
}

export async function sentMessages(): Promise<SentMessage[]> {
  const msgs = must(await db().from("messages").select("id, to_email, title, body, url, sender_name, push, pushed, created_at").order("created_at", { ascending: false }).limit(50)) as (SentMessage & { to_email: string | null })[];
  if (!msgs.length) return [];
  const reads = must(await db().from("message_reads").select("message_id").in("message_id", msgs.map((m) => m.id)).limit(20000)) as { message_id: number }[];
  const count = new Map<number, number>();
  for (const r of reads) count.set(r.message_id, (count.get(r.message_id) ?? 0) + 1);
  return msgs.map((m) => ({ ...m, personal: !!m.to_email, reads: count.get(m.id) ?? 0 }));
}

export async function deleteMessage(id: number): Promise<void> {
  must(await db().from("messages").delete().eq("id", id));
}

/** Phones with reminders on that belong to a known student (who a push can reach). */
export async function pushReach(): Promise<number> {
  const { count } = await db().from("push_subscriptions").select("endpoint", { count: "exact", head: true }).not("email", "is", null);
  return count ?? 0;
}
