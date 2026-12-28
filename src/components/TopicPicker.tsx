"use client";

// The "questions by topic" screen: tap topics to choose them (none = all), choose the kind and the
// number of questions, and start. The test itself is /c/<slug>/test?t=...
import Link from "next/link";
import { useState } from "react";
import { MdInline } from "./Md";
import { btn, card } from "./ui";
import type { TopicCard } from "@/lib/server/study";

type Kind = "all" | "mcq" | "match" | "order";
const KINDS: [Kind, string][] = [
  ["all", "הכול"],
  ["mcq", "אמריקאיות"],
  ["match", "מתיחת קו"],
  ["order", "סידור"],
];
const COUNTS = [5, 10, 20, 40];

export function TopicPicker({ slug, topics }: { slug: string; topics: TopicCard[] }) {
  const [chosen, setChosen] = useState<string[]>([]);
  const [kind, setKind] = useState<Kind>("all");
  const [count, setCount] = useState(10);

  if (!topics.length) return <p className="py-10 text-center text-muted">אין עדיין שאלות בקורס הזה</p>;

  const active = chosen.length ? topics.filter((t) => chosen.includes(t.id)) : topics;
  const available = active.reduce((a, t) => a + (kind === "all" ? t.total : t[kind]), 0);
  const n = Math.min(count, available);
  const chip = (on: boolean) => `min-h-10 rounded-full px-4 text-[14.5px] font-medium transition active:scale-[0.98] ${on ? "bg-accent text-[var(--on-accent)]" : "bg-accent-soft text-accent"}`;

  return (
    <div className="pb-28">
      <p className="mt-1 text-[14.5px] text-muted">בוחרים נושא אחד או כמה. בלי בחירה, השאלות מתחלקות שווה בין כל הנושאים.</p>

      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="סוג השאלות">
        {KINDS.map(([k, label]) => (
          <button key={k} type="button" aria-pressed={kind === k} className={chip(kind === k)} onClick={() => setKind(k)}>
            {label}
          </button>
        ))}
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2" role="group" aria-label="מספר השאלות">
        {COUNTS.map((c) => (
          <button key={c} type="button" aria-pressed={count === c} className={chip(count === c)} onClick={() => setCount(c)}>
            {c}
          </button>
        ))}
        <span className="text-[13.5px] text-muted">שאלות</span>
      </div>

      <ul className="mt-4 space-y-2">
        {topics.map((t) => {
          const on = chosen.includes(t.id);
          const p = t.strength === null ? null : Math.round(t.strength * 100);
          return (
            <li key={t.id}>
              <button
                type="button"
                aria-pressed={on}
                onClick={() => setChosen((c) => (on ? c.filter((x) => x !== t.id) : [...c, t.id]))}
                className={`${card} flex w-full items-center gap-3 p-3 text-start transition active:scale-[0.99]`}
                style={on ? { boxShadow: "inset 0 0 0 2px var(--accent)", background: "var(--accent-soft)" } : undefined}
              >
                <span
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[16px] font-bold text-white"
                  style={{ background: on ? "var(--accent)" : t.color, color: on ? "var(--on-accent)" : "#fff" }}
                >
                  {on ? "✓" : t.number}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">
                    <MdInline>{t.title}</MdInline>
                  </span>
                  <span className="block text-[13px] text-muted">
                    {t.mcq} אמריקאיות{t.match ? ` · ${t.match} מתיחת קו` : ""}{t.order ? ` · ${t.order} סידור` : ""}
                    {p === null ? " · עוד לא נבחנת" : ` · שליטה ${p}%`}
                  </span>
                  {p !== null && (
                    <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-accent-soft" aria-hidden>
                      <span className="block h-full rounded-full" style={{ width: `${p}%`, background: p >= 70 ? "var(--good)" : p >= 50 ? "var(--c-concept)" : "var(--c-important)" }} />
                    </span>
                  )}
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      <div className="fixed inset-x-0 bottom-0 z-10 bg-background/95 px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] backdrop-blur">
        <div className="mx-auto max-w-2xl">
          {n > 0 ? (
            <Link href={`/c/${slug}/test?t=${chosen.length ? chosen.join(",") : "all"}&k=${kind}&n=${n}`} prefetch={false} className={`${btn.primary} w-full`}>
              {chosen.length === 0 ? "תרגול מכל הנושאים" : chosen.length === 1 ? "תרגול הנושא" : `תרגול ${chosen.length} נושאים`} ({n})
            </Link>
          ) : (
            <p className="py-3 text-center text-[15px] text-muted">אין שאלות מהסוג הזה בנושאים שנבחרו</p>
          )}
        </div>
      </div>
    </div>
  );
}
