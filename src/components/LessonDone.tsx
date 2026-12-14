"use client";

// End of a lesson on the learning path: stars, XP and the streak, with a small celebration.
import Link from "next/link";
import { btn, card } from "./ui";
import type { LessonOutcome } from "@/lib/localProgress";
import type { Answer } from "@/lib/quiz";
import { PASS } from "@/lib/roadmap";

export function LessonDone({
  slug,
  outcome,
  answers,
  title,
  daily,
  againHref,
}: {
  slug: string;
  outcome: LessonOutcome | null;
  answers: Answer[];
  title: string;
  daily: boolean;
  againHref: string;
}) {
  const correct = answers.filter((a) => a.correct).length;
  const passed = outcome ? outcome.passed : correct * 100 >= PASS * answers.length;
  const headline = daily ? "התרגול היומי הושלם!" : passed ? "השלב הושלם!" : "כמעט...";
  return (
    <div className={`${card} lesson-done pop relative overflow-hidden p-5 text-center`}>
      {passed && <Confetti />}
      <div className="text-[14px] text-muted">{title}</div>
      <div className="mt-1 text-2xl font-bold text-accent">{headline}</div>

      {!daily && (
        <div className="mt-3 flex justify-center gap-2" aria-label={`${outcome?.stars ?? 0} כוכבים`}>
          {[0, 1, 2].map((k) => (
            <span key={k} className={`lesson-star ${k < (outcome?.stars ?? 0) ? "on" : ""}`} style={{ animationDelay: `${0.25 + k * 0.2}s` }}>
              ★
            </span>
          ))}
        </div>
      )}

      <div className="mt-4 grid grid-cols-3 gap-2">
        <Stat label="נכונות" value={`${correct}/${answers.length}`} color="var(--good)" />
        <Stat label="XP" value={outcome ? `+${outcome.xp}` : "-"} color="var(--c-concept)" />
        <Stat label="רצף ימים" value={outcome ? `🔥 ${outcome.streak}` : "-"} color="var(--c-important)" />
      </div>

      {outcome?.firstToday && (
        <div className="streak-bump mt-3 rounded-xl px-3 py-2 text-[14px] font-medium" style={{ background: "color-mix(in srgb, var(--c-important) 12%, var(--card))" }}>
          {outcome.streak > 1 ? `רצף של ${outcome.streak} ימים! תחזרו מחר כדי לשמור עליו.` : "התחלתם רצף! תחזרו מחר כדי להאריך אותו."}
        </div>
      )}
      {!daily && !passed && <p className="mt-3 text-[14px] text-muted">כדי לפתוח את השלב הבא צריך לפחות {PASS}% נכונות. שווה לעבור שוב על הכרטיסים ולנסות שוב.</p>}
      {!outcome && <p className="mt-3 text-[13px] text-muted">לא הצלחנו לשמור בטלפון הזה, התוצאה לא נספרה.</p>}

      <div className="mt-5 flex gap-2">
        <Link href={`/c/${slug}`} className={`${btn.primary} flex-1`}>
          {passed || daily ? "המשך במפה" : "למפה"}
        </Link>
        <a href={againHref} className={`${btn.ghost} flex-1`}>
          {daily ? "עוד תרגול" : "שוב"}
        </a>
      </div>
    </div>
  );
}

function Stat({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div className="rounded-xl p-2 ring-1 ring-line">
      <div className="text-lg font-bold" style={{ color }}>
        {value}
      </div>
      <div className="text-[12px] text-muted">{label}</div>
    </div>
  );
}

const CONFETTI = ["#4a2fa3", "#0f8f82", "#D9730D", "#C0392B", "#1F5FBF", "#e0b400"];

function Confetti() {
  return (
    <div className="confetti" aria-hidden>
      {Array.from({ length: 18 }, (_, i) => (
        <span
          key={i}
          style={{
            insetInlineStart: `${(i * 37) % 100}%`,
            background: CONFETTI[i % CONFETTI.length],
            animationDelay: `${(i % 6) * 0.12}s`,
            ["--drift" as string]: `${((i * 53) % 60) - 30}px`,
          }}
        />
      ))}
    </div>
  );
}
