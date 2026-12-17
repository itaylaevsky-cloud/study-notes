// Student app, on the phone: sends a summary of this device's progress (stars per stage, XP, practice
// days, calm mode) so the staff screen can show it. Each device has its own id and the server merges
// them per student. Sent only when it changed since the last send (the "2" key makes every device
// send once again after the per-device update).
import type { Progress } from "./localProgress";
import { progressReport } from "./staff";
import { readPrefs } from "./prefs";
import { weekStart, weekXp } from "./leagues";

const SENT = "sn-progress-sent2:";
const DEVICE = "sn-device";

function deviceId(): string {
  let id = localStorage.getItem(DEVICE);
  if (!id || !/^[A-Za-z0-9_-]{8,40}$/.test(id)) {
    const bytes = crypto.getRandomValues(new Uint8Array(12));
    id = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
    localStorage.setItem(DEVICE, id);
  }
  return id;
}

export async function reportProgress(slug: string, p: Progress, today: string): Promise<void> {
  let body: string;
  try {
    const report = progressReport(p, today, readPrefs().calm === "on");
    body = JSON.stringify({ device: deviceId(), report, week: { start: weekStart(today), xp: weekXp(p.xpDays, today) } });
    if (localStorage.getItem(SENT + slug) === body) return;
  } catch {
    return;
  }
  try {
    const res = await fetch("/api/progress", { method: "POST", headers: { "Content-Type": "application/json" }, body });
    if (res.ok) localStorage.setItem(SENT + slug, body);
  } catch {}
}
