"use client";

// End of a lesson on the learning path: the streak screen (first task of the day), the prize chest (a
// stage passed for the first time), the unit screen (the
// stage that completes a unit), then stars, XP, the streak and the way to the next stage.
import Link from "next/link";
import { useEffect, useState } from "react";
import { playLessonDone } from "@/lib/sound";
import { GOLD_STREAK, afterStage, dayOf, week, type Roadmap } from "@/lib/roadmap";
import { streakDays } from "@/lib/shop";
import { Fourier } from "./Fourier";
import { btn, card } from "./ui";
import type { LessonOutcome, SmallXp } from "@/lib/localProgress";
import type { Answer } from "@/lib/quiz";
import { PASS, XP_NEW_STAR, XP_REPEAT } from "@/lib/roadmap";
import { useCalm } from "@/lib/useCalm";
import { MdInline } from "./Md";
import { useProgress } from "./StudentProgress";
import { NextStage, UnitDoneScreen } from "./UnitDone";
import { ChestScreen } from "./PrizeChest";
import { CHEERS, StreakScreen } from "./StreakFlame";

const SMALL_XP: Record<SmallXp, string> = {
  repeat: `כבר עברתם את השלב הזה, אז חזרה עליו שווה עד ${XP_REPEAT} XP, ועוד ${XP_NEW_STAR} על כל כוכב חדש. XP מלא מקבלים על שלבים חדשים.`,
  daily: `ה-XP המלא על התרגול היומי ניתן פעם אחת ביום, אז התרגול הזה שווה עד ${XP_REPEAT} XP.`,
  failed: `כשלא עוברים מקבלים עד ${XP_REPEAT} XP. ה-XP המלא מחכה לכם כשתעברו.`,
};

