// Shared screen pieces: top bar, buttons, notices. Same patterns as Recipe Book.
import Link from "next/link";
import type { ReactNode } from "react";

export const btn = {
  primary:
    "inline-flex items-center justify-center gap-2 rounded-2xl bg-accent px-5 py-3.5 text-[17px] font-semibold text-[var(--on-accent)] shadow-sm active:scale-[0.98] transition disabled:opacity-50",
  soft: "inline-flex items-center justify-center gap-2 rounded-2xl bg-accent-soft px-4 py-3 text-[16px] font-medium active:scale-[0.98] transition disabled:opacity-50",
  ghost: "inline-flex items-center justify-center gap-2 rounded-2xl px-4 py-3 text-[16px] font-medium ring-1 ring-line active:bg-accent-soft disabled:opacity-50",
};

export const field =
  "w-full rounded-2xl bg-card px-4 py-3.5 text-[16px] ring-1 ring-line placeholder:text-muted/70 focus:outline-none focus:ring-2 focus:ring-accent";

export const card = "rounded-2xl bg-card ring-1 ring-line";

/** Top bar with an optional back link and actions on the other side. */
export function TopBar({ back, title, children }: { back?: string; title?: ReactNode; children?: ReactNode }) {
  return (
    <header className="sticky top-0 z-20 -mx-4 flex min-h-14 items-center gap-2 bg-background/90 px-4 py-2 backdrop-blur">
      {back && (
        <Link href={back} aria-label="חזרה" className="flex h-11 w-11 items-center justify-center rounded-full text-2xl active:bg-accent-soft">
          →
        </Link>
      )}
      <div className="min-w-0 flex-1 truncate text-lg font-semibold text-accent">{title}</div>
      {children}
    </header>
  );
}

export function Notice({ tone = "info", title, children }: { tone?: "info" | "error"; title: string; children?: ReactNode }) {
  const color = tone === "error" ? "var(--c-important)" : "var(--c-formula)";
  return (
    <div className="mt-4 rounded-2xl p-4 ring-1" style={{ background: `color-mix(in srgb, ${color} 8%, var(--card))`, ["--tw-ring-color" as string]: color }}>
      <div className="font-semibold" style={{ color }}>
        {title}
      </div>
      {children && <div className="mt-2 text-[15px] leading-relaxed">{children}</div>}
    </div>
  );
}

export function formatDate(d: string | null): string {
  if (!d) return "";
  const [y, m, day] = d.slice(0, 10).split("-");
  return `${Number(day)}.${Number(m)}.${y}`;
}

const TONE = { good: "var(--good)", mid: "var(--c-concept)", bad: "var(--c-important)" } as const;

/** Round progress ring (pure SVG, works in server components). */
export function Ring({
  percent,
  size = 56,
  stroke = 6,
  tone = "good",
  label,
  sub,
}: {
  percent: number;
  size?: number;
  stroke?: number;
  tone?: keyof typeof TONE;
  label?: string;
  sub?: string;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const p = Math.max(0, Math.min(100, percent));
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} role="img" aria-label={`${p}%`}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--accent-soft)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={TONE[tone]}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - p / 100)}
          className="ring-arc"
          style={{ ["--ring-c" as string]: c }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
        <span className="font-bold" style={{ fontSize: size * 0.26, color: TONE[tone] }}>
          {label ?? `${p}%`}
        </span>
        {sub && <span className="mt-0.5 text-muted" style={{ fontSize: Math.max(10, size * 0.13) }}>{sub}</span>}
      </div>
    </div>
  );
}

/** Grey placeholder block shown while a screen loads. */
export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`skeleton rounded-2xl ${className}`} />;
}

/** Small rounded label, e.g. "12 שאלות". */
export function Chip({ children, color }: { children: ReactNode; color?: string }) {
  return (
    <span
      className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[12.5px] font-medium"
      style={{ background: `color-mix(in srgb, ${color ?? "var(--accent)"} 12%, transparent)`, color: color ?? "var(--accent)" }}
    >
      {children}
    </span>
  );
}

/** Ownership line for the student app (login, settings, guide). `full` adds the no-copying sentence. */
export function Copyright({ full = false }: { full?: boolean }) {
  return (
    <footer className="mt-8 mb-4 text-center text-[12.5px] leading-relaxed text-muted">
      <div>© 2026 איתי לאבסקי. כל הזכויות שמורות.</div>
      {full && <div>התכנים באפליקציה (סיכומים, שאלות, שרטוטים והנפשות) נכתבו על ידי איתי לאבסקי. אין להעתיק או להפיץ אותם בלי רשות.</div>}
    </footer>
  );
}
