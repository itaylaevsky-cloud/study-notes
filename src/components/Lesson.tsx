"use client";

// One stage of the learning path: the cheat sheet cards of its concepts, one at a time, then its quiz.
// Also the daily practice (stage null): a few questions from the stages already passed, weak topics first.
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Box } from "./Box";
import { FigureView } from "./FigureView";
import { Md, MdInline } from "./Md";
import { TestRunner } from "./TestRunner";
import { WidgetFrame } from "./WidgetFrame";
import { useProgress } from "./StudentProgress";
import { btn, card } from "./ui";
import { useCalm } from "@/lib/useCalm";
import { isClosed, isJumpOnly, pickReview, shuffle, type Question } from "@/lib/quiz";
import { conceptUnits, dailyXpId, DAILY_SIZE, dayOf, XP_REPEAT, JUMP_SIZE, jumpQuestions, jumpTarget, allStages, stageQuestions, unlocked, type Card, type Roadmap, type Stage } from "@/lib/roadmap";
import type { SheetBlock } from "@/lib/types";
import { playStart } from "@/lib/sound";
import { hasUnlockAll } from "@/lib/shop";

type Concepts = Record<string, { title: string; topic: string }>;

function CardBlock({ b }: { b: SheetBlock }) {
  if (b.type === "prose") return <div className={`${card} p-4`}><Md>{b.md}</Md></div>;
  if (b.type === "figure") return <FigureView id={b.figure_id} caption={b.caption} />;
  if (b.type === "widget") return <WidgetFrame title={b.title} html={b.html} hint={b.hint} />;
  return <Box kind={b.box_type} title={b.title} md={b.md} />;
}

export function Lesson({
  slug,
  roadmap,
  stage,
  unitTitle,
  cards,
  pool,
  concepts,
  preview = false,
  chests = false,
}: {
  slug: string;
  roadmap: Roadmap;
  stage: Stage;
  unitTitle: string;
  cards: Card[];
  pool: Question[];
  concepts: Concepts;
  /** Staff preview of the staging course: every stage is open. */
  preview?: boolean;
  /** Passing the stage for the first time wins a prize chest (chest.ts). */
  chests?: boolean;
}) {
  const p = useProgress(slug);
  const passed = new Set(Object.keys(p.stages ?? {}));
  const open = preview || hasUnlockAll(p) || unlocked(roadmap, passed).has(stage.key);
  const [i, setI] = useState(0);
  const [quiz, setQuiz] = useState<Question[] | null>(null);
  const [round, setRound] = useState(0);
  const title = `${unitTitle}: ${stage.title}`;
  // A short sound as the stage opens (once; it stays silent if the phone has audio locked).
  useEffect(() => {
    if (open) void playStart();
  }, [open]);

  if (!open)
    return (
      <div className={`${card} rise mt-4 p-6 text-center`}>
        <div className="text-4xl">🔒</div>
        <div className="mt-2 text-lg font-bold text-accent">השלב הזה עוד נעול</div>
        <p className="mt-1 text-[15px] text-muted">מסיימים את השלב שלפניו במפה (לפחות 50% נכונות) והוא נפתח.</p>
        <Link href={`/c/${slug}`} className={`${btn.primary} mt-4 w-full`}>
          חזרה למפה
        </Link>
      </div>
    );

  if (quiz) return <TestRunner key={round} slug={slug} kind="review" title={title} questions={quiz} concepts={concepts} againHref={`/c/${slug}/learn/${stage.key}`} local lesson={{ stage: stage.key, title, roadmap, chests }} skipCalc />;

  const total = cards.length;
  const startQuiz = () => {
    setQuiz(stageQuestions(pool, stage.concepts, Math.random));
    setRound((r) => r + 1);
  };
  if (total === 0)
    return (
      <div className={`${card} rise mt-4 p-5 text-center`}>
        <p>אין כרטיסים לשלב הזה, ישר לשאלות.</p>
        <button type="button" className={`${btn.primary} mt-4 w-full`} onClick={startQuiz}>
          לשאלות
        </button>
      </div>
    );
  // Jump to the top first (no smooth scroll: scrolling while the card fades in made it shake), then show the card.
  const go = (k: number) => {
    if (window.scrollY > 0) window.scrollTo({ top: 0, behavior: "instant" });
    setI(k);
  };
  const c = cards[Math.min(i, total - 1)];
  const last = i >= total - 1;
  return (
    <div className="space-y-4">
      <div className="lesson-bar" aria-label={`כרטיס ${i + 1} מתוך ${total}`}>
        <span style={{ width: `${((i + 1) / (total + 1)) * 100}%` }} />
      </div>
      <div className="flex items-center justify-between text-[13px] text-muted">
        <MdInline>{c.section}</MdInline>
        <span>
          {i + 1}/{total}
        </span>
      </div>
      <div key={i} className="card-in">
        <CardBlock b={c.block} />
      </div>
      <div className="sticky bottom-3 flex gap-2 pt-2">
        {i > 0 && (
          <button type="button" className={`${btn.ghost} bg-card`} onClick={() => go(i - 1)} aria-label="הכרטיס הקודם">
            →
          </button>
        )}
        {last ? (
          <button type="button" className={`${btn.primary} flex-1`} onClick={startQuiz}>
            בואו נבדוק את עצמנו ✎
          </button>
        ) : (
          <button type="button" className={`${btn.primary} flex-1`} onClick={() => go(i + 1)}>
            הבא
          </button>
        )}
      </div>
      {!last && (
        <button type="button" className="w-full text-center text-[14px] text-muted underline" onClick={startQuiz}>
          כבר מכירים את החומר? ישר לשאלות
        </button>
      )}
    </div>
  );
}

