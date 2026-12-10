"use client";

// Runs a test one question at a time. Multiple choice: one tap, then the right answer and the
// explanation. Open question: think first, then "show answer", then mark yourself.
// At the end the result is saved (strength per concept) and the mistakes are listed.
import Link from "next/link";
import { useMemo, useState } from "react";
import { Md } from "./Md";
import { btn, card } from "./ui";
import { optionOrder, percent, type Answer, type Question } from "@/lib/quiz";
import { BOX_META } from "@/lib/types";

type Concepts = Record<string, { title: string; topic: string }>;

const GOOD = "#2E8B57";
const BAD = BOX_META.important.color;

export function TestRunner({
  slug,
  kind,
  title,
  questions,
  concepts,
  againHref,
}: {
  slug: string;
  kind: "session" | "review";
  title: string;
  questions: Question[];
  concepts: Concepts;
  againHref: string;
}) {
  const orders = useMemo(() => questions.map((q) => (q.kind === "mcq" && q.options ? optionOrder(q.options.length) : [])), [questions]);
  const [i, setI] = useState(0);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [chosen, setChosen] = useState<number | null>(null); // original option index
  const [revealed, setRevealed] = useState(false);
  const [saved, setSaved] = useState<"no" | "saving" | "yes" | "error">("no");

  const done = answers.length === questions.length;
  const q = questions[i];

  function answer(correct: boolean) {
    const next = [...answers, { question_id: q.id, concept_key: q.concept_key, correct }];
    setAnswers(next);
    if (next.length === questions.length) save(next);
  }

  function next() {
    setI((n) => n + 1);
    setChosen(null);
    setRevealed(false);
  }

  async function save(all: Answer[]) {
    setSaved("saving");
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
    const wrong = questions.filter((qq, k) => !answers[k]?.correct);
    return (
      <div className="space-y-4">
        <div className={`${card} p-5 text-center`}>
          <div className="text-[15px] text-muted">{title}</div>
          <div className="mt-1 text-5xl font-bold" style={{ color: score >= 70 ? GOOD : score >= 50 ? BOX_META.concept.color : BAD }}>
            {score}%
          </div>
          <div className="mt-1 text-[15px]">
            {answers.filter((a) => a.correct).length} מתוך {answers.length} נכונות
          </div>
          <div className="mt-2 text-[13px] text-muted">
            {saved === "saving" ? "שומר..." : saved === "yes" ? "נשמר. הנושאים החלשים מתעדכנים." : saved === "error" ? "השמירה נכשלה (התוצאה לא נספרה)" : ""}
          </div>
        </div>

        {wrong.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-lg font-bold text-accent">מה לחזור עליו ({wrong.length})</h2>
            {wrong.map((qq) => {
              const c = qq.concept_key ? concepts[qq.concept_key] : undefined;
              return (
                <details key={qq.id} className={`${card} p-4`}>
                  <summary className="font-medium">
                    <Md>{qq.question_md}</Md>
                  </summary>
                  <div className="mt-3 space-y-2 border-t border-line pt-3">
                    {qq.kind === "mcq" && qq.options && qq.correct_index !== null ? (
                      <div>
                        <span className="font-semibold" style={{ color: GOOD }}>
                          התשובה הנכונה:{" "}
                        </span>
                        <Md className="inline-block">{qq.options[qq.correct_index]}</Md>
                      </div>
                    ) : null}
                    {qq.kind === "open" && qq.answer_md ? <Md>{qq.answer_md}</Md> : null}
                    {qq.explanation_md ? <Md className="text-[15px]">{qq.explanation_md}</Md> : null}
                    {c && (
                      <Link href={`/c/${slug}/sheet?q=${encodeURIComponent(c.title)}`} className="inline-block text-[14px] text-accent underline">
                        בדף הסיכום: {c.title}
                      </Link>
                    )}
                  </div>
                </details>
              );
            })}
          </section>
        )}

        <div className="flex gap-2">
          <a href={againHref} className={`${btn.primary} flex-1`}>
            {kind === "review" ? "מבחן חזרה נוסף" : "שוב"}
          </a>
          <Link href={`/c/${slug}`} className={`${btn.ghost} flex-1`}>
            לקורס
          </Link>
        </div>
      </div>
    );
  }

  const answered = answers.length > i;
  const isLast = i === questions.length - 1;
  const order = orders[i];

  return (
    <div className="space-y-4">
      <div>
        <div className="flex justify-between text-[14px] text-muted">
          <span>
            שאלה {i + 1} מתוך {questions.length}
          </span>
          <span>{q.kind === "mcq" ? "אמריקאית" : "פתוחה"}</span>
        </div>
        <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-accent-soft">
          <div className="h-full bg-accent transition-all" style={{ width: `${((i + (answered ? 1 : 0)) / questions.length) * 100}%` }} />
        </div>
      </div>

      <div className={`${card} p-4`}>
        <Md>{q.question_md}</Md>
      </div>

      {q.kind === "mcq" && q.options && q.correct_index !== null ? (
        <div className="space-y-2">
          {order.map((orig) => {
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
                className={`${card} block w-full p-3 text-start active:bg-accent-soft`}
                style={style}
              >
                <Md>{q.options![orig]}</Md>
              </button>
            );
          })}
          {chosen !== null && (
            <div className={`${card} p-4`}>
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

      {answered && (
        <button type="button" className={`${btn.primary} w-full`} onClick={next}>
          {isLast ? "לתוצאות" : "לשאלה הבאה"}
        </button>
      )}
    </div>
  );
}
