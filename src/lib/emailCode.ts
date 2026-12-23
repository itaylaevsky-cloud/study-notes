// Sign-in with a one-time code sent by email, for anyone on the course list (students whose Google
// sign-in does not work, staff whose university address is not a Google account, e.g. tauex).
// Pure helpers; the database and mail parts are in server/emailCode.ts.

export const CODE_MINUTES = 10;
export const MAX_TRIES = 5;
export const RESEND_SECONDS = 60;
export const MAX_PER_HOUR = 5;

/** On when the mail script is set up and the session secret (Google sign-in) exists. */
export function emailCodeEnabled(): boolean {
  return !!(process.env.MAIL_SCRIPT_URL?.trim() && process.env.MAIL_SCRIPT_SECRET?.trim() && process.env.GOOGLE_CLIENT_SECRET?.trim());
}

/** A plain-looking email, lower case and trimmed, or null. */
export function cleanEmail(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const e = v.trim().toLowerCase();
  return e.length <= 120 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) ? e : null;
}

/** Codes go only to university addresses. The mail script (mail/apps-script.gs) has the same rule. */
export function isUniversityEmail(email: string): boolean {
  return /^[^\s@]+@([a-z0-9-]+\.)*tau\.ac\.il$/.test(email);
}

/** Six random digits, evenly spread (no modulo bias). */
export function makeCode(): string {
  const buf = new Uint32Array(1);
  for (;;) {
    crypto.getRandomValues(buf);
    if (buf[0] < 4_294_000_000) return String(buf[0] % 1_000_000).padStart(6, "0");
  }
}

/** The code as the user typed it: digits only, exactly six. */
export function cleanCode(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const d = v.replace(/\D/g, "");
  return d.length === 6 ? d : null;
}

/** Keyed hash of a code, tied to its email, so a leaked table row is useless. */
export async function hashCode(email: string, code: string, secret: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(`study-notes-code:${secret}`), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${email}\n${code}`)));
  return Array.from(sig, (b) => b.toString(16).padStart(2, "0")).join("");
}

export type SendState = { sent_at: string; hour_start: string; sent_in_hour: number } | null;

/** May a new code be sent now? Returns seconds to wait, or 0. */
export function waitBeforeSend(row: SendState, now = Date.now()): number {
  if (!row) return 0;
  const since = (now - Date.parse(row.sent_at)) / 1000;
  if (since < RESEND_SECONDS) return Math.ceil(RESEND_SECONDS - since);
  const hour = (now - Date.parse(row.hour_start)) / 1000;
  if (hour < 3600 && row.sent_in_hour >= MAX_PER_HOUR) return Math.ceil(3600 - hour);
  return 0;
}
