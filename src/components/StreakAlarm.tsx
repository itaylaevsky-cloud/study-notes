"use client";

// Student app: the ringing alarm clock on the map when the streak breaks tonight (countdown to midnight,
// an alarm sound once a day), and the switch for the evening reminder notification.
import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { btn, card } from "./ui";
import { dayOf, msToMidnight } from "@/lib/roadmap";
import { playAlarm } from "@/lib/sound";
import { currentSubscription, pushSupported, turnOffReminder, turnOnReminder } from "@/lib/streakPush";

const RANG = "sn-alarm-day";

function clock(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(Math.floor(s / 3600))}:${p(Math.floor((s % 3600) / 60))}:${p(s % 60)}`;
}

/** Rings once a day: right away if the phone allows sound, otherwise at the first touch on the page. */
function useRingOnce() {
  useEffect(() => {
    const today = dayOf(new Date());
    try {
      if (localStorage.getItem(RANG) === today) return;
    } catch {
      return;
    }
    let done = false;
    const ring = async () => {
      if (done || !(await playAlarm())) return;
      done = true;
      try {
        localStorage.setItem(RANG, today);
      } catch {}
    };
    // Try now (works if the page was already touched, e.g. coming back from a lesson), else at the first touch.
    const onTouch = () => {
      window.removeEventListener("pointerdown", onTouch);
      void ring();
    };
    window.addEventListener("pointerdown", onTouch);
    void ring().then(() => done && window.removeEventListener("pointerdown", onTouch));
    return () => window.removeEventListener("pointerdown", onTouch);
  }, []);
}

export function StreakAlarm({ streak, href }: { streak: number; href: string }) {
  const [left, setLeft] = useState(() => msToMidnight(new Date()));
  useEffect(() => {
    const t = setInterval(() => setLeft(msToMidnight(new Date())), 1000);
    return () => clearInterval(t);
  }, []);
  useRingOnce();
  const urgent = left < 3 * 3600 * 1000;
  return (
    <Link href={href} className={`${card} streak-alarm rise mt-3 flex items-center gap-3 p-4 ${urgent ? "urgent" : ""}`} onClick={() => void playAlarm()}>
      <span className="alarm-clock" aria-hidden>
        ⏰
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[16px] font-bold" style={{ color: "var(--c-important)" }}>
          עוד רגע תאבדו את הסטריק של {streak} {streak === 1 ? "יום" : "ימים"}!
        </span>
        <span className="mt-0.5 block text-[13.5px] text-muted">הסטריק נשבר בחצות. תרגול קצר אחד מציל אותו.</span>
      </span>
      <span className="alarm-time shrink-0 rounded-xl px-2.5 py-1.5 text-center font-mono text-[17px] font-bold tabular-nums" dir="ltr" aria-label="זמן עד חצות">
        {clock(left)}
      </span>
    </Link>
  );
}

type State = "loading" | "unsupported" | "off" | "on" | "blocked" | "busy";

function useReminderState(): [State, (s: State) => void] {
  const [state, setState] = useState<State>("loading");
  useEffect(() => {
    let live = true;
    (async () => {
      if (!pushSupported()) return "unsupported" as State;
      if (Notification.permission === "denied") return "blocked" as State;
      return ((await currentSubscription()) ? "on" : "off") as State;
    })()
      .catch(() => "off" as State)
      .then((s) => live && setState(s));
    return () => {
      live = false;
    };
  }, []);
  return [state, setState];
}

/** On/off switch for the evening streak reminder (settings screen). */
export function StreakReminderToggle({ slug }: { slug: string }) {
  const [state, setState] = useReminderState();
  const [error, setError] = useState<string | null>(null);
  const on = async () => {
    setState("busy");
    setError(null);
    try {
      setState(await turnOnReminder(slug));
    } catch {
      setError("ההפעלה נכשלה. באייפון צריך קודם להוסיף את האפליקציה למסך הבית ולפתוח אותה משם.");
      setState("off");
    }
  };
  if (state === "loading") return null;
  if (state === "unsupported")
    return <p className="text-[14px] text-muted">הדפדפן הזה לא תומך בהתראות. באייפון: מוסיפים את האפליקציה למסך הבית (שיתוף, הוספה למסך הבית) ופותחים אותה משם.</p>;
  if (state === "blocked") return <p className="text-[14px] text-muted">ההתראות חסומות לאתר הזה. אפשר לאפשר אותן בהגדרות האתר בדפדפן.</p>;
  return (
    <>
      {state === "on" ? (
        <button
          type="button"
          className={`${btn.ghost} w-full`}
          onClick={async () => {
            setState("busy");
            await turnOffReminder().catch(() => {});
            setState("off");
          }}
        >
          כיבוי התזכורת
        </button>
      ) : (
        <button type="button" className={`${btn.primary} w-full`} onClick={on} disabled={state === "busy"}>
          {state === "busy" ? "מפעיל..." : "🔔 הפעלת תזכורת סטריק"}
        </button>
      )}
      {error && (
        <p className="mt-2 text-[14px]" style={{ color: "var(--c-important)" }}>
          {error}
        </p>
      )}
    </>
  );
}

const DISMISS = "sn-reminder-ask";

/** On the map: a one-time offer to turn the reminder on (hidden once on, blocked, or dismissed). */
export function ReminderOffer({ slug }: { slug: string }) {
  const [state, setState] = useReminderState();
  const dismissed = useSyncExternalStore(
    () => () => {},
    () => {
      try {
        return localStorage.getItem(DISMISS) === "1";
      } catch {
        return true;
      }
    },
    () => true,
  );
  const [hidden, setHidden] = useState(false);
  if (dismissed || hidden || state !== "off") return null;
  return (
    <div className={`${card} rise mt-3 flex items-center gap-3 p-3.5`}>
      <span className="text-2xl" aria-hidden>
        🔔
      </span>
      <span className="min-w-0 flex-1 text-[14px]">פורייה יזכיר לכם בערב כשהסטריק בסכנה?</span>
      <button
        type="button"
        className={`${btn.primary} !px-3.5 !py-2 !text-[14px]`}
        onClick={async () => {
          setState("busy");
          try {
            setState(await turnOnReminder(slug));
          } catch {
            setState("off");
            setHidden(true);
          }
        }}
      >
        כן
      </button>
      <button
        type="button"
        className="px-1 text-[13px] text-muted underline"
        onClick={() => {
          try {
            localStorage.setItem(DISMISS, "1");
          } catch {}
          setHidden(true);
        }}
      >
        לא עכשיו
      </button>
    </div>
  );
}
