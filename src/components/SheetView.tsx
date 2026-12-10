"use client";

// The course cheat sheet: legend, contents, glossary, refresher, then one section per topic.
// Filter by lecture / recitation, search, and open or close sections.
import { useMemo, useState } from "react";
import { Box, Legend } from "./Box";
import { Md } from "./Md";
import { field } from "./ui";
import { BOX_META, type Sheet, type SheetBlock, type Tag } from "@/lib/types";

type Filter = "all" | Tag;

function sessionLabel(s?: string): string | undefined {
  if (!s) return undefined;
  const m = s.match(/^(lecture|recitation)-(\d+)$/);
  if (!m) return s;
  return `${m[1] === "lecture" ? "הרצאה" : "תרגול"} ${m[2]}`;
}

function matches(b: SheetBlock, q: string, filter: Filter): boolean {
  if (b.type === "box" && filter !== "all" && b.tag && b.tag !== filter) return false;
  if (!q) return true;
  const text = b.type === "box" ? `${b.title}\n${b.md}` : b.md;
  return text.toLowerCase().includes(q);
}

export function SheetView({ sheet, sessionLinks }: { sheet: Sheet; sessionLinks: Record<string, string> }) {
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();

  const sections = useMemo(
    () =>
      sheet.sections.map((s, i) => {
        // Number concept / formula / example boxes within each section, each type separately (2.1, 2.2...).
        const counters: Record<string, number> = {};
        const blocks = s.blocks.map((b) => {
          if (b.type !== "box" || !BOX_META[b.box_type]?.numbered) return { b, num: undefined };
          counters[b.box_type] = (counters[b.box_type] ?? 0) + 1;
          return { b, num: `${i + 1}.${counters[b.box_type]}` };
        });
        return { ...s, n: i + 1, blocks: blocks.filter(({ b }) => matches(b, q, filter)) };
      }),
    [sheet, q, filter],
  );
  const shown = sections.filter((s) => s.blocks.some(({ b }) => b.type === "box") || (!q && filter === "all"));
  const filtering = !!q || filter !== "all";

  const renderBlock = (b: SheetBlock, key: string, num?: string) =>
    b.type === "prose" ? (
      <Md key={key}>{b.md}</Md>
    ) : (
      <Box
        key={key}
        kind={b.box_type}
        title={b.title}
        md={b.md}
        number={num}
        source={b.session ? { label: sessionLabel(b.session)!, href: sessionLinks[b.session] } : undefined}
      />
    );

  return (
    <div className="space-y-4">
      <div className="flex rounded-2xl bg-accent-soft p-1 text-[15px]">
        {(
          [
            ["all", "הכל"],
            ["lecture", "הרצאות"],
            ["recitation", "תרגולים"],
          ] as [Filter, string][]
        ).map(([v, label]) => (
          <button
            key={v}
            type="button"
            onClick={() => setFilter(v)}
            className={`flex-1 rounded-xl py-2.5 font-medium transition ${filter === v ? "bg-card shadow-sm" : "text-muted"}`}
          >
            {label}
          </button>
        ))}
      </div>
      <input className={field} placeholder="חיפוש בדף הסיכום" value={query} onChange={(e) => setQuery(e.target.value)} type="search" />

      {!filtering && (
        <>
          <nav className="rounded-xl bg-card p-3 ring-1 ring-line">
            <div className="mb-1 text-sm font-semibold text-muted">תוכן עניינים</div>
            <ol className="space-y-1 text-[15px]">
              {sheet.glossary?.length ? (
                <li>
                  <a href="#glossary" className="text-accent">
                    מילון מושגים
                  </a>
                </li>
              ) : null}
              {sheet.refresher?.length ? (
                <li>
                  <a href="#refresher" className="text-accent">
                    תזכורת: יסודות
                  </a>
                </li>
              ) : null}
              {sheet.sections.map((s, i) => (
                <li key={i}>
                  <a href={`#sec-${i + 1}`} className="text-accent">
                    {i + 1}. {s.title_he}
                  </a>
                </li>
              ))}
            </ol>
          </nav>
          <Legend />
          {sheet.glossary?.length ? (
            <details id="glossary" className="rounded-xl bg-card p-3 ring-1 ring-line">
              <summary className="font-semibold text-accent">מילון מושגים ({sheet.glossary.length})</summary>
              <dl className="mt-2 space-y-2 text-[15px]">
                {sheet.glossary.map((g, i) => (
                  <div key={i}>
                    <dt className="inline font-bold" style={{ color: "var(--c-concept)" }}>
                      {g.he}
                    </dt>
                    <dd className="inline"> - {g.def}</dd>
                  </div>
                ))}
              </dl>
            </details>
          ) : null}
          {sheet.refresher?.length ? (
            <section id="refresher" className="space-y-3">
              <h2 className="text-lg font-bold text-accent">תזכורת: יסודות</h2>
              {sheet.refresher.map((b, i) => renderBlock(b, `r${i}`))}
            </section>
          ) : null}
        </>
      )}

      {shown.length === 0 && <p className="py-8 text-center text-muted">לא נמצא דבר בסינון הזה</p>}
      {shown.map((s) => (
        <details key={s.n} id={`sec-${s.n}`} open className="group scroll-mt-16">
          <summary className="flex items-center gap-2 border-b-2 border-accent/30 py-2 text-lg font-bold text-accent">
            <span className="flex-1">
              {s.n}. {s.title_he}
            </span>
            <span className="text-sm font-normal text-muted transition group-open:rotate-90">‹</span>
          </summary>
          <div className="mt-3 space-y-3">{s.blocks.map(({ b, num }, j) => renderBlock(b, `${s.n}-${j}`, num))}</div>
        </details>
      ))}
    </div>
  );
}
