"use client";

// Student mode: progress kept on this phone. The course header (ring, recent tests, weak topics)
// and the review test that picks questions with this phone's weak topics.
import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { MdInline } from "./Md";
import { Chip, Ring, btn, card } from "./ui";
import { TestRunner } from "./TestRunner";
import { EMPTY, readProgress, resetProgress, subscribeProgress, type Progress } from "@/lib/localProgress";
import { syncCloud } from "@/lib/cloudSync";
import { WEAK, mastery, pickReview, scoreTone, type Question } from "@/lib/quiz";

type Concepts = Record<string, { title: string; topic: string }>;

export function useProgress(slug: string): Progress {
  return useSyncExternalStore(
    subscribeProgress,
    () => readProgress(slug),
    () => EMPTY,
  );
}

// One wave of period 120 drawn over 480 units, so sliding by 120 loops seamlessly.
const HERO_WAVE = "M" + Array.from({ length: 121 }, (_, i) => `${i * 4},${Math.round(28 + 14 * Math.sin((2 * Math.PI * i * 4) / 120))}`).join(" L");

export function StudentCourseHeader({ title, slug, concepts, sessions, questions }: { title: string; slug: string; concepts: Concepts; sessions: number; questions: number }) {
  const p = useProgress(slug);
  const total = Object.keys(concepts).length;
  const tested = Object.entries(p.strength).filter(([k]) => k in concepts);
  const level = mastery(
    tested.map(([, v]) => v),
    total,
  );
  const weak = tested
    .filter(([, v]) => v < WEAK)
    .sort((a, b) => a[1] - b[1])
    .map(([key, strength]) => ({ key, strength, title: concepts[key].title }));
  const recent = p.attempts.slice(-5);

  return (
    <>
      <div className="student-hero rise mt-1 rounded-2xl px-5 pt-4 pb-14">
        <div className="text-[13px] opacity-85">תרגולים, דף סיכום ומבחנים</div>
        <div className="mt-0.5 text-2xl font-bold">{title}</div>
        <div className="mt-1 text-[14px] opacity-90">{level ? `שולטים ב-${level.percent}% מהנושאים שנבדקו` : "התחילו במבחן חזרה קצר כדי לראות איפה אתם עומדים"}</div>
        <svg className="hero-wave" viewBox="0 0 360 56" preserveAspectRatio="none" aria-hidden>
          <path d={HERO_WAVE} fill="none" stroke="#fff" strokeWidth="2" />
        </svg>
      </div>
      <div className={`${card} rise mt-3 flex items-center gap-4 p-4`}>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap gap-1.5">
            <Chip>{sessions} מפגשים</Chip>
            <Chip color="var(--c-formula)">{questions} שאלות</Chip>
            {level && <Chip color="var(--good)">{`${level.tested}/${level.total} נושאים נבדקו`}</Chip>}
          </div>
          {recent.length > 0 && (
            <div className="mt-3 flex items-end gap-1" aria-label="מבחנים אחרונים">
              {recent.map((a, k) => {
                const pc = Math.round(a.score * 100);
                const tone = scoreTone(pc);
                return (
                  <span key={k} className="flex flex-col items-center gap-0.5">
                    <span
                      className="w-5 rounded-t"
                      style={{
                        height: `${Math.max(4, pc * 0.32)}px`,
                        background: tone === "good" ? "var(--good)" : tone === "mid" ? "var(--c-concept)" : "var(--c-important)",
                      }}
                    />
                    <span className="text-[10px] text-muted">{pc}</span>
                  </span>
                );
              })}
              <span className="ms-1 text-[11px] text-muted">מבחנים אחרונים</span>
            </div>
          )}
          <p className="mt-2 text-[12px] text-muted">ההתקדמות נשמרת רק בטלפון הזה.</p>
        </div>
        {level ? (
          <Ring percent={level.percent} tone={scoreTone(level.percent)} size={84} stroke={8} sub="שליטה" />
        ) : (
          <Ring percent={0} size={84} stroke={8} label="-" sub="לא נבחנת" tone="mid" />
        )}
      </div>

      {weak.length > 0 && (
        <div className={`${card} mt-3 p-4`}>
          <div className="text-[15px] font-bold" style={{ color: "var(--c-important)" }}>
            נושאים חלשים ({weak.length})
          </div>
          <ul className="mt-1 space-y-1 text-[14px]">
            {weak.slice(0, 6).map((w) => (
              <li key={w.key} className="flex items-center gap-2">
                <span className="h-1.5 w-12 shrink-0 overflow-hidden rounded-full bg-accent-soft">
                  <span
                    className="block h-full"
                    style={{
                      width: `${Math.round(w.strength * 100)}%`,
                      background: "var(--c-important)",
                    }}
                  />
                </span>
                <Link href={`/c/${slug}/sheet?q=${encodeURIComponent(w.title)}`} className="truncate underline">
                  <MdInline>{w.title}</MdInline>
                </Link>
              </li>
            ))}
          </ul>
          <p className="mt-1 text-[12.5px] text-muted">מבחן החזרה שואל עליהם יותר.</p>
        </div>
      )}
    </>
  );
}

