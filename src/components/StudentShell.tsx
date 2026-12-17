"use client";

// Student app shell: the bottom tab bar (map, summary, leagues, settings), the slide-in of a page
// coming from another tab, and the backdrop's scroll parallax and per-tab tint (data-tab on <html>).
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";

type Tab = { key: "map" | "sheet" | "leagues" | "settings"; label: string; icon: string; href: string };

export function tabsFor(slug: string): Tab[] {
  return [
    { key: "map", label: "מפה", icon: "🗺️", href: `/c/${slug}` },
    { key: "sheet", label: "סיכום", icon: "📖", href: `/c/${slug}/sheet` },
    { key: "leagues", label: "ליגות", icon: "🏆", href: "/leagues" },
    { key: "settings", label: "הגדרות", icon: "⚙️", href: "/settings" },
  ];
}

/** Which tab a path belongs to, or null where the bar is hidden (lessons, tests, sign-in). */
export function tabOf(path: string, slug: string): Tab["key"] | null {
  const base = `/c/${slug}`;
  if (path === base || path === "/") return "map";
  if (path === `${base}/sheet` || path === `${base}/pdf`) return "sheet";
  if (path === "/leagues") return "leagues";
  if (path === "/settings" || path === "/guide" || path === "/staff") return "settings";
  return null;
}

const ORDER = ["map", "sheet", "leagues", "settings"];
let lastTab: string | null = null;

export function StudentShell({ slug, children }: { slug: string; children: ReactNode }) {
  const path = usePathname();
  const tab = tabOf(path, slug);
  const tabs = tabsFor(slug);

  // Slide direction: from the side of the tab we came from (RTL: later tabs are to the left).
  const from = lastTab;
  const anim = tab && from && from !== tab ? (ORDER.indexOf(tab) > ORDER.indexOf(from) ? "tab-in-left" : "tab-in-right") : "";
  useEffect(() => {
    if (tab) lastTab = tab;
    const el = document.documentElement;
    if (tab) el.dataset.tab = tab;
  }, [tab]);

  // Backdrop parallax: drifts at a fraction of the scroll, one update per frame.
  const frame = useRef(0);
  useEffect(() => {
    const el = document.documentElement;
    const onScroll = () => {
      if (frame.current) return;
      frame.current = requestAnimationFrame(() => {
        frame.current = 0;
        el.style.setProperty("--parallax", `${Math.round(-window.scrollY * 0.12)}px`);
      });
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const i = tab ? ORDER.indexOf(tab) : -1;
  return (
    <>
      <div key={path} className={anim}>
        {children}
      </div>
      {tab && (
        <>
          <div className="h-20" aria-hidden />
          <nav className="tab-bar" aria-label="ניווט">
            <div className="relative mx-auto flex max-w-2xl">
              <span className="tab-pill" style={{ insetInlineStart: 0, transform: `translateX(${-i * 100}%)` }} aria-hidden />
              {tabs.map((t) => (
                <Link key={t.key} href={t.href} aria-current={t.key === tab ? "page" : undefined} prefetch>
                  <span className="tab-icon" aria-hidden>
                    {t.icon}
                  </span>
                  {t.label}
                </Link>
              ))}
            </div>
          </nav>
        </>
      )}
    </>
  );
}
