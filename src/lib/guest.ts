// Guests of the owner's app: a person Itay lets in with a code of their own (study.guests, migration 024).
// The cookie names the guest and carries a signature made with APP_PASSWORD, so it cannot be made up.
// Whether the guest is still active, and which courses are open, is read from the database on every
// request (server/guests.ts). Runs in the proxy too, so only Web APIs here. Tested in tests/guest.test.ts.

export const GUEST_COOKIE = "sn_guest";

// No 0/o, 1/l/i: easy to read out and to type.
const ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";
const CODE_LENGTH = 12;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

const hex = (b: ArrayBuffer) => Array.from(new Uint8Array(b), (x) => x.toString(16).padStart(2, "0")).join("");
const utf8 = (s: string) => new TextEncoder().encode(s);

/** A new code, e.g. "k7mf-2qxr-9thw" (about 59 bits, far too many to guess). */
export function newGuestCode(): string {
  let out = "";
  while (out.length < CODE_LENGTH) {
    // 248 = 8 * 31: bytes above it are skipped so every letter is equally likely.
    for (const b of crypto.getRandomValues(new Uint8Array(24))) if (b < 248 && out.length < CODE_LENGTH) out += ALPHABET[b % ALPHABET.length];
  }
  return out.replace(/(.{4})(?=.)/g, "$1-");
}

/** What is stored for a code. Capital letters, spaces and dashes do not matter; null = not shaped like a code. */
export async function guestCodeHash(code: string): Promise<string | null> {
  const c = code.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (c.length !== CODE_LENGTH) return null;
  return hex(await crypto.subtle.digest("SHA-256", utf8(`study-notes-guest:${c}`)));
}

/** The part of the code's hash that the cookie carries: a new code makes the old cookie stop working. */
export const codeTag = (codeHash: string) => codeHash.slice(0, 16);

async function key(password: string) {
  return crypto.subtle.importKey("raw", utf8(`guest-cookie:${password.trim()}`), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}

export async function guestCookie(id: string, codeHash: string, password: string): Promise<string> {
  const body = `${id}.${codeTag(codeHash)}`;
  return `${body}.${hex(await crypto.subtle.sign("HMAC", await key(password), utf8(body)))}`;
}

/** The guest a cookie names, if the signature is ours. Says nothing about being active: that is in the database. */
export async function readGuestCookie(value: string | undefined, password: string): Promise<{ id: string; tag: string } | null> {
  const [id, tag, sig, extra] = (value ?? "").split(".");
  if (extra !== undefined || !UUID.test(id) || !/^[0-9a-f]{16}$/.test(tag ?? "") || !/^[0-9a-f]{64}$/.test(sig ?? "")) return null;
  const bytes = Uint8Array.from(sig.match(/../g)!, (x) => parseInt(x, 16));
  return (await crypto.subtle.verify("HMAC", await key(password), bytes, utf8(`${id}.${tag}`))) ? { id, tag } : null;
}

/** The only paths a guest may use; anything not listed here is refused, so a new owner screen is closed by default.
 *  Which courses are open is checked by the pages themselves (server/courseAccess.ts, server/guests.ts). */
export function guestMayUse(method: string, path: string): boolean {
  if (method === "POST") return path === "/api/attempt" || /^\/api\/pdf\/[^/]+$/.test(path);
  if (method !== "GET" && method !== "HEAD") return false;
  return (
    path === "/" ||
    path === "/settings" ||
    /^\/c\/[^/]+(\/(sheet|test|topics|pdf))?$/.test(path) ||
    /^\/s\/[^/]+$/.test(path) ||
    /^\/api\/fig\/[0-9a-f-]{36}$/i.test(path) ||
    /^\/api\/pdf\/[^/]+(\/file)?$/.test(path)
  );
}

/** A tidy name and a list of real course slugs, or an error text for the control screen. */
export function checkGuest(name: unknown, courses: unknown, known: string[]): { name: string; courses: string[] } | { error: string } {
  const n = typeof name === "string" ? name.replace(/\s+/g, " ").trim() : "";
  if (!n) return { error: "צריך לכתוב שם" };
  if (n.length > 40) return { error: "השם ארוך מדי" };
  if (!Array.isArray(courses) || courses.some((c) => typeof c !== "string" || !known.includes(c))) return { error: "קורס לא מוכר" };
  return { name: n, courses: known.filter((c) => courses.includes(c)) };
}
