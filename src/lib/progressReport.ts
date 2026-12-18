// Student app, on the phone: sends a summary of this device's progress (stars per stage, XP, practice
// days, calm mode) so the staff screen can show it. Each device has its own id and the server merges
// them per student. Sent only when it changed since the last send (the "2" key makes every device
// send once again after the per-device update). Once a phone's progress is synced with the cloud, it
// reports as the shared device "cloud-sync" (the merged record, so two synced phones are not added up)
// and asks the server to drop its own old per-device rows, which the merged record already includes.
import type { Progress } from "./localProgress";
import { progressReport } from "./staff";
import { readPrefs } from "./prefs";
import { weekStart, weekXp } from "./leagues";
import { deviceId } from "./device";
import { cloudOwner } from "./cloudSync";

const SENT = "sn-progress-sent2:";
/** The shared device name of every phone whose progress is synced with the cloud (one merged record). */
export const CLOUD_DEVICE = "cloud-sync";

export async function reportProgress(slug: string, p: Progress, today: string): Promise<void> {
  let body: string;
  try {
    const report = progressReport(p, today, readPrefs().calm === "on");
    const synced = !!cloudOwner(slug);
    const device = synced ? CLOUD_DEVICE : deviceId();
    body = JSON.stringify({ device, replaces: synced ? deviceId() : undefined, report, week: { start: weekStart(today), xp: weekXp(p.xpDays, today) } });
    if (localStorage.getItem(SENT + slug) === body) return;
  } catch {
    return;
  }
  try {
    const res = await fetch("/api/progress", { method: "POST", headers: { "Content-Type": "application/json" }, body });
    if (res.ok) localStorage.setItem(SENT + slug, body);
  } catch {}
}
