// Database and mail side of the email-code sign-in. Codes go only to addresses on the course list
// (study.roster), students and staff alike. The code only proves who it is: staff rights still come from
// the role in the list (server/staff.ts). The mail is sent by an
// Apps Script web app in the owner's Gmail (free, see mail/README.md).
import "server-only";
import { db } from "./db";
import { CODE_MINUTES, MAX_PER_HOUR, MAX_TRIES, hashCode, makeCode, waitBeforeSend, type SendState } from "../emailCode";

const secret = () => process.env.GOOGLE_CLIENT_SECRET!.trim();

type RosterRow = { email: string; first_name: string; last_name: string };

async function rosterRow(email: string): Promise<RosterRow | null> {
  const { data, error } = await db().from("roster").select("email, first_name, last_name").eq("email", email).maybeSingle();
  if (error) throw new Error(error.message);
  return data as RosterRow | null;
}

async function sendMail(to: string, code: string): Promise<void> {
  const res = await fetch(process.env.MAIL_SCRIPT_URL!.trim(), {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({ secret: process.env.MAIL_SCRIPT_SECRET!.trim(), to, code, minutes: CODE_MINUTES, app: process.env.NEXT_PUBLIC_APP_NAME || "FourierLingo" }),
    redirect: "follow",
    cache: "no-store",
  });
  const body = (await res.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
  if (!res.ok || !body?.ok) throw new Error(`mail script: ${res.status} ${body?.error ?? ""}`);
}

/** Sends a new code when the email is on the course list. Otherwise does nothing, and the screen says the same. */
export async function startCode(email: string): Promise<{ wait: number }> {
  if (!(await rosterRow(email))) return { wait: 0 };
  const { data } = await db().from("login_codes").select("sent_at, hour_start, sent_in_hour").eq("email", email).maybeSingle();
  const prev = data as SendState;
  const wait = waitBeforeSend(prev);
  if (wait) return { wait };
  const now = Date.now();
  const newHour = !prev || now - Date.parse(prev.hour_start) >= 3600_000;
  const code = makeCode();
  const { error } = await db()
    .from("login_codes")
    .upsert({
      email,
      code_hash: await hashCode(email, code, secret()),
      expires_at: new Date(now + CODE_MINUTES * 60_000).toISOString(),
      tries: 0,
      sent_at: new Date(now).toISOString(),
      hour_start: newHour ? new Date(now).toISOString() : prev!.hour_start,
      sent_in_hour: newHour ? 1 : Math.min(prev!.sent_in_hour + 1, MAX_PER_HOUR),
    });
  if (error) throw new Error(error.message);
  await sendMail(email, code);
  return { wait: 0 };
}

export type VerifyResult = { ok: true; email: string; name: string } | { ok: false; error: "wrong" | "expired" | "tries" };

/** Checks a code. A right code is used up; every wrong one counts toward MAX_TRIES. */
export async function verifyCode(email: string, code: string): Promise<VerifyResult> {
  const { data, error } = await db().from("login_codes").select("code_hash, expires_at, tries").eq("email", email).maybeSingle();
  if (error) throw new Error(error.message);
  const row = data as { code_hash: string; expires_at: string; tries: number } | null;
  if (!row || row.code_hash === "") return { ok: false, error: "expired" };
  if (Date.parse(row.expires_at) < Date.now()) return { ok: false, error: "expired" };
  if (row.tries >= MAX_TRIES) return { ok: false, error: "tries" };
  // Count the try before checking, and only if nobody else counted one meanwhile, so many requests
  // at once cannot get extra guesses.
  const counted = await db().from("login_codes").update({ tries: row.tries + 1 }).eq("email", email).eq("code_hash", row.code_hash).eq("tries", row.tries).select("email");
  if (counted.error) throw new Error(counted.error.message);
  if (!counted.data?.length) return { ok: false, error: "wrong" };
  if ((await hashCode(email, code, secret())) !== row.code_hash) {
    return { ok: false, error: row.tries + 1 >= MAX_TRIES ? "tries" : "wrong" };
  }
  // Used up: keep the row for the send limits, but no code can match an empty hash.
  await db().from("login_codes").update({ code_hash: "", expires_at: new Date().toISOString() }).eq("email", email);
  const person = await rosterRow(email);
  if (!person) return { ok: false, error: "expired" };
  return { ok: true, email, name: `${person.first_name} ${person.last_name}`.trim() };
}
