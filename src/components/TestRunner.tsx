"use client";

// Runs a test one question at a time. Multiple choice: one tap, then the right answer and the
// explanation. Open question: think first, then "show answer", then mark yourself.
// At the end the result is saved (strength per concept) and the mistakes are listed.
import Link from "next/link";
import { MdInline } from "./Md";
import { useMemo, useState } from "react";
import { Md } from "./Md";
import { Ring, btn, card } from "./ui";
import { canSkip, matchTargets, optionOrder, percent, scoreTone, seeded, type Answer, type Question } from "@/lib/quiz";
import { saveAttempt, saveLesson, type LessonOutcome } from "@/lib/localProgress";
import { dayOf } from "@/lib/roadmap";
import { LessonDone } from "./LessonDone";
import { MatchQuestion } from "./MatchQuestion";
import { OrderQuestion } from "./OrderQuestion";
import { syncStreak } from "@/lib/streakPush";
import { playAnswer } from "@/lib/sound";
import type { Roadmap } from "@/lib/roadmap";
import { QuestionVisual } from "./QuestionVisual";
import { TopicTag } from "./TopicTag";
import { visualKey, type Topic, type VisualBlock } from "@/lib/topics";
import { syncCloud } from "@/lib/cloudSync";

type Concepts = Record<string, { title: string; topic: string }>;

const GOOD = "var(--good)";
const BAD = "var(--c-important)";
const LETTERS = ["א", "ב", "ג", "ד", "ה", "ו"];
const KIND_LABEL: Record<Question["kind"], string> = { mcq: "אמריקאית", tf: "נכון או לא נכון", match: "התאמה", open: "פתוחה", order: "סידור" };

function verdict(p: number): string {
  return p >= 90 ? "מצוין!" : p >= 70 ? "יפה מאוד" : p >= 50 ? "בדרך הנכונה" : "שווה לחזור על החומר";
}

