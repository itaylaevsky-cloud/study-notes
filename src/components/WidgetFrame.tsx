"use client";

// An interactive block: its own page in a sandboxed iframe (see src/lib/widget.ts for the safety rules).
// Grows to the height the block reports, so there is never a scroll bar inside the page.
import Link from "next/link";
import { MdInline } from "./Md";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { widgetDoc } from "@/lib/widget";
import { effectiveTheme, subscribePrefs } from "@/lib/prefs";

export function WidgetFrame({ title, html, hint, source }: { title: string; html: string; hint?: string; source?: { label: string; href?: string } }) {
  const ref = useRef<HTMLIFrameElement>(null);
  const [height, setHeight] = useState(160);
  const theme = useSyncExternalStore(subscribePrefs, effectiveTheme, () => null);
  const doc = useMemo(() => widgetDoc(html, theme ?? undefined), [html, theme]);

  useEffect(() => {
    function onMessage(e: MessageEvent) {
      if (e.source !== ref.current?.contentWindow) return;
      const h = (e.data as { studyWidgetHeight?: unknown })?.studyWidgetHeight;
      if (typeof h === "number" && h > 0) setHeight(Math.min(Math.ceil(h) + 4, 2400));
    }
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  return (
    <section className="sbox" data-kind="widget">
      <div className="sbox-title flex items-center gap-2">
        <span aria-hidden="true">▶</span>
        <span>אינטראקטיבי: <MdInline>{title}</MdInline></span>
      </div>
      <div className="sbox-body">
        {hint && <p className="mb-2 text-[14px] text-muted"><MdInline>{hint}</MdInline></p>}
        <iframe
          ref={ref}
          title={title}
          srcDoc={doc}
          sandbox="allow-scripts"
          loading="lazy"
          referrerPolicy="no-referrer"
          className="block w-full border-0 bg-transparent"
          style={{ height, colorScheme: "normal" }}
        />
        {source && (
          <div className="mt-2 text-[12.5px] text-muted">
            {source.href ? (
              <Link href={source.href} className="underline">
                {source.label}
              </Link>
            ) : (
              source.label
            )}
          </div>
        )}
      </div>
    </section>
  );
}