export function DailyPractice({ slug, roadmap, pool, concepts }: { slug: string; roadmap: Roadmap; pool: Question[]; concepts: Concepts }) {
  const calm = useCalm();
  const p = useProgress(slug);
  const [quiz, setQuiz] = useState<Question[] | null>(null);
  const [round, setRound] = useState(0);
  const passed = useMemo(() => new Set(Object.keys(p.stages ?? {})), [p.stages]);
  const learned = new Set(allStages(roadmap).filter((s) => passed.has(s.key)).flatMap((s) => s.concepts));
  const mine = pool.filter((q) => isClosed(q) && !isJumpOnly(q) && q.concept_key && learned.has(q.concept_key));

  if (quiz) return <TestRunner key={round} slug={slug} kind="review" title="תרגול יומי" questions={quiz} concepts={concepts} againHref={`/c/${slug}/learn/daily`} local lesson={{ stage: null, title: "תרגול יומי" }} units={conceptUnits(roadmap)} skipCalc />;

  if (!mine.length)
    return (
      <div className={`${card} rise mt-4 p-6 text-center`}>
        <div className="text-4xl">🌱</div>
        <div className="mt-2 text-lg font-bold text-accent">עוד אין על מה לחזור</div>
        <p className="mt-1 text-[15px] text-muted">התרגול היומי שואל על שלבים שכבר עברתם. מתחילים בשלב הראשון במפה.</p>
        <Link href={`/c/${slug}`} className={`${btn.primary} mt-4 w-full`}>
          למפה
        </Link>
      </div>
    );
  const n = Math.min(DAILY_SIZE, mine.length);
  return (
    <div className={`${card} rise mt-4 p-6 text-center`}>
      <div className="text-4xl">🔥</div>
      <div className="mt-2 text-lg font-bold text-accent">תרגול יומי</div>
      <p className="mt-1 text-[15px]">{n} שאלות קצרות מהשלבים שעברתם, נושאים חלשים יופיעו יותר. דקה או שתיים{calm ? "." : ", וזה שומר על הרצף."}</p>
      {p.xpLog?.[dailyXpId(dayOf(new Date()))] && <p className="mt-2 text-[14px] text-muted">כבר קיבלתם היום את ה-XP המלא על התרגול היומי. תרגול נוסף שווה עד {XP_REPEAT} XP.</p>}
      <button
        type="button"
        className={`${btn.primary} mt-4 w-full`}
        onClick={() => {
          void playStart();
          setQuiz(pickReview(mine, p.strength, [], n));
          setRound((r) => r + 1);
        }}
      >
        מתחילים
      </button>
    </div>
  );
}

/** Jump ahead to a unit: all-correct answers on a few questions from the stages it skips. */
export function JumpTest({ slug, roadmap, unit, pool, concepts }: { slug: string; roadmap: Roadmap; unit: number; pool: Question[]; concepts: Concepts }) {
  const p = useProgress(slug);
  const [quiz, setQuiz] = useState<{ qs: Question[]; skip: string[] } | null>(null);
  const [round, setRound] = useState(0);
  const passed = new Set(Object.keys(p.stages ?? {}));
  const target = jumpTarget(roadmap, unit, passed);
  const name = `יחידה ${unit + 1}`;
  const title = `קפיצה ל${name}: ${roadmap.units[unit]?.title ?? ""}`;

  if (quiz)
    return (
      <TestRunner key={round} slug={slug} kind="review" title={title} questions={quiz.qs} concepts={concepts} againHref={`/c/${slug}/learn/jump-${unit}`} local lesson={{ stage: null, title, jump: quiz.skip, jumpTo: name }} units={conceptUnits(roadmap)} />
    );

  // No true/false here: a coin toss should not open a whole unit.
  const mine = target ? pool.filter((q) => (q.kind === "mcq" || q.kind === "match") && q.concept_key && target.concepts.includes(q.concept_key)) : [];
  if (!target || mine.length === 0)
    return (
      <div className={`${card} rise mt-4 p-6 text-center`}>
        <div className="text-4xl">🗺️</div>
        <div className="mt-2 text-lg font-bold text-accent">{target ? "אין עדיין שאלות לקפיצה הזו" : `${name} כבר פתוחה`}</div>
        <Link href={`/c/${slug}`} className={`${btn.primary} mt-4 w-full`}>
          למפה
        </Link>
      </div>
    );
  const n = Math.min(JUMP_SIZE, mine.length);
  return (
    <div className={`${card} rise mt-4 p-6 text-center`}>
      <div className="text-4xl">🔑</div>
      <div className="mt-2 text-lg font-bold text-accent">{title}</div>
      <p className="mt-2 text-[15px]">
        {n} שאלות מסכמות על מה שמדלגים עליו ({target.skip.length} שלבים). כדי לקפוץ צריך שכל התשובות יהיו נכונות.
      </p>
      <button
        type="button"
        className={`${btn.primary} mt-4 w-full`}
        onClick={() => {
          void playStart();
          // Heavy questions first, one per concept, so the test covers the whole skipped part.
          setQuiz({ qs: jumpQuestions(mine, shuffle(target.concepts), Math.random, n), skip: target.skip.map((s) => s.key) });
          setRound((r) => r + 1);
        }}
      >
        מתחילים
      </button>
      <Link href={`/c/${slug}`} className="mt-3 block text-[14px] text-muted underline">
        לא עכשיו
      </Link>
    </div>
  );
}