export function StudentReviewTest({
  slug,
  title,
  questions,
  newest,
  concepts,
  units,
}: {
  slug: string;
  title: string;
  questions: Question[];
  newest: string[];
  concepts: Concepts;
  units?: Record<string, string>;
}) {
  const [picked, setPicked] = useState<Question[] | null>(null);
  const [round, setRound] = useState(0);
  if (questions.length === 0) return <p className="py-10 text-center text-muted">אין עדיין שאלות</p>;
  if (!picked) {
    const n = Math.min(10, questions.length);
    return (
      <div className={`${card} rise p-5 text-center`}>
        <div className="text-lg font-bold text-accent">{title}</div>
        <p className="mt-2 text-[15px]">
          {n} שאלות מעורבות, בערך {Math.max(2, Math.round(n / 2))} דקות. נושאים שהתקשית בהם יופיעו יותר.
        </p>
        <button
          type="button"
          className={`${btn.primary} mt-4 w-full`}
          onClick={() => {
            setPicked(pickReview(questions, readProgress(slug).strength, newest, n));
            setRound((r) => r + 1);
          }}
        >
          התחל מבחן
        </button>
      </div>
    );
  }
  return <TestRunner key={round} slug={slug} kind="review" title={title} questions={picked} concepts={concepts} againHref={`/c/${slug}/test`} units={units} local />;
}

export function ResetProgress({ slug }: { slug: string }) {
  const [asked, setAsked] = useState(false);
  return asked ? (
    <div className="flex gap-2">
      <button
        type="button"
        className={`${btn.primary} flex-1`}
        style={{ background: "var(--c-important)" }}
        onClick={() => {
          resetProgress(slug);
          void syncCloud(slug);
          setAsked(false);
        }}
      >
        כן, לאפס הכל
      </button>
      <button type="button" className={`${btn.ghost} flex-1`} onClick={() => setAsked(false)}>
        ביטול
      </button>
    </div>
  ) : (
    <button type="button" className={`${btn.ghost} w-full`} onClick={() => setAsked(true)}>
      איפוס ההתקדמות (בכל המכשירים)
    </button>
  );
}

/** Settings: syncs now and says whether this phone's progress matches the copy in the account. */
export function CloudStatus({ slug }: { slug: string }) {
  const [state, setState] = useState<"sync" | "ok" | "off">("sync");
  useEffect(() => {
    let alive = true;
    void syncCloud(slug).then((ok) => alive && setState(ok ? "ok" : "off"));
    return () => {
      alive = false;
    };
  }, [slug]);
  return (
    <p className="mb-3 flex items-center gap-1.5 text-[14px]" style={{ color: state === "ok" ? "var(--good)" : "var(--muted)" }}>
      <span aria-hidden>{state === "ok" ? "☁️✓" : state === "sync" ? "☁️" : "☁️✗"}</span>
      {state === "ok" ? "ההתקדמות שמורה בחשבון שלכם" : state === "sync" ? "מסנכרן..." : "אין חיבור כרגע. ההתקדמות שמורה בטלפון ותעלה לחשבון בפעם הבאה."}
    </p>
  );
}
