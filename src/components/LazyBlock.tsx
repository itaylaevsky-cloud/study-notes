"use client";

// One block of a long page, in the page only while it is near the screen. The full course sheet has
// hundreds of formulas (over 100,000 elements when all of it is drawn), which froze students' phones.
// Far from the screen the block is an empty box of the same height: a guess before the first time
// (blockHeight in src/lib/lazyBlocks.ts), the real height after it.
import { startTransition, useEffect, useRef, useState, type ReactNode } from "react";

/** How far from the screen a block is drawn, so normal scrolling never meets an empty box. */
const MARGIN = "1200px 0px";

// One observer for all the blocks of the page.
const listeners = new Map<Element, (near: boolean) => void>();
let observer: IntersectionObserver | null = null;

function watch(el: Element, onNear: (near: boolean) => void): () => void {
  observer ??= new IntersectionObserver((entries) => entries.forEach((e) => listeners.get(e.target)?.(e.isIntersecting)), { rootMargin: MARGIN });
  listeners.set(el, onNear);
  observer.observe(el);
  return () => {
    listeners.delete(el);
    observer?.unobserve(el);
  };
}

export function LazyBlock({
  estimate,
  initial = false,
  keep = false,
  children,
}: {
  /** Guessed height in pixels, until the block is drawn once. */
  estimate: number;
  /** Drawn from the first render (the top of the page). */
  initial?: boolean;
  /** Once drawn, stays drawn (an open editor, a widget with its own state). */
  keep?: boolean;
  children: () => ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(initial);
  const [height, setHeight] = useState(estimate);
  const keepRef = useRef(keep);

  useEffect(() => {
    keepRef.current = keep;
  }, [keep]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    return watch(el, (now) => {
      if (!now && keepRef.current) return;
      const h = el.offsetHeight; // 0 inside a closed section
      startTransition(() => {
        if (!now && h) setHeight(h);
        setNear(now);
      });
    });
  }, []);

  // A block above the screen that turns out taller or shorter than its box (also later, when its image
  // or widget loads) would push the text being read, so the scroll moves with it. (Safari has no scroll
  // anchoring of its own, and Chrome's jumped here, so globals.css turns it off for the sheet.) A resize observer runs
  // before the screen is painted.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let last = el.offsetHeight;
    const ro = new ResizeObserver(() => {
      const h = el.offsetHeight;
      if (!h) return; // closed section
      const change = h - last;
      if (change && last && el.getBoundingClientRect().top + last <= 0) window.scrollBy({ top: change, behavior: "instant" });
      last = h;
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <div ref={ref} style={near ? undefined : { height }} aria-busy={near ? undefined : true}>
      {near ? children() : null}
    </div>
  );
}

/** Jumps to an element at once and holds it in place while the blocks around it are drawn, until the
 *  reader touches the page. (A smooth scroll would draw every block on the way and miss the target.) */
export function jumpTo(id: string): void {
  const el = document.getElementById(id);
  if (!el) return;
  const end = performance.now() + 2000;
  let stopped = false;
  const stop = () => {
    stopped = true;
  };
  const events = ["touchstart", "wheel", "keydown", "pointerdown"] as const;
  events.forEach((e) => window.addEventListener(e, stop, { passive: true }));
  const hold = () => {
    if (!stopped && el.isConnected && performance.now() < end) {
      el.scrollIntoView({ behavior: "instant" });
      requestAnimationFrame(hold);
    } else events.forEach((e) => window.removeEventListener(e, stop));
  };
  hold();
}
