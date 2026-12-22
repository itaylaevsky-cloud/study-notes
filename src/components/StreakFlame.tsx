"use client";

// The streak flame (SVG, three layers that flicker on their own beat) and the full-screen streak
// screen shown after the first finished task of a day: the flame ignites, the day count rolls from
// yesterday's number to today's, sparks burst, and today's dot in the week lights up.
// Animations live in globals.css (.flame-svg, .streak-screen ...); with animations off every part
// simply shows its final state.
import { useEffect, useState } from "react";
import { STREAK_LEAD, playStreak } from "@/lib/sound";
import { GOLD_STREAK } from "@/lib/roadmap";
import { Fourier } from "./Fourier";

const WEEKDAY = ["א", "ב", "ג", "ד", "ה", "ו", "ש"];

/** The flame drawing. `size` is its height in px. */
export function FlameSvg({ size = 160, className = "" }: { size?: number; className?: string }) {
  return (
    <svg className={`flame-svg ${className}`} width={(size * 120) / 150} height={size} viewBox="0 0 120 150" aria-hidden>
      <defs>
        <linearGradient id="fl-outer" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#ff4b1f" />
          <stop offset="0.6" stopColor="#ff8a1f" />
          <stop offset="1" stopColor="#ffb648" />
        </linearGradient>
        <linearGradient id="fl-mid" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#ff9d1c" />
          <stop offset="1" stopColor="#ffd44a" />
        </linearGradient>
        <linearGradient id="fl-core" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#fff3b0" />
          <stop offset="1" stopColor="#fffbe6" />
        </linearGradient>
      </defs>
      <path
        className="fl-outer"
        fill="url(#fl-outer)"
        d="M60 4 C70 30 98 48 101 86 C104 122 84 147 60 147 C36 147 15 123 19 88 C21 66 35 55 39 37 C46 54 51 59 54 64 C57 43 51 25 60 4 Z"
      />
      <path
        className="fl-mid"
        fill="url(#fl-mid)"
        d="M61 48 C67 66 86 80 86 105 C86 129 73 142 60 142 C47 142 34 129 35 108 C36 92 47 84 49 73 C54 84 57 87 58 89 C61 76 56 63 61 48 Z"
      />
      <path className="fl-core" fill="url(#fl-core)" d="M60 90 C65 101 73 110 73 123 C73 135 67 141 60 141 C53 141 47 135 47 125 C47 114 56 106 60 90 Z" />
    </svg>
  );
}

// Day counts that get their own line.
const MILESTONES: Record<number, string> = {
  3: "3 ימים! פורייה כבר זהוב ✨",
  5: "5 ימים ברצף, חצי דרך לעשרה!",
  7: "שבוע שלם ברצף! 🎉",
  10: "10 ימים! הטור שלכם מתכנס במידה שווה.",
  14: "שבועיים ברצף, זה כבר הרגל!",
  21: "3 שבועות ברצף! אגדה.",
  30: "חודש שלם! פורייה מוריד בפניכם את הכובע.",
  50: "50 ימים! אין מילים.",
  100: "100 ימים. ציון 100 בדרך!",
};

// Kitschy lines for the first finished task of the day.
export const CHEERS = [
  "כל הכבוד! אתם כבר בדרך ל-100 באנליזה!",
  "פורייה גאה בכם. אפילו הטור שלו מתכנס מרוב התרגשות.",
  "תמשיכו ככה! עוד קצת ואתם מפרקים כל פונקציה לסינוסים.",
  "עוד יום של תרגול, עוד הרמוניה בחיים.",
  "הנורמה שלכם עולה, ולא צריך כלל מקבילית כדי לראות את זה.",
  "וואו. אי שוויון קושי שוורץ לא יכול לחסום אתכם.",
];

