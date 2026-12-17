// Student app, on the phone: sends a summary of this phone's progress (stars per stage, XP, streak,
// practice days) so the staff screen can show it. Sent only when it changed since the last send.
import type { Progress } from "./localProgress";
import { progressReport } from "./staff";

const SENT = "sn-progress-sent:";

export async function reportProgress(slug: string, p: Progress, today: string): Promise<void> {
  const report = progressReport(p, today);
  const body = JSON.stringify({ report });
  try {
    if (localStorage.getItem(SENT + slug) === body) return;
  } catch {
    return;
  }
  try {
    const res = await fetch("/api/progress", { method: "POST", headers: { "Content-Type": "application/json" }, body });
    if (res.ok) localStorage.setItem(SENT + slug, body);
  } catch {}
}
