"use client";

// An order question: numbered slots on top, a bank of cards below (some cards may not belong at all).
// Tap a card to put it in the next empty slot; tap a placed card to send it back; the arrows swap a card
// with the one above or below it. "Check" marks every slot right or wrong against the closest accepted
// order (some questions accept more than one order) and shows the right order.
import { useMemo, useState } from "react";
import { MdInline } from "./Md";
import { btn, card } from "./ui";
import { closestOrder, orderCorrect, seeded, shuffle } from "@/lib/quiz";

const GOOD = "var(--good)";
const BAD = "var(--c-important)";

export function OrderQuestion({ id, options, orders, onAnswer }: { id: string; options: string[]; orders: number[][]; onAnswer: (correct: boolean) => void }) {
  const n = orders[0]?.length ?? 0;
  // The bank is shuffled repeatably from the question id (server and phone agree).
  const bank = useMemo(() => shuffle(options.map((_, i) => i), seeded(`order:${id}`)), [id, options]);
  const [slots, setSlots] = useState<(number | null)[]>(() => Array.from({ length: n }, () => null));
  const [checked, setChecked] = useState(false);
  const placed = new Set(slots.filter((x): x is number => x !== null));
  const full = slots.every((x) => x !== null);
  const best = checked ? closestOrder(orders, slots) : null;
  const right = checked && orderCorrect(orders, slots);

  const put = (opt: number) => {
    if (checked) return;
    const k = slots.indexOf(null);
    if (k < 0) return;
    setSlots((s) => s.map((x, i) => (i === k ? opt : x)));
  };
  const takeBack = (k: number) => {
    if (checked) return;
    setSlots((s) => s.map((x, i) => (i === k ? null : x)));
  };
  const swap = (a: number, b: number) => {
    if (checked || b < 0 || b >= n) return;
    setSlots((s) => {
      const t = [...s];
      [t[a], t[b]] = [t[b], t[a]];
      return t;
    });
  };
  const check = () => {
    setChecked(true);
    onAnswer(orderCorrect(orders, slots));
  };

  return (
    <div className="rise space-y-3">
      <p className="text-[14px] text-muted">
        {checked ? (right ? "הסדר נכון." : "המספרים הירוקים במקום, האדומים לא.") : `נוגעים בכרטיס כדי לשים אותו בשלב הבא (${n} שלבים). לא כל הכרטיסים שייכים. נגיעה בכרטיס שכבר הונח מחזירה אותו.`}
      </p>

      <ol className="space-y-2">
        {slots.map((opt, k) => {
          const good = checked && best !== null && opt === best[k];
          const bad = checked && !good;
          return (
            <li key={k} className="flex items-stretch gap-2">
              <span
                className="flex w-9 shrink-0 items-center justify-center rounded-xl text-[16px] font-bold"
                style={good ? { background: GOOD, color: "#fff" } : bad ? { background: BAD, color: "#fff" } : { background: "var(--accent-soft)", color: "var(--accent)" }}
              >
                {k + 1}
              </span>
              <button
                type="button"
                disabled={checked || opt === null}
                onClick={() => takeBack(k)}
                className={`${card} min-h-12 min-w-0 flex-1 p-2.5 text-start text-[14.5px] transition`}
                style={
                  opt === null
                    ? { borderStyle: "dashed", opacity: 0.7 }
                    : good
                      ? { boxShadow: `inset 0 0 0 2px ${GOOD}` }
                      : bad
                        ? { boxShadow: `inset 0 0 0 2px ${BAD}` }
                        : undefined
                }
              >
                {opt === null ? <span className="text-muted">{slots.indexOf(null) === k ? "השלב הבא" : ""}</span> : <MdInline>{options[opt]}</MdInline>}
                {bad && best !== null && (
                  <span className="mt-1 block text-[12.5px]" style={{ color: GOOD }}>
                    ← <MdInline>{options[best[k]]}</MdInline>
                  </span>
                )}
              </button>
              {!checked && opt !== null && (
                <span className="flex flex-col gap-1">
                  <button type="button" aria-label="למעלה" disabled={k === 0} onClick={() => swap(k, k - 1)} className="h-[22px] w-8 rounded-lg bg-accent-soft text-[12px] text-accent disabled:opacity-30">
                    ▲
                  </button>
                  <button type="button" aria-label="למטה" disabled={k === n - 1} onClick={() => swap(k, k + 1)} className="h-[22px] w-8 rounded-lg bg-accent-soft text-[12px] text-accent disabled:opacity-30">
                    ▼
                  </button>
                </span>
              )}
            </li>
          );
        })}
      </ol>

      {!checked && (
        <div className="space-y-2">
          <p className="text-[13px] font-semibold text-muted">בנק הכרטיסים</p>
          <div className="flex flex-wrap gap-2">
            {bank.map((opt) =>
              placed.has(opt) ? null : (
                <button
                  key={opt}
                  type="button"
                  disabled={full}
                  onClick={() => put(opt)}
                  className={`${card} min-h-11 max-w-full px-3 py-2 text-start text-[14.5px] transition active:scale-[0.98] disabled:opacity-50`}
                  style={{ boxShadow: "inset 0 0 0 2px var(--accent-soft)" }}
                >
                  <MdInline>{options[opt]}</MdInline>
                </button>
              ),
            )}
          </div>
        </div>
      )}

      {checked && orders.length > 1 && (
        <p className="text-[13.5px] text-muted">יש כאן יותר מסדר נכון אחד; הסימון לפי הסדר הנכון הקרוב לשלכם.</p>
      )}

      {!checked && (
        <div className="flex gap-2">
          <button type="button" className={`${btn.primary} flex-1`} disabled={!full} onClick={check}>
            {full ? "בדיקה" : `מלאו את כל השלבים (${placed.size}/${n})`}
          </button>
          {placed.size > 0 && (
            <button type="button" className={btn.ghost} onClick={() => setSlots(Array.from({ length: n }, () => null))}>
              ניקוי
            </button>
          )}
        </div>
      )}
    </div>
  );
}