/** Full-screen streak screen. `week`: the last 7 days, oldest first (today last, already done). */
export function StreakScreen({ streak, week, onDone }: { streak: number; week: { day: string; done: boolean }[]; onDone: () => void }) {
  const [line] = useState(() => CHEERS[Math.floor(Math.random() * CHEERS.length)]);
  const gold = streak >= GOLD_STREAK;
  useEffect(() => {
    // The sound starts while the flame ignites; its big chord and a short buzz land with the number roll.
    const sound = setTimeout(() => void playStreak(gold), 1150 - STREAK_LEAD * 1000);
    const buzz = setTimeout(() => {
      try {
        navigator.vibrate?.([25, 40, 70]);
      } catch {}
    }, 1150);
    return () => {
      clearTimeout(sound);
      clearTimeout(buzz);
    };
  }, [gold]);
  const prev = Math.max(0, streak - 1);
  return (
    <div className="streak-screen fixed inset-0 !m-0 z-50 flex flex-col items-center justify-center overflow-hidden px-6 text-center text-white" role="dialog" aria-label={`רצף של ${streak} ימים`}>
      <div className="ss-rays" aria-hidden />
      <div className="relative">
        <div className="ss-glow" aria-hidden />
        <div className="ss-ring" aria-hidden />
        <div className="ss-flame">
          <FlameSvg size={170} />
        </div>
        <div className="ss-embers" aria-hidden>
          {Array.from({ length: 14 }, (_, i) => (
            <span
              key={i}
              style={{
                insetInlineStart: `${18 + ((i * 41) % 64)}%`,
                animationDelay: `${0.9 + (i % 7) * 0.28}s`,
                animationDuration: `${1.6 + (i % 4) * 0.35}s`,
                ["--drift" as string]: `${((i * 29) % 50) - 25}px`,
              }}
            />
          ))}
        </div>
        <div className="ss-sparks" aria-hidden>
          {Array.from({ length: 12 }, (_, i) => (
            <span key={i} style={{ ["--a" as string]: `${i * 30}deg` }} />
          ))}
        </div>
      </div>

      <div className="ss-count mt-1" aria-hidden>
        <span className="ss-roll">
          <span>{prev}</span>
          <span>{streak}</span>
        </span>
      </div>
      <div className="ss-label text-2xl font-extrabold">{streak > 1 ? "ימים ברצף!" : "התחלתם רצף!"}</div>
      {MILESTONES[streak] && <div className="ss-milestone mt-2 rounded-full bg-white/20 px-4 py-1.5 text-[15px] font-semibold">{MILESTONES[streak]}</div>}

      <div className="ss-week mt-5 w-full max-w-xs rounded-2xl bg-white/15 px-3 py-3">
        <div className="flex justify-between gap-1">
          {week.map((d, k) => {
            const today = k === week.length - 1;
            return (
              <span key={d.day} className="flex flex-1 flex-col items-center gap-1">
                <span className={`ss-dot ${d.done ? "on" : ""} ${today ? "today" : ""}`}>{d.done ? (today ? "🔥" : "✓") : ""}</span>
                <span className="text-[11.5px] opacity-85">{WEEKDAY[new Date(d.day + "T12:00").getDay()]}</span>
              </span>
            );
          })}
        </div>
        <div className="mt-2 text-[13.5px] opacity-90">{streak > 1 ? "תחזרו מחר כדי להאריך את הרצף" : "תחזרו מחר כדי שהרצף יגדל"}</div>
      </div>

      <div className="ss-cheer mt-4 flex max-w-sm items-center gap-3 text-start">
        <Fourier mood="cheer" gold={gold} size={64} className="shrink-0" />
        <span className="text-[16px] font-semibold leading-snug">
          {line}
          {streak === GOLD_STREAK && <span className="block text-[14px] font-normal opacity-90">פורייה הפך לזהוב! ✨</span>}
        </span>
      </div>

      <button type="button" className="ss-btn mt-6 w-full max-w-xs rounded-2xl bg-white py-3.5 text-[17px] font-bold text-[#c2410c] shadow-lg" onClick={onDone}>
        המשך
      </button>
    </div>
  );
}
