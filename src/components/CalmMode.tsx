"use client";

// Student app: the calm learning switch in settings, and a wrapper that hides streak things while it is on.
import type { ReactNode } from "react";
import { readPrefs, savePrefs } from "@/lib/prefs";
import { turnOffReminder } from "@/lib/streakPush";
import { useCalm } from "@/lib/useCalm";

export function CalmModeToggle() {
  const calm = useCalm();
  async function set(on: boolean) {
    savePrefs({ ...readPrefs(), calm: on ? "on" : "off" });
    // Calm mode means no evening reminder: unsubscribe this phone if it was on.
    if (on) await turnOffReminder().catch(() => {});
  }
  return (
    <label className="flex cursor-pointer items-center gap-3">
      <span className="min-w-0 flex-1 text-[15px]">{calm ? "מופעל: בלי סטריק, בלי תזכורות ובלי תחרות" : "כבוי"}</span>
      <input type="checkbox" role="switch" className="h-6 w-11 accent-[var(--accent)]" checked={calm} onChange={(e) => void set(e.target.checked)} aria-label="למידה רגועה" />
    </label>
  );
}

/** Shows its children only when calm mode is off. */
export function HideWhenCalm({ children }: { children: ReactNode }) {
  return useCalm() ? null : <>{children}</>;
}