export function LessonDone({
  slug,
  outcome,
  answers,
  title,
  daily,
  jumpTo,
  againHref,
  stage,
  roadmap,
}: {
  slug: string;
  outcome: LessonOutcome | null;
  answers: Answer[];
  title: string;
  daily: boolean;
  /** A jump test: the unit it opens. */
  jumpTo?: string;
  againHref: string;
  /** The finished stage and the map, for what comes next (not for the daily practice or a jump test). */
  stage?: string | null;
  roadmap?: Roadmap;
}) {
  const calm = useCalm();
  const progress = useProgress(slug);
  const [party, setParty] = useState(true);
  const [chestParty, setChestParty] = useState(true);
  const [unitParty, setUnitParty] = useState(true);
  const correct = answers.filter((a) => a.correct).length;
  const passed = outcome ? outcome.passed : correct * 100 >= PASS * answers.length;
  const jump = jumpTo !== undefined;
  const headline = jump ? (passed ? `קפצתם ל${jumpTo}!` : "לא הפעם") : daily ? "התרגול היומי הושלם!" : passed ? "השלב הושלם!" : "כמעט...";
  if (outcome?.firstToday && party && (passed || daily)) {
    // The streak grew today: the flame screen. Calm mode has no streak, so Fourier cheers instead.
    if (!calm) return <StreakScreen streak={outcome.streak} week={week(streakDays(progress), dayOf(new Date()))} onDone={() => setParty(false)} />;
    return <Celebration streak={outcome.streak} onDone={() => setParty(false)} />;
  }
  const chest = outcome?.chest && stage ? progress.chests?.[stage] : undefined;
  if (chest && stage && chestParty) return <ChestScreen slug={slug} stage={stage} chest={chest} onDone={() => setChestParty(false)} />;
  const results = progress.stages ?? {};
  const after = passed && stage && roadmap ? afterStage(roadmap, stage, new Set(Object.keys(results))) : null;
  const unitDone = !!after?.unitDone && !!outcome?.newStage;
  if (after && roadmap && unitDone && unitParty) {
    const stars = roadmap.units[after.unit].stages.reduce((n, s) => n + (results[s.key]?.stars ?? 0), 0);
    return <UnitDoneScreen slug={slug} roadmap={roadmap} after={after} stars={stars} confetti={<Confetti />} onDone={() => setUnitParty(false)} />;
  }
  return (
    <div className={`${card} lesson-done pop relative overflow-hidden p-5 text-center`}>
      {passed && <Confetti />}
      {/* The full screens have their own sound. */}
      {(passed || daily) && !outcome?.firstToday && !outcome?.chest && !unitDone && <Chime />}
      <div className="text-[14px] text-muted">
        <MdInline>{title}</MdInline>
      </div>
      <div className="mt-1 text-2xl font-bold text-accent">{headline}</div>

      {!daily && !jump && (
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
        <Stat label="XP" value={outcome ? `+${outcome.xp + outcome.boost}` : "-"} color="var(--c-concept)" />
        {calm ? (
          <Stat label="כוכבים" value={outcome ? `⭐ ${outcome.stars}` : "-"} color="var(--c-important)" />
        ) : (
          <Stat label="רצף ימים" value={outcome ? `🔥 ${outcome.streak}` : "-"} color="var(--c-important)" />
        )}
      </div>

      {outcome?.small && <p className="mt-3 text-[13.5px] text-muted">{SMALL_XP[outcome.small]}</p>}
      {!!outcome?.boost && (
        <div className="mt-3 rounded-xl px-3 py-2 text-[14px] font-medium" style={{ background: "color-mix(in srgb, var(--c-concept) 14%, var(--card))" }}>
          ⚡ {outcome.boost} XP מתוכם מהבוסט. הם נכנסים ליתרה בחנות, ולא נספרים בליגה.
        </div>
      )}
      {outcome?.firstToday && !calm && (
        <div className="streak-bump mt-3 rounded-xl px-3 py-2 text-[14px] font-medium" style={{ background: "color-mix(in srgb, var(--c-important) 12%, var(--card))" }}>
          {outcome.streak > 1 ? `רצף של ${outcome.streak} ימים! תחזרו מחר כדי לשמור עליו.` : "התחלתם רצף! תחזרו מחר כדי להאריך אותו."}
        </div>
      )}
      {jump && !passed && <p className="mt-3 text-[14px] text-muted">כדי לקפוץ צריך שכל התשובות יהיו נכונות. אפשר לנסות שוב, או להתקדם שלב אחרי שלב.</p>}
      {jump && passed && <p className="mt-3 text-[14px] text-muted">השלבים שדילגתם עליהם מסומנים כעברו. אפשר לחזור אליהם מתי שרוצים כדי לאסוף כוכבים.</p>}
      {!daily && !jump && !passed && <p className="mt-3 text-[14px] text-muted">כדי לפתוח את השלב הבא צריך לפחות {PASS}% נכונות. שווה לעבור שוב על הכרטיסים ולנסות שוב.</p>}
      {!outcome && <p className="mt-3 text-[13px] text-muted">לא הצלחנו לשמור בטלפון הזה, התוצאה לא נספרה.</p>}

      {after && roadmap && stage && <NextStage slug={slug} roadmap={roadmap} after={after} title={roadmap.units[after.unit].stages.find((s) => s.key === stage)?.title ?? ""} />}
      <div className={`${after?.next ? "mt-2" : "mt-5"} flex gap-2`}>
        <Link href={`/c/${slug}`} className={`${after?.next ? btn.ghost : btn.primary} flex-1`}>
          {after?.next ? "למפה" : passed || daily ? "המשך במפה" : "למפה"}
        </Link>
        <a href={againHref} className={`${btn.ghost} flex-1`}>
          {daily ? "עוד תרגול" : jump ? "לנסות שוב" : "שוב"}
        </a>
      </div>
    </div>
  );
}

function Chime() {
  useEffect(() => void playLessonDone(), []);
  return null;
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

function Celebration({ streak, onDone }: { streak: number; onDone: () => void }) {
  const calm = useCalm();
  const [line] = useState(() => CHEERS[Math.floor(Math.random() * CHEERS.length)]);
  const gold = !calm && streak >= GOLD_STREAK;
  useEffect(() => void playLessonDone(), []);
  return (
    <div className="celebrate fixed inset-0 !m-0 z-50 flex flex-col items-center justify-center px-6 text-center text-white" role="dialog" aria-label="כל הכבוד">
      <Confetti />
      <div className="celebrate-fourier">
        <Fourier mood="cheer" gold={gold} size={170} />
      </div>
      <div className="celebrate-line mt-4 text-2xl font-bold leading-snug">{line}</div>
      <div className="celebrate-streak mt-4 rounded-full bg-white/20 px-4 py-2 text-lg font-semibold">
        {calm ? (
          "🌿 עוד צעד בקצב שלכם"
        ) : (
          <>
            🔥 {streak > 1 ? `${streak} ימים ברצף` : "התחלתם רצף!"}
            {streak === GOLD_STREAK && <span className="block text-[14px] font-normal">פורייה הפך לזהוב! ✨</span>}
          </>
        )}
      </div>
      <button type="button" className="celebrate-btn mt-8 w-full max-w-xs rounded-2xl bg-white py-3.5 text-[17px] font-bold text-[#4a2fa3] shadow-lg" onClick={onDone}>
        המשך
      </button>
    </div>
  );
}
