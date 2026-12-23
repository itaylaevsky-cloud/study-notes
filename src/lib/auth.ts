// One shared password for the whole app (APP_PASSWORD in Vercel). The cookie holds a hash of the
// password, never the password itself; changing the password logs every device out.
// The student app can also sign in with Google (src/lib/googleAuth.ts); either way lets you in.
// Runs in the proxy and in route handlers, so only Web APIs here.
import { googleEnabled } from "./googleAuth";
import { studentCourse } from "./mode";

export const AUTH_COOKIE = "sn_auth";

/** The shared password lets you in. Not in the student app once Google sign-in is on: there only
 *  Google accounts on the course list enter, and staff come from the list, so an old password cookie
 *  (or a password that got around) neither lets anyone in nor makes them staff. */
export function passwordEnabled(): boolean {
  if (!process.env.APP_PASSWORD?.trim()) return false;
  return !(studentCourse() && googleEnabled());
}

/** Some way of signing in is set up; with none the app stays open. */
export function authEnabled(): boolean {
  return passwordEnabled() || googleEnabled();
}

export async function authToken(password: string): Promise<string> {
  const data = new TextEncoder().encode(`study-notes:${password.trim()}`);
  const hash = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Constant-time-ish string compare (both are hex hashes of the same length). */
export function sameToken(a: string | undefined, b: string): boolean {
  if (!a || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** Paths that stay open: the login itself, files the browser fetches for the installed app, and the
 *  server-to-server routes that carry their own secret (cron, backup, figure upload). */
export function isPublicPath(path: string): boolean {
  return (
    path === "/login" ||
    path === "/login/code" ||
    path === "/login/staff" ||
    path === "/api/auth/email/start" ||
    path === "/api/auth/email/verify" ||
    path === "/privacy" ||
    path === "/api/login" ||
    path === "/api/auth/google" ||
    path === "/api/auth/callback" ||
    path === "/api/auth/logout" ||
    path === "/manifest.webmanifest" ||
    path === "/sw.js" ||
    path === "/icon.png" ||
    path === "/apple-icon.png" ||
    path.startsWith("/icons/") ||
    path.startsWith("/_next/") ||
    path.startsWith("/api/cron/") ||
    path === "/api/backup/export" ||
    path === "/api/fig/upload"
  );
}