export function TestRunner({
  slug,
  kind,
  title,
  questions,
  concepts,
  againHref,
  local = false,
  lesson,
  skipCalc = false,
  units,
  topics,
  visuals,
}: {
  slug: string;
  kind: "session" | "review";
  title: string;
  questions: Question[];
  concepts: Concepts;
  againHref: string;
  /** Student mode: keep the result on this phone instead of the database. */
  local?: boolean;
  /** Learning path (student mode): a stage quiz, or the daily practice when stage is null. */
  lesson?: { stage: string | null; title: string; jump?: string[]; jumpTo?: string; roadmap?: Roadmap; /** The course has prize chests (chest.ts). */ chests?: boolean };
  /** Stage quizzes and daily practice: a calculation question may be skipped (not counted). */
  skipCalc?: boolean;
  /** Tests that mix units: the unit title of each concept, shown above the question (roadmap.ts conceptUnits). */
  units?: Record<string, string>;
  /** Owner's app, tests that mix topics: name and colour by session id, shown above the question. */
  topics?: Record<string, Topic>;
  /** Owner's app: drawings and interactive blocks by visualKey, offered with the explanation. */
  visuals?: Record<string, VisualBlock>;
}) {
  const topicOf = (qq: Question) => (qq.session_id ? topics?.[qq.session_id] : undefined);
  const visualOf = (qq: Question) => (qq.visual ? visuals?.[visualKey(qq.visual)] : undefined);
  // Seeded by the question ids, so the server render and the phone agree (no hydration mismatch).
  // The review test already picks and orders questions randomly on the server, so this still varies.
  const orders = useMemo(() => {
    const rand = seeded(questions.map((q) => q.id).join(","));
    // True/false keeps its fixed order (yes first); multiple choice is shuffled.
    return questions.map((q) => (q.kind === "tf" ? [0, 1] : q.kind === "mcq" && q.options ? optionOrder(q.options.length, rand) : []));
  }, [questions]);
  const [i, setI] = useState(0);
  // One slot per question in order: its answer, or "skip" for a skipped calculation question.
  const [slots, setSlots] = useState<(Answer | "skip")[]>([]);
  const answers = slots.filter((a): a is Answer => a !== "skip");
  const skippedCount = slots.length - answers.length;
  const [chosen, setChosen] = useState<number | null>(null); // original option index
  const [revealed, setRevealed] = useState(false);
  const [hint, setHint] = useState(false);
  const [saved, setSaved] = useState<"no" | "saving" | "yes" | "error">("no");
  const [outcome, setOutcome] = useState<LessonOutcome | null>(null);

  const done = slots.length === questions.length;
  const q = questions[i];

  function record(slot: Answer | "skip") {
    const all = [...slots, slot];
    setSlots(all);
    if (all.length === questions.length) save(all.filter((a): a is Answer => a !== "skip"));
  }

  function answer(correct: boolean) {
    // Student app only: the owner's app has no sound setting.
    if (local) void playAnswer(correct);
    record({ question_id: q.id, concept_key: q.concept_key, correct, ...(local ? { at: Date.now() } : {}) });
  }

  function skip() {
    record("skip");
    next();
  }

  function next() {
    setI((n) => n + 1);
    setChosen(null);
    setRevealed(false);
    setHint(false);
  }

  async function save(all: Answer[]) {
    setSaved("saving");
    if (local && lesson) {
      const o = saveLesson(slug, all, lesson.stage, dayOf(new Date()), lesson.jump, lesson.chests);
      setOutcome(o);
      void syncStreak(slug);
      void syncCloud(slug);
      setSaved(o ? "yes" : "error");
      return;
    }
    if (local) {
      setSaved(saveAttempt(slug, all, kind) ? "yes" : "error");
      void syncCloud(slug);
      return;
    }
    try {
      const res = await fetch("/api/attempt", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ slug, kind, answers: all }) });
      setSaved(res.ok ? "yes" : "error");
    } catch {
      setSaved("error");
    }
  }

  if (questions.length === 0) return <p className="py-10 text-center text-muted">אין עדיין שאלות למבחן הזה</p>;

  // Results screen: after the last question was answered and "finish" pressed.
  if (done && i >= questions.length) {
    const score = percent(answers);
    const wrong = questions.filter((qq, k) => {
      const a = slots[k];
      return a !== "skip" && !a?.correct;
    });
    return (
      <div className="space-y-4">
        {lesson && <LessonDone slug={slug} outcome={outcome} answers={answers} title={lesson.title} daily={lesson.stage === null && !lesson.jump} jumpTo={lesson.jump ? (lesson.jumpTo ?? "") : undefined} againHref={againHref} stage={lesson.stage} roadmap={lesson.roadmap} />}
        {!lesson && (
        <div className={`${card} pop flex flex-col items-center p-5 text-center`}>
          <div className="text-[15px] text-muted">{title}</div>
          <div className="mt-3">
            <Ring percent={score} tone={scoreTone(score)} size={132} stroke={11} />
          </div>
          <div className="mt-3 text-xl font-bold">{verdict(score)}</div>
          <div className="mt-1 text-[15px]">
            {answers.filter((a) => a.correct).length} מתוך {answers.length} נכונות
          </div>
          <div className="mt-3 flex max-w-full flex-wrap justify-center gap-1" aria-hidden>
            {slots.map((a, k) => (
              <span key={k} className="h-2 w-5 rounded-full" style={{ background: a === "skip" ? "var(--line)" : a.correct ? GOOD : BAD }} />
            ))}
          </div>
          <div className="mt-2 text-[13px] text-muted">
            {saved === "saving" ? "שומר..." : saved === "yes" ? (local ? "נשמר בטלפון הזה. הנושאים החלשים מתעדכנים." : "נשמר. הנושאים החלשים מתעדכנים.") : saved === "error" ? "השמירה נכשלה (התוצאה לא נספרה)" : ""}
          </div>
        </div>
        )}

        {skippedCount > 0 && (
          <p className="text-center text-[14px] text-muted">
            {skippedCount === 1 ? "דילגתם על שאלת חישוב אחת, והיא לא נספרה." : `דילגתם על ${skippedCount} שאלות חישוב, והן לא נספרו.`}
          </p>
        )}

        {wrong.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-lg font-bold text-accent">מה לחזור עליו ({wrong.length})</h2>
            {wrong.map((qq) => {
              const c = qq.concept_key ? concepts[qq.concept_key] : undefined;
              const t = topicOf(qq);
              const v = visualOf(qq);
              return (
                <details key={qq.id} className={`${card} p-4`} style={t ? { borderInlineStart: `4px solid ${t.color}` } : undefined}>
                  <summary className="font-medium">
                    {t && (
                      <span className="mb-2 block">
                        <TopicTag topic={t} />
                      </span>
                    )}
                    <Md>{qq.question_md}</Md>
                  </summary>
                  <div className="mt-3 space-y-2 border-t border-line pt-3">
                    {(qq.kind === "mcq" || qq.kind === "tf") && qq.options && qq.correct_index !== null ? (
                      <div>
                        <span className="font-semibold" style={{ color: GOOD }}>
                          התשובה הנכונה:{" "}
                        </span>
                        <Md className="inline-block">{qq.options[qq.correct_index]}</Md>
                      </div>
                    ) : null}
                    {qq.kind === "match" && qq.pairs ? (
                      <ul className="space-y-1 text-[15px]">
                        {matchTargets(qq.pairs).map((t) => (
                          <li key={t}>
                            <span className="font-semibold" style={{ color: GOOD }}>
                              <MdInline>{t}</MdInline>:{" "}
                            </span>
                            {qq.pairs!.filter((p) => p.target === t).map((p, k) => (
                              <span key={k}>
                                {k > 0 && " · "}
                                <MdInline>{p.item}</MdInline>
                              </span>
                            ))}
                          </li>
                        ))}
                      </ul>
                    ) : null}
                    {qq.kind === "order" && qq.options && qq.orders?.length ? <OrderAnswer options={qq.options} orders={qq.orders} /> : null}
                    {qq.kind === "open" && qq.answer_md ? <Md>{qq.answer_md}</Md> : null}
                    {qq.explanation_md ? <Md className="text-[15px]">{qq.explanation_md}</Md> : null}
                    {v && <QuestionVisual block={v} />}
                    {c && (
                      <Link href={`/c/${slug}/sheet?q=${encodeURIComponent(c.title)}`} className="inline-block text-[14px] text-accent underline">
                        בדף הסיכום: <MdInline>{c.title}</MdInline>
                      </Link>
                    )}
                  </div>
                </details>
              );
            })}
          </section>
        )}

        <div className={lesson ? "hidden" : "flex gap-2"}>
          <a href={againHref} className={`${btn.primary} flex-1`}>
            {kind === "review" ? (againHref.includes("?t=") ? "עוד שאלות" : "מבחן חזרה נוסף") : "שוב"}
          </a>
          <Link href={`/c/${slug}`} className={`${btn.ghost} flex-1`}>
            לקורס
          </Link>
        </div>
      </div>
    );
  }

  const answered = slots.length > i;
  const current = slots[i];
  const right = current !== undefined && current !== "skip" && current.correct;
  const isLast = i === questions.length - 1;
  const order = orders[i];
  const unit = q.concept_key ? units?.[q.concept_key] : undefined;
  const topic = topicOf(q);
  const visual = visualOf(q);

  return (
    <div className="space-y-4">
      <div>
        <div className="flex justify-between text-[14px] text-muted">
          <span>
            שאלה {i + 1} מתוך {questions.length}
          </span>
          <span>{KIND_LABEL[q.kind]}</span>
        </div>
        <div className="mt-2 flex gap-1" aria-hidden>
          {questions.map((_, k) => {
            const a = slots[k];
            return (
              <span
                key={k}
                className="h-1.5 flex-1 rounded-full transition-colors"
                style={{ background: a === "skip" ? "var(--line)" : a ? (a.correct ? GOOD : BAD) : k === i ? "var(--accent)" : "var(--accent-soft)" }}
              />
            );
          })}
        </div>
      </div>

      {unit && (
        <p className="!mb-1.5 text-[13.5px] text-muted">
          מתוך היחידה: <MdInline className="font-semibold">{unit}</MdInline>
        </p>
      )}

      {topic && (
        <div className="!mb-2">
          <TopicTag topic={topic} />
        </div>
      )}

      {q.calc && (
        <div key={`c${i}`} className="rise flex items-center gap-2 rounded-xl bg-accent-soft px-3 py-2 text-[14px] font-medium text-accent">
          <span aria-hidden>✏️</span>
          <span>שאלת חישוב: כדאי להכין דף ועט לפני שעונים.</span>
        </div>
      )}

      <div key={`q${i}`} className={`${card} rise p-4`} style={topic ? { borderInlineStart: `4px solid ${topic.color}` } : undefined}>
        <Md>{q.question_md}</Md>
      </div>

      {q.hint_md &&
        (hint ? (
          <div key={`h${i}`} className="rise rounded-2xl p-4 text-[15px]" style={{ background: "color-mix(in srgb, var(--c-concept) 10%, var(--card))", borderInlineStart: "4px solid var(--c-concept)" }}>
            <Md>{q.hint_md}</Md>
          </div>
        ) : !answered ? (
          <button type="button" className="min-h-11 rounded-full bg-accent-soft px-4 text-[14.5px] font-medium text-accent transition active:scale-[0.98]" onClick={() => setHint(true)}>
            <span aria-hidden>💡 </span>תזכורת וטיפ
          </button>
        ) : null)}

      {q.kind === "match" && q.pairs ? (
        <div className="space-y-2">
          <MatchQuestion key={`m${i}`} id={q.id} pairs={q.pairs} onAnswer={answer} />
          {answered && (
            <div className={`${card} rise p-4`} style={{ borderInlineStart: `4px solid ${right ? GOOD : BAD}` }}>
              <div className="mb-1 font-bold" style={{ color: right ? GOOD : BAD }}>
                {right ? "נכון! כל החוטים במקום" : "לא הכל נכון"}
              </div>
              {q.explanation_md && <Md className="text-[15px]">{q.explanation_md}</Md>}
            </div>
          )}
        </div>
      ) : q.kind === "order" && q.options && q.orders?.length ? (
        <div className="space-y-2">
          <OrderQuestion key={`r${i}`} id={q.id} options={q.options} orders={q.orders} onAnswer={answer} />
          {answered && (
            <div className={`${card} rise p-4`} style={{ borderInlineStart: `4px solid ${right ? GOOD : BAD}` }}>
              <div className="mb-1 font-bold" style={{ color: right ? GOOD : BAD }}>
                {right ? "נכון! הסדר מדויק" : "לא בדיוק"}
              </div>
              {!right && <OrderAnswer options={q.options} orders={q.orders} />}
              {q.explanation_md && <Md className="text-[15px]">{q.explanation_md}</Md>}
            </div>
          )}
        </div>
      ) : (q.kind === "mcq" || q.kind === "tf") && q.options && q.correct_index !== null ? (
        <div key={`o${i}`} className={q.kind === "tf" ? "rise grid grid-cols-2 gap-2" : "rise space-y-2"}>
          {order.map((orig, pos) => {
            const isRight = orig === q.correct_index;
            const isChosen = orig === chosen;
            const style =
              chosen === null
                ? {}
                : isRight
                  ? { boxShadow: `inset 0 0 0 2px ${GOOD}`, background: `color-mix(in srgb, ${GOOD} 10%, var(--card))` }
                  : isChosen
                    ? { boxShadow: `inset 0 0 0 2px ${BAD}`, background: `color-mix(in srgb, ${BAD} 10%, var(--card))` }
                    : { opacity: 0.6 };
            return (
              <button
                key={orig}
                type="button"
                disabled={chosen !== null}
                onClick={() => {
                  setChosen(orig);
                  answer(isRight);
                }}
                className={`${card} flex w-full gap-3 p-3 transition active:scale-[0.99] active:bg-accent-soft ${q.kind === "tf" ? "min-h-16 items-center justify-center text-center text-[17px] font-semibold" : "items-start text-start"} ${isChosen ? "pop" : ""}`}
                style={style}
              >
                <span
                  hidden={q.kind === "tf" && !(chosen !== null && (isRight || isChosen))}
                  className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[14px] font-bold"
                  style={
                    chosen !== null && (isRight || isChosen)
                      ? { background: isRight ? GOOD : BAD, color: "#fff" }
                      : { background: "var(--accent-soft)", color: "var(--accent)" }
                  }
                >
                  {chosen !== null && isRight ? "✓" : chosen !== null && isChosen ? "✗" : LETTERS[pos]}
                </span>
                <Md className={q.kind === "tf" ? "min-w-0" : "min-w-0 flex-1"}>{q.options![orig]}</Md>
              </button>
            );
          })}
          {chosen !== null && (
            <div className={`${card} rise p-4 ${q.kind === "tf" ? "col-span-2" : ""}`} style={{ borderInlineStart: `4px solid ${chosen === q.correct_index ? GOOD : BAD}` }}>
              <div className="mb-1 font-bold" style={{ color: chosen === q.correct_index ? GOOD : BAD }}>
                {chosen === q.correct_index ? "נכון!" : "לא נכון"}
              </div>
              {q.explanation_md && <Md className="text-[15px]">{q.explanation_md}</Md>}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {!revealed ? (
            <>
              <p className="text-[15px] text-muted">חשוב על התשובה (אפשר על דף), ורק אז תציג אותה.</p>
              <button type="button" className={`${btn.primary} w-full`} onClick={() => setRevealed(true)}>
                הצג תשובה
              </button>
            </>
          ) : (
            <>
              <section className="sbox" data-kind="example">
                <div className="sbox-title">פתרון</div>
                <div className="sbox-body">
                  <Md>{q.answer_md ?? ""}</Md>
                </div>
              </section>
              {!answered && (
                <div className="flex gap-2">
                  <button type="button" className={`${btn.primary} flex-1`} style={{ background: GOOD }} onClick={() => answer(true)}>
                    הבנתי ✓
                  </button>
                  <button type="button" className={`${btn.primary} flex-1`} style={{ background: BAD }} onClick={() => answer(false)}>
                    פספסתי ✗
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {answered && visual && <QuestionVisual key={`v${i}`} block={visual} />}

      {!answered && skipCalc && canSkip(q, questions.length, skippedCount) && (
        <button type="button" className="w-full text-center text-[14px] text-muted underline" onClick={skip}>
          אין לי דף ועט עכשיו, דלגו על השאלה
        </button>
      )}

      {answered && (
        <button type="button" className={`${btn.primary} w-full`} onClick={next}>
          {isLast ? "לתוצאות" : "לשאלה הבאה"}
        </button>
      )}
    </div>
  );
}

/** The right order(s) of an order question, numbered. */
function OrderAnswer({ options, orders }: { options: string[]; orders: number[][] }) {
  return (
    <div className="space-y-2 text-[15px]">
      {orders.map((o, k) => (
        <div key={k}>
          <span className="font-semibold" style={{ color: GOOD }}>
            {orders.length > 1 ? `סדר נכון ${k + 1}:` : "הסדר הנכון:"}
          </span>
          <ol className="ms-5 list-decimal">
            {o.map((x) => (
              <li key={x}>
                <MdInline>{options[x]}</MdInline>
              </li>
            ))}
          </ol>
        </div>
      ))}
    </div>
  );
}
