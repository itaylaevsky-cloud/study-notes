"use client";

// The cheat sheet as a PDF, built by the GitHub Action. Pages are shown as images (they work in every
// phone browser, with pinch zoom); the PDF file itself is one tap away. While a build runs, poll.
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { readPrefs, subscribePrefs } from "@/lib/prefs";
import { btn, card } from "@/components/ui";
import type { PdfStatus } from "@/lib/server/study";

const STUCK_MS = 15 * 60_000;

export function PdfScreen({ slug, latestVersion, initial }: { slug: string; latestVersion: number; initial: PdfStatus | null }) {
  const [st, setSt] = useState<PdfStatus | null>(initial);
  const [latest, setLatest] = useState(latestVersion);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showError, setShowError] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const defaultBw = useSyncExternalStore(subscribePrefs, () => readPrefs().pdf === "bw", () => false);
  const [choice, setChoice] = useState<boolean | null>(null);

  const running = !!st && (st.status === "queued" || st.status === "running") && now - new Date(st.requested_at).getTime() < STUCK_MS;
  const stuck = !!st && (st.status === "queued" || st.status === "running") && !running;
  const done = st?.status === "done" && !!st.pages;
  const outdated = done && st!.sheet_version < latest;
  const hasBw = done && !!st!.pages_bw;
  const bw = hasBw && (choice ?? defaultBw);
  const pageCount = done ? (bw ? st!.pages_bw! : st!.pages!) : 0;
  const q = bw ? "&bw=1" : "";

  const refresh = useCallback(async () => {
    const res = await fetch(`/api/pdf/${slug}`, { cache: "no-store" });
    if (!res.ok) return;
    const a = await res.json();
    setSt(a.status);
    if (a.latestVersion) setLatest(a.latestVersion);
    setNow(Date.now());
  }, [slug]);

  useEffect(() => {
    if (!running) return;
    const t = setInterval(refresh, 8000);
    return () => clearInterval(t);
  }, [running, refresh]);

  async function build() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/pdf/${slug}`, { method: "POST" });
      const a = await res.json();
      if (!res.ok) throw new Error(a.error ?? "ההפעלה נכשלה");
      await refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const minutes = st ? Math.max(0, Math.round((now - new Date(st.requested_at).getTime()) / 60_000)) : 0;

  return (
    <div className="space-y-4">
      <div className={`${card} p-4`}>
        {running ? (
          <>
            <div className="flex items-center gap-3">
              <span className="h-5 w-5 animate-spin rounded-full border-2 border-accent border-t-transparent" />
              <span className="font-semibold text-accent">{st!.status === "queued" ? "ממתין לשרת הקומפילציה..." : "מקמפל את גרסה " + st!.sheet_version + "..."}</span>
            </div>
            <p className="mt-2 text-[14px] text-muted">זה לוקח בדרך כלל 2 עד 4 דקות. אפשר לצאת מהמסך, הקומפילציה ממשיכה. {minutes > 0 ? `(עברו ${minutes} דק')` : ""}</p>
          </>
        ) : done ? (
          <>
            <div className="font-semibold text-accent">
              PDF של גרסה {st!.sheet_version} · {st!.pages} עמודים
            </div>
            {outdated && <p className="mt-1 text-[14px]" style={{ color: "var(--c-important)" }}>יש גרסה חדשה יותר של דף הסיכום ({latest}). כדאי לקמפל מחדש.</p>}
          </>
        ) : st?.status === "failed" ? (
          <>
            <div className="font-semibold" style={{ color: "var(--c-important)" }}>
              הקומפילציה האחרונה נכשלה
            </div>
            {st.error && (
              <button type="button" className="mt-1 text-[14px] text-muted underline" onClick={() => setShowError((v) => !v)}>
                {showError ? "הסתר פרטים" : "הצג פרטים (להעביר ל-Claude)"}
              </button>
            )}
            {showError && st.error && (
              <pre dir="ltr" className="mt-2 max-h-64 overflow-auto rounded-lg bg-accent-soft p-2 text-[12px] whitespace-pre-wrap">
                {st.error}
              </pre>
            )}
          </>
        ) : stuck ? (
          <div className="font-semibold" style={{ color: "var(--c-important)" }}>
            הקומפילציה נתקעה. אפשר לנסות שוב.
          </div>
        ) : (
          <div className="text-muted">עוד לא נוצר PDF לקורס הזה.</div>
        )}

        {!running && (
          <button type="button" className={`${done && !outdated ? btn.soft : btn.primary} mt-3 w-full`} onClick={build} disabled={busy}>
            {busy ? "מפעיל..." : done ? (outdated ? `קמפל את גרסה ${latest}` : "קמפל מחדש") : "צור PDF"}
          </button>
        )}
        {error && (
          <p className="mt-2 text-[14px]" style={{ color: "var(--c-important)" }}>
            {error}
          </p>
        )}
      </div>

      {done && (
        <>
          {hasBw ? (
            <div className="flex rounded-xl bg-accent-soft p-1" role="radiogroup" aria-label="גרסה">
              {[
                { v: false, label: "צבעוני" },
                { v: true, label: "שחור-לבן להדפסה" },
              ].map((o) => (
                <button
                  key={String(o.v)}
                  type="button"
                  role="radio"
                  aria-checked={bw === o.v}
                  onClick={() => setChoice(o.v)}
                  className={`flex-1 rounded-lg py-2 text-[15px] font-semibold transition ${bw === o.v ? "bg-card text-accent shadow-sm" : "text-muted"}`}
                >
                  {o.label}
                </button>
              ))}
            </div>
          ) : (
            <p className="text-[13.5px] text-muted">גרסת השחור-לבן תיווצר בקומפילציה הבאה.</p>
          )}
          <a href={`/api/pdf/${slug}/file?download=1${q}`} className={`${btn.ghost} w-full`}>
            {bw ? "הורד PDF בשחור-לבן" : "הורד את קובץ ה-PDF"}
          </a>
          <div className="space-y-3">
            {Array.from({ length: pageCount }, (_, i) => (
              // eslint-disable-next-line @next/next/no-img-element -- page images from our own signed route
              <img
                key={`${st!.sheet_version}-${bw}-${i}`}
                src={`/api/pdf/${slug}/file?page=${i + 1}&v=${st!.sheet_version}${q}`}
                alt={`עמוד ${i + 1}`}
                loading={i < 2 ? "eager" : "lazy"}
                className="w-full rounded-lg bg-white shadow ring-1 ring-line"
                style={{ aspectRatio: "210 / 297" }}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
