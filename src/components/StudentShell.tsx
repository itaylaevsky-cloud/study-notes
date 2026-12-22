"use client";

// Student app shell: the bottom tab bar (map, summary, shop where it is on, leagues, settings), the slide-in of a page
// coming from another tab, and the backdrop's scroll parallax and per-tab tint (data-tab on <html>).
import Link from "next/link";
import { usePathname } from "next/navigation";
import { unlockAudio } from "@/lib/sound";
import { useEffect, useRef, useState, type ReactNode } from "react";

type Tab = { key: "map" | "sheet" | "shop" | "leagues" | "settings"; label: string; icon: string; href: string };

export function tabsFor(slug: string, shop: boolean): Tab[] {
  return [
    { key: "map", label: "מפה", icon: "🗺️", href: `/c/${slug}` },
    { key: "sheet", label: "סיכום", icon: "📖", href: `/c/${slug}/sheet` },
    ...(shop ? [{ key: "shop" as const, label: "חנות", icon: "🛒", href: `/c/${slug}/shop` }] : []),
    { key: "leagues", label: "ליגות", icon: "🏆", href: "/leagues" },
    { key: "settings", label: "הגדרות", icon: "⚙️", href: "/settings" },
  ];
}

/** Which tab a path belongs to, or null where the bar is hidden (lessons, tests, sign-in). */
export function tabOf(path: string, slug: string): Tab["key"] | null {
  const base = `/c/${slug}`;
  if (path === base || path === "/") return "map";
  if (path === `${base}/shop`) return "shop";
  if (path === `${base}/sheet` || path === `${base}/pdf`) return "sheet";
  if (path === "/leagues") return "leagues";
  if (path === "/settings" || path === "/guide" || path === "/staff") return "settings";
  return null;
}

const ORDER = ["map", "sheet", "shop", "leagues", "settings"];
let lastTab: string | null = null;

export function StudentShell({ slug: live, preview, shops, children }: { slug: string; preview?: string | null; /** Courses where the shop is on (mode.ts shopEnabled). */ shops: string[]; children: ReactNode }) {
  const path = usePathname();
  // Inside the staff preview of the staging course, the map and summary tabs stay in that course.
  const slug = preview && (path === `/c/${preview}` || path.startsWith(`/c/${preview}/`)) ? preview : live;
  const tab = tabOf(path, slug);
  const tabs = tabsFor(slug, shops.includes(slug));

  // Slide direction: from the side of the tab we came from (RTL: later tabs are to the left).
  const from = lastTab;
  const anim = tab && from && from !== tab ? (ORDER.indexOf(tab) > ORDER.indexOf(from) ? "tab-in-left" : "tab-in-right") : "";
  useEffect(() => {
    if (tab) lastTab = tab;
    const el = document.documentElement;
    if (tab) el.dataset.tab = tab;
  }, [tab]);

  // Phones allow sound only after a touch: every tap makes sure the audio is awake for the next sound.
  useEffect(() => {
    document.addEventListener("click", unlockAudio, { passive: true });
    return () => document.removeEventListener("click", unlockAudio);
  }, []);

  // Backdrop parallax: drifts at a fraction of the scroll, one update per frame, and stops once the
  // strip of waves has shown its lower band (90% of a screen), so long pages never run out of background.
  const frame = useRef(0);
  useEffect(() => {
    const el = document.documentElement;
    const onScroll = () => {
      if (frame.current) return;
      frame.current = requestAnimationFrame(() => {
        frame.current = 0;
        el.style.setProperty("--parallax", `${-Math.round(Math.min(window.scrollY * 0.12, window.innerHeight * 0.9))}px`);
      });
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Tapping a tab shows a moving bar and dims the page at once, until the new page arrives.
  const [pending, setPending] = useState<string | null>(null);
  const [shownPath, setShownPath] = useState(path);
  if (shownPath !== path) {
    setShownPath(path);
    setPending(null);
  }

  const i = tab ? tabs.findIndex((t) => t.key === (pending ?? tab)) : -1;
  return (
    <>
      {pending && <div className="tab-loading" role="progressbar" aria-label="טוען" />}
      <div key={path} className={`${anim} ${pending ? "tab-pending" : ""}`}>
        {children}
      </div>
      {tab && (
        <>
          <div className="h-20" aria-hidden />
          <nav className="tab-bar" aria-label="ניווט">
            <div className="relative mx-auto flex max-w-2xl">
              <span className="tab-pill" style={{ insetInlineStart: 0, width: `${100 / tabs.length}%`, transform: `translateX(${-i * 100}%)` }} aria-hidden />
              {tabs.map((t) => (
                <Link
                  key={t.key}
                  href={t.href}
                  aria-current={t.key === (pending ?? tab) ? "page" : undefined}
                  prefetch
                  onClick={() => t.key !== tab && setPending(t.key)}
                >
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
