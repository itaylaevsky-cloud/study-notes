// Guests of the owner's app on the server: who is looking, and the list behind the control screen.
import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db, must } from "./db";
import { AUTH_COOKIE, authEnabled, authToken, passwordEnabled, sameToken } from "../auth";
import { codeTag, GUEST_COOKIE, guestCodeHash, newGuestCode, readGuestCookie } from "../guest";
import { studentCourse } from "../mode";

export type Guest = { id: string; name: string; courses: string[] };
export type GuestRow = Guest & { active: boolean; created_at: string; last_seen: string | null; tests: number };

/**
 * The guest behind this request, or null for the owner (and always null in the student app, which has
 * its own sign-in). Anyone who is neither, like a guest who was switched off, is sent to the login page:
 * null must never mean "unknown", because null opens everything.
 */
export const currentGuest = cache(async (): Promise<Guest | null> => {
  if (studentCourse() || !authEnabled()) return null;
  const jar = await cookies();
  const password = process.env.APP_PASSWORD ?? "";
  if (passwordEnabled() && sameToken(jar.get(AUTH_COOKIE)?.value, await authToken(password))) return null;
  const c = passwordEnabled() ? await readGuestCookie(jar.get(GUEST_COOKIE)?.value, password) : null;
  if (!c) redirect("/login");
  const row = must(await db().from("guests").select("id, name, courses, active, code_hash, last_seen").eq("id", c.id).maybeSingle()) as
    | (Guest & { active: boolean; code_hash: string; last_seen: string | null })
    | null;
  if (!row || !row.active || codeTag(row.code_hash) !== c.tag) redirect("/login");
  if (!row.last_seen || Date.now() - new Date(row.last_seen).getTime() > 5 * 60_000) {
    await db().from("guests").update({ last_seen: new Date().toISOString() }).eq("id", row.id);
  }
  return { id: row.id, name: row.name, courses: row.courses };
});

/** May this request see content of this course? */
export async function mayOpen(slug: string): Promise<boolean> {
  const g = await currentGuest();
  return !g || g.courses.includes(slug);
}

/** The active guest a code belongs to (sign in). */
export async function guestByCode(code: string): Promise<{ id: string; code_hash: string } | null> {
  const hash = await guestCodeHash(code);
  if (!hash) return null;
  return must(await db().from("guests").select("id, code_hash").eq("code_hash", hash).eq("active", true).maybeSingle()) as { id: string; code_hash: string } | null;
}

// ---------- The control screen (owner only; the callers check) ----------

export async function listGuests(): Promise<GuestRow[]> {
  const rows = must(await db().from("guests").select("id, name, courses, active, created_at, last_seen").order("created_at")) as Omit<GuestRow, "tests">[];
  return Promise.all(
    rows.map(async (g) => {
      const n = await db().from("guest_attempts").select("id", { count: "exact", head: true }).eq("guest_id", g.id);
      return { ...g, tests: n.count ?? 0 };
    }),
  );
}

export async function courseChoices(): Promise<{ slug: string; name_he: string }[]> {
  return must(await db().from("courses").select("slug, name_he").order("created_at")) as { slug: string; name_he: string }[];
}

/** Returns the code, which is not kept anywhere: this is the only time it can be shown. */
export async function createGuest(name: string, courses: string[]): Promise<{ id: string; code: string }> {
  const code = newGuestCode();
  const row = must(await db().from("guests").insert({ name, courses, code_hash: await guestCodeHash(code) }).select("id").single()) as { id: string };
  return { id: row.id, code };
}

export async function updateGuest(id: string, fields: { name?: string; courses?: string[]; active?: boolean }): Promise<void> {
  must(await db().from("guests").update(fields).eq("id", id));
}

/** A new code. The old one, and every phone signed in with it, stops working. */
export async function resetGuestCode(id: string): Promise<string> {
  const code = newGuestCode();
  must(await db().from("guests").update({ code_hash: await guestCodeHash(code) }).eq("id", id).select("id").single());
  return code;
}

export async function deleteGuest(id: string): Promise<void> {
  must(await db().from("guests").delete().eq("id", id));
}
