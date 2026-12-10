// Shared screen pieces: top bar, buttons, notices. Same patterns as Recipe Book.
import Link from "next/link";
import type { ReactNode } from "react";

export const btn = {
  primary:
    "inline-flex items-center justify-center gap-2 rounded-2xl bg-accent px-5 py-3.5 text-[17px] font-semibold text-white shadow-sm active:scale-[0.98] transition disabled:opacity-50 dark:text-[#11161d]",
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
