// Cloud progress on the server: one record per (email, course slug) in study.cloud_progress. Every
// write merges with what is stored (cloudProgress.ts mergeProgress) and only lands if nobody wrote in
// between (the version column); otherwise it reads again and retries.
import "server-only";
import { createHash } from "node:crypto";
import { db, must } from "./db";
import { EMPTY, type Progress } from "../localProgress";
import { cleanProgress, mergeProgress, sameProgress } from "../cloudProgress";

/** A short tag of the account, so the phone can tell when someone else signed in (the email itself stays off the phone). */
export function ownerTag(email: string): string {
  return createHash("sha256").update(`cloud:${email.toLowerCase()}`).digest("hex").slice(0, 16);
}

async function read(email: string, course: string): Promise<{ data: Progress; version: number } | null> {
  const { data, error } = await db().from("cloud_progress").select("data, version").eq("email", email).eq("course", course).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  return { data: cleanProgress(data.data) ?? EMPTY, version: data.version as number };
}

/** The stored record (empty when there is none). */
export async function loadCloud(email: string, course: string): Promise<Progress> {
  return (await read(email, course))?.data ?? EMPTY;
}

/** Merges `incoming` into the stored record and returns the result. */
export async function mergeCloud(email: string, course: string, incoming: Progress): Promise<Progress> {
  for (let tries = 0; tries < 5; tries++) {
    const row = await read(email, course);
    if (!row) {
      const { error } = await db().from("cloud_progress").insert({ email, course, data: incoming, version: 1 });
      if (!error) return incoming;
      if (error.code !== "23505") throw new Error(error.message); // someone else inserted first: retry
      continue;
    }
    const merged = mergeProgress(row.data, incoming);
    if (sameProgress(merged, row.data)) return row.data;
    const updated = must(
      await db()
        .from("cloud_progress")
        .update({ data: merged, version: row.version + 1, updated_at: new Date().toISOString() })
        .eq("email", email)
        .eq("course", course)
        .eq("version", row.version)
        .select("version"),
    ) as { version: number }[];
    if (updated.length) return merged;
  }
  throw new Error("cloud progress: too many concurrent writes");
}
