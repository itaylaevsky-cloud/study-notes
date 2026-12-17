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
function useRingOnce(enabled = true) {
  useEffect(() => {
    if (!enabled) return;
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
  }, [enabled]);
}

/** The alarm card. `preview` (the guide screen): no sound, no link, a fixed time left. */
export function StreakAlarm({ streak, href, preview }: { streak: number; href: string; preview?: number }) {
  const [left, setLeft] = useState(() => preview ?? msToMidnight(new Date()));
  useEffect(() => {
    if (preview !== undefined) return;
    const t = setInterval(() => setLeft(msToMidnight(new Date())), 1000);
    return () => clearInterval(t);
  }, [preview]);
  useRingOnce(preview === undefined);
  const urgent = left < 3 * 3600 * 1000;
  const Tag = preview !== undefined ? "div" : Link;
  return (
    <Tag href={href} className={`${card} streak-alarm rise mt-3 flex items-center gap-3 p-4 ${urgent ? "urgent" : ""}`} onClick={preview !== undefined ? undefined : () => void playAlarm()}>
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
    </Tag>
  );
}

type State = "loading" | "unsupported" | "off" | "on" | "blocked" | "busy";

async function readState(): Promise<State> {
  if (!pushSupported()) return "unsupported";
  if (Notification.permission === "denied") return "blocked";
  return (await currentSubscription()) ? "on" : "off";
}

/** The reminder's state on this phone. Checked again whenever the app comes back to the front,
 * so allowing notifications in the phone's settings and returning shows the "turn on" button again. */
function useReminderState(): [State, (s: State) => void] {
  const [state, setState] = useState<State>("loading");
  useEffect(() => {
    let live = true;
    const check = () => {
      readState()
        .catch(() => "off" as State)
        .then((s) => live && setState((old) => (old === "busy" ? old : s)));
    };
    check();
    const onVisible = () => document.visibilityState === "visible" && check();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", check);
    return () => {
      live = false;
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", check);
    };
  }, []);
  return [state, setState];
}

/** What to do after notifications were blocked: the browser will not ask again, so it is done in settings. */
function BlockedHelp() {
  const [open, setOpen] = useState(false);
  return (
    <div className="text-[14px]">
      <p className="text-muted">ההתראות חסומות, ולכן הטלפון לא מציג יותר את חלון האישור. אפשר לאשר אותן בהגדרות, ולחזור לכאן.</p>
      <button type="button" className="mt-1 font-semibold text-accent underline" onClick={() => setOpen((o) => !o)}>
        {open ? "הסתרת ההסבר" : "איך מאשרים?"}
      </button>
      {open && (
        <ul className="mt-2 list-disc space-y-1.5 ps-5">
          <li>
            <b>אנדרואיד, אפליקציה במסך הבית:</b> לחיצה ארוכה על האייקון של פורייה, “פרטי האפליקציה”, “התראות”, ולהפעיל.
          </li>
          <li>
            <b>אנדרואיד, בדפדפן Chrome:</b> לחיצה על הסמל משמאל לכתובת האתר, “הרשאות” (או “הגדרות אתר”), “התראות”, “אישור”.
          </li>
          <li>
            <b>אייפון:</b> ההגדרות של הטלפון, “עדכונים” (Notifications), לבחור את האפליקציה ולהפעיל “אפשר עדכונים”.
          </li>
        </ul>
      )}
      <p className="mt-2 text-[13px] text-muted">כשתחזרו לאפליקציה, כפתור ההפעלה יופיע כאן מעצמו.</p>
    </div>
  );
}

/** On/off switch for the evening streak reminder (settings screen). */
export function StreakReminderToggle({ slug }: { slug: string }) {
  const [state, setState] = useReminderState();
  const [error, setError] = useState<string | null>(null);
  const on = async () => {
    setState("busy");
    setError(null);
    try {
      const s = await turnOnReminder(slug);
      setState(s);
      if (s === "off") setError("לא אישרתם את ההתראות. אפשר ללחוץ שוב ולבחור \"אישור\".");
    } catch {
      setError("ההפעלה נכשלה. באייפון צריך קודם להוסיף את האפליקציה למסך הבית ולפתוח אותה משם.");
      setState("off");
    }
  };
  if (state === "loading") return null;
  if (state === "unsupported")
    return <p className="text-[14px] text-muted">הדפדפן הזה לא תומך בהתראות. באייפון: מוסיפים את האפליקציה למסך הבית (שיתוף, הוספה למסך הבית) ופותחים אותה משם.</p>;
  if (state === "blocked") return <BlockedHelp />;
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

const SNOOZE = "sn-reminder-ask";
const SNOOZE_DAYS = 3;

function snoozed(): boolean {
  try {
    const until = Number(localStorage.getItem(SNOOZE));
    return Number.isFinite(until) && until > Date.now();
  } catch {
    return false;
  }
}

/** On the map: an offer to turn the reminder on. "Not now" hides it for 3 days; declining or blocking keeps it,
 * with a way to try again (or, when blocked, how to allow notifications in the phone's settings). */
export function ReminderOffer({ slug }: { slug: string }) {
  const [state, setState] = useReminderState();
  const [later, setLater] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const hiddenBySnooze = useSyncExternalStore(
    () => () => {},
    snoozed,
    () => true,
  );
  if (later || hiddenBySnooze || !(state === "off" || state === "busy" || state === "blocked")) return null;
  return (
    <div className={`${card} rise mt-3 p-3.5`}>
      <div className="flex items-center gap-3">
        <span className="text-2xl" aria-hidden>
          🔔
        </span>
        <span className="min-w-0 flex-1 text-[14px]">פורייה יזכיר לכם בערב כשהסטריק בסכנה?</span>
        {state !== "blocked" && (
          <button
            type="button"
            className={`${btn.primary} !px-3.5 !py-2 !text-[14px]`}
            disabled={state === "busy"}
            onClick={async () => {
              setState("busy");
              setNote(null);
              try {
                const s = await turnOnReminder(slug);
                setState(s);
                if (s === "off") setNote("לא אישרתם את ההתראות. אפשר ללחוץ שוב ולבחור \"אישור\".");
              } catch {
                setState("off");
                setNote("ההפעלה נכשלה. באייפון צריך קודם להוסיף את האפליקציה למסך הבית ולפתוח אותה משם.");
              }
            }}
          >
            {state === "busy" ? "..." : "כן"}
          </button>
        )}
        <button
          type="button"
          className="px-1 text-[13px] text-muted underline"
          onClick={() => {
            try {
              localStorage.setItem(SNOOZE, String(Date.now() + SNOOZE_DAYS * 86400000));
            } catch {}
            setLater(true);
          }}
        >
          לא עכשיו
        </button>
      </div>
      {note && <p className="mt-2 text-[13.5px]" style={{ color: "var(--c-important)" }}>{note}</p>}
      {state === "blocked" && (
        <div className="mt-2">
          <BlockedHelp />
        </div>
      )}
    </div>
  );
}
