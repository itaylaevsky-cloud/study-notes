"use client";

// A matching question ("connect the wires"): items on one side, targets on the other. Tap an item, then
// the target it belongs to, and a wire is drawn between them. Several items may go to the same target
// (e.g. "both"). When every item has a wire, "check" marks each wire right or wrong; the whole question
// counts as right only when every wire is right.
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { MdInline } from "./Md";
import { btn, card } from "./ui";
import { matchCorrect, matchTargets, seeded, shuffle, type MatchPair } from "@/lib/quiz";

const GOOD = "var(--good)";
const BAD = "var(--c-important)";
const WIRE = ["#4a2fa3", "#0f8f82", "#c25b12", "#1f5fbf", "#9b2f6f"];

type Line = { x1: number; y1: number; x2: number; y2: number; color: string; dash: boolean };

export function MatchQuestion({ id, pairs, onAnswer }: { id: string; pairs: MatchPair[]; onAnswer: (correct: boolean) => void }) {
  // Both sides shuffled, repeatably from the question id (server and phone agree).
  const { itemOrder, targets } = useMemo(() => {
    const rand = seeded(`match:${id}`);
    return { itemOrder: shuffle(pairs.map((_, i) => i), rand), targets: shuffle(matchTargets(pairs), rand) };
  }, [id, pairs]);
  const [wires, setWires] = useState<(string | null)[]>(() => pairs.map(() => null));
  const [picked, setPicked] = useState<number | null>(() => itemOrder[0] ?? null);
  const [checked, setChecked] = useState(false);

  const box = useRef<HTMLDivElement>(null);
  const itemEls = useRef<(HTMLButtonElement | null)[]>([]);
  const targetEls = useRef<(HTMLButtonElement | null)[]>([]);
  const [lines, setLines] = useState<Line[]>([]);

  // Wires are drawn from the inner edge of the item to the inner edge of its target, re-measured on resize.
  useLayoutEffect(() => {
    const draw = () => {
      const root = box.current?.getBoundingClientRect();
      if (!root) return;
      const out: Line[] = [];
      wires.forEach((t, i) => {
        if (t === null) return;
        const a = itemEls.current[i]?.getBoundingClientRect();
        const b = targetEls.current[targets.indexOf(t)]?.getBoundingClientRect();
        if (!a || !b) return;
        // Right to left: items are on the right, targets on the left.
        const rtl = a.left > b.left;
        const color = checked ? (t === pairs[i].target ? GOOD : BAD) : WIRE[itemOrder.indexOf(i) % WIRE.length];
        out.push({
          x1: (rtl ? a.left : a.right) - root.left,
          y1: a.top + a.height / 2 - root.top,
          x2: (rtl ? b.right : b.left) - root.left,
          y2: b.top + b.height / 2 - root.top,
          color,
          dash: checked && t !== pairs[i].target,
        });
      });
      setLines(out);
    };
    draw();
    const ro = new ResizeObserver(draw);
    if (box.current) ro.observe(box.current);
    return () => ro.disconnect();
  }, [wires, targets, checked, pairs, itemOrder]);

  const all = wires.every((w) => w !== null);
  const tapTarget = (t: string) => {
    if (checked || picked === null) return;
    setWires((w) => w.map((x, i) => (i === picked ? t : x)));
    // Move on to the next item without a wire, so the common case is item, target, item, target.
    const next = itemOrder.find((i) => i !== picked && wires[i] === null);
    setPicked(next ?? null);
  };
  const check = () => {
    setChecked(true);
    setPicked(null);
    onAnswer(matchCorrect(pairs, wires));
  };

  return (
    <div className="rise space-y-3">
      <p className="text-[14px] text-muted">{checked ? "החוטים הירוקים נכונים, האדומים לא." : "נוגעים בפריט ואז ביעד שלו. אפשר לחבר כמה פריטים לאותו יעד."}</p>
      <div ref={box} className="relative grid items-center gap-y-2" style={{ gridTemplateColumns: "minmax(0,1.25fr) 2.25rem minmax(0,1fr)" }}>
        <svg className="pointer-events-none absolute inset-0 h-full w-full overflow-visible" aria-hidden>
          {lines.map((l, k) => {
            const mid = (l.x1 + l.x2) / 2;
            return (
              <g key={k}>
                <path d={`M${l.x1},${l.y1} C${mid},${l.y1} ${mid},${l.y2} ${l.x2},${l.y2}`} fill="none" stroke={l.color} strokeWidth={3} strokeLinecap="round" strokeDasharray={l.dash ? "6 5" : undefined} />
                <circle cx={l.x1} cy={l.y1} r={4.5} fill={l.color} />
                <circle cx={l.x2} cy={l.y2} r={4.5} fill={l.color} />
              </g>
            );
          })}
        </svg>
        <div className="col-start-1 flex flex-col gap-2" style={{ gridRow: `1 / span 1` }}>
          {itemOrder.map((i) => {
            const t = wires[i];
            const right = checked && t === pairs[i].target;
            const wrong = checked && t !== pairs[i].target;
            return (
              <button
                key={i}
                ref={(el) => {
                  itemEls.current[i] = el;
                }}
                type="button"
                disabled={checked}
                onClick={() => setPicked(i)}
                className={`${card} min-h-12 w-full p-2.5 text-start text-[14.5px] transition`}
                style={{
                  boxShadow: picked === i ? "inset 0 0 0 2px var(--accent)" : right ? `inset 0 0 0 2px ${GOOD}` : wrong ? `inset 0 0 0 2px ${BAD}` : undefined,
                  background: picked === i ? "var(--accent-soft)" : undefined,
                }}
              >
                <MdInline>{pairs[i].item}</MdInline>
                {wrong && (
                  <span className="mt-1 block text-[12.5px]" style={{ color: GOOD }}>
                    ← <MdInline>{pairs[i].target}</MdInline>
                  </span>
                )}
              </button>
            );
          })}
        </div>
        <div className="col-start-3 row-start-1 flex flex-col justify-center gap-3">
          {targets.map((t, k) => (
            <button
              key={t}
              ref={(el) => {
                targetEls.current[k] = el;
              }}
              type="button"
              disabled={checked || picked === null}
              onClick={() => tapTarget(t)}
              className={`${card} min-h-12 w-full p-2.5 text-center text-[14.5px] font-semibold transition ${picked !== null && !checked ? "match-target-ready" : ""}`}
              style={picked !== null && !checked ? { boxShadow: "inset 0 0 0 2px var(--accent-soft)" } : undefined}
            >
              <MdInline>{t}</MdInline>
            </button>
          ))}
        </div>
      </div>
      {!checked && (
        <div className="flex gap-2">
          <button type="button" className={`${btn.primary} flex-1`} disabled={!all} onClick={check}>
            {all ? "בדיקה" : `חברו את כל הפריטים (${wires.filter((w) => w !== null).length}/${pairs.length})`}
          </button>
          {wires.some((w) => w !== null) && (
            <button
              type="button"
              className={btn.ghost}
              onClick={() => {
                setWires(pairs.map(() => null));
                setPicked(null);
              }}
            >
              ניקוי
            </button>
          )}
        </div>
      )}
    </div>
  );
}
