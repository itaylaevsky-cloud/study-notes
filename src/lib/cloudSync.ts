// Cloud progress, the phone side: sends this phone's record to /api/cloud-progress, which merges it with
// the copy kept for the signed-in email and returns the merged record; the phone merges that into
// whatever it has now (a lesson may have finished meanwhile) and saves it. Runs when the map opens,
// after every lesson and after a reset. Offline or signed out it does nothing and tries again next time.
// `sn-cloud-owner:<slug>` remembers whose account this phone's record was last synced with: when someone
// else signs in on the same phone, the record is replaced by theirs instead of being mixed in.
import { readProgress, writeProgress } from "./localProgress";
import { cleanProgress, mergeProgress, sameProgress } from "./cloudProgress";

const OWNER = (slug: string) => `sn-cloud-owner:${slug}`;
const running = new Map<string, Promise<boolean>>();

/** The account tag this phone's record is synced with, or null before the first sync. */
export function cloudOwner(slug: string): string | null {
  try {
    return localStorage.getItem(OWNER(slug));
  } catch {
    return null;
  }
}

/** One sync at a time per course; true when the record is now the same as the cloud copy. */
export function syncCloud(slug: string): Promise<boolean> {
  const busy = running.get(slug);
  if (busy) return busy.then(() => run(slug));
  const p = run(slug).finally(() => running.delete(slug));
  running.set(slug, p);
  return p;
}

async function run(slug: string): Promise<boolean> {
  try {
    const sent = readProgress(slug);
    const res = await fetch("/api/cloud-progress", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ course: slug, owner: cloudOwner(slug), data: sent }),
    });
    if (!res.ok) return false;
    const body = (await res.json()) as { data?: unknown; owner?: string; replace?: boolean; skipped?: boolean };
    const cloud = cleanProgress(body.data);
    if (body.skipped || !cloud || typeof body.owner !== "string") return false;
    const now = readProgress(slug);
    const next = body.replace ? cloud : mergeProgress(now, cloud);
    if (!sameProgress(now, next)) writeProgress(slug, next);
    localStorage.setItem(OWNER(slug), body.owner);
    return true;
  } catch {
    return false;
  }
}
