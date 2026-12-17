// Sign in with Google, limited to university accounts (student app).
// On when GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET are set. Who may enter:
//   - any verified Google account whose email ends with a domain in ALLOWED_EMAIL_DOMAINS
//     (default "mail.tau.ac.il", comma separated), and
//   - any email listed in ALLOWED_EMAILS (comma separated), for the owner or guests.
// When the course list (study.roster) has rows, a domain email must also be on it, and an email on the
// list may enter from any domain (staff with tauex addresses). Checked in the callback.
// The session cookie holds the email, name and expiry, signed with HMAC-SHA256. The key is derived
// from GOOGLE_CLIENT_SECRET, so a new client secret logs every device out.
// Web APIs only: used in the proxy, route handlers and the tests.

export const USER_COOKIE = "sn_user";
export const OAUTH_COOKIE = "sn_oauth";
export const SESSION_DAYS = 120;

export type Session = { email: string; name: string; exp: number };

export function googleEnabled(): boolean {
  return !!(process.env.GOOGLE_CLIENT_ID?.trim() && process.env.GOOGLE_CLIENT_SECRET?.trim());
}

function list(v: string | undefined): string[] {
  return (v ?? "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}

export function allowedDomains(): string[] {
  const d = list(process.env.ALLOWED_EMAIL_DOMAINS);
  return d.length ? d : ["mail.tau.ac.il"];
}

/** Addresses that may always enter (ALLOWED_EMAILS), past the domain and the course list. */
export function extraEmails(): string[] {
  return list(process.env.ALLOWED_EMAILS);
}

/** May this email enter? Domain match is exact (no subdomains, no look-alikes). */
export function emailAllowed(email: string, domains = allowedDomains(), extra = extraEmails()): boolean {
  const e = email.trim().toLowerCase();
  const at = e.lastIndexOf("@");
  if (at < 1 || at === e.length - 1) return false;
  if (extra.includes(e)) return true;
  return domains.includes(e.slice(at + 1));
}

// ---------- base64url and HMAC ----------

function b64url(bytes: Uint8Array): string {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function unb64url(s: string): Uint8Array {
  const pad = s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4);
  const bin = atob(pad);
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

async function hmac(secret: string, data: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(`study-notes-session:${secret}`),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return b64url(new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(data))));
}

function same(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function signSession(s: Session, secret: string): Promise<string> {
  const body = b64url(new TextEncoder().encode(JSON.stringify(s)));
  return `${body}.${await hmac(secret, body)}`;
}

export async function readSession(cookie: string | undefined, secret: string, now = Date.now()): Promise<Session | null> {
  if (!cookie || !secret) return null;
  const dot = cookie.indexOf(".");
  if (dot < 1) return null;
  const body = cookie.slice(0, dot);
  if (!same(cookie.slice(dot + 1), await hmac(secret, body))) return null;
  try {
    const s = JSON.parse(new TextDecoder().decode(unb64url(body))) as Session;
    if (typeof s.email !== "string" || typeof s.exp !== "number" || s.exp < now) return null;
    return { email: s.email, name: typeof s.name === "string" ? s.name : "", exp: s.exp };
  } catch {
    return null;
  }
}

/** The session of a request's cookie, or null (also null when Google sign-in is off). */
export async function sessionFrom(cookie: string | undefined): Promise<Session | null> {
  if (!googleEnabled()) return null;
  return readSession(cookie, process.env.GOOGLE_CLIENT_SECRET!.trim());
}

/** A random URL-safe value for state and nonce. */
export function randomToken(): string {
  return b64url(crypto.getRandomValues(new Uint8Array(24)));
}

/** Where to go after login: only a path on this site. */
export function safeNext(next: string | null | undefined): string {
  return next && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next : "/";
}

// ---------- the ID token ----------

export type IdClaims = {
  iss?: string;
  aud?: string;
  exp?: number;
  nonce?: string;
  email?: string;
  email_verified?: boolean | string;
  hd?: string;
  name?: string;
};

/** Payload of a JWT. The token comes straight from Google's token endpoint over TLS (server to
 *  server), so Google's docs allow using it without checking the signature; the claims are still checked. */
export function decodeIdToken(token: string): IdClaims | null {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  try {
    return JSON.parse(new TextDecoder().decode(unb64url(parts[1]))) as IdClaims;
  } catch {
    return null;
  }
}

export type ClaimError = "invalid" | "unverified" | "domain";

/** Checks the claims; returns the signed-in person or why not. */
export function checkClaims(
  c: IdClaims | null,
  /** anyDomain: skip the domain check (the callback then decides with the course list). */
  opts: { clientId: string; nonce: string; now?: number; domains?: string[]; extra?: string[]; anyDomain?: boolean },
): { ok: true; email: string; name: string } | { ok: false; error: ClaimError } {
  const now = Math.floor((opts.now ?? Date.now()) / 1000);
  if (!c) return { ok: false, error: "invalid" };
  if (c.iss !== "https://accounts.google.com" && c.iss !== "accounts.google.com") return { ok: false, error: "invalid" };
  if (c.aud !== opts.clientId) return { ok: false, error: "invalid" };
  if (typeof c.exp !== "number" || c.exp < now) return { ok: false, error: "invalid" };
  if (!opts.nonce || c.nonce !== opts.nonce) return { ok: false, error: "invalid" };
  if (typeof c.email !== "string") return { ok: false, error: "invalid" };
  if (c.email_verified !== true && c.email_verified !== "true") return { ok: false, error: "unverified" };
  const email = c.email.trim().toLowerCase();
  if (!opts.anyDomain && !emailAllowed(email, opts.domains, opts.extra)) return { ok: false, error: "domain" };
  return { ok: true, email, name: typeof c.name === "string" ? c.name.slice(0, 120) : "" };
}

/** Hebrew text for the login page's ?error=. */
export function loginError(code: string | null | undefined): string | null {
  switch (code) {
    case "domain":
      return "אפשר להיכנס רק עם חשבון האוניברסיטה (‎@mail.tau.ac.il). נסו שוב ובחרו את החשבון הזה.";
    case "roster":
      return "החשבון הזה לא נמצא ברשימת הסטודנטים של הקורס. אם אתם רשומים לקורס, פנו למתרגל.";
    case "unverified":
      return "כתובת המייל של החשבון לא מאומתת אצל Google.";
    case "cancelled":
      return "הכניסה בוטלה.";
    case "expired":
      return "הכניסה לקחה יותר מדי זמן. נסו שוב.";
    case null:
    case undefined:
    case "":
      return null;
    default:
      return "הכניסה נכשלה. נסו שוב.";
  }
}
