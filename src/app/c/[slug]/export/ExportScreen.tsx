"use client";

// Export the cheat sheet as LaTeX in Itay's style: download the .tex, or open it in Overleaf (free),
// which compiles it to PDF with LuaLaTeX.
import { useState } from "react";
import { btn, card } from "@/components/ui";

export function ExportScreen({ slug, version }: { slug: string; version: number }) {
  const [bw, setBw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const q = `v=${version}${bw ? "&bw=1" : ""}`;

  async function openOverleaf() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/sheet/${slug}/tex?${q}&inline=1`, { cache: "no-store" });
      if (!res.ok) throw new Error(await res.text());
      const tex = await res.text();
      // Overleaf's "open a document" endpoint: a form POST with the source and the engine.
      const form = document.createElement("form");
      form.method = "POST";
      form.action = "https://www.overleaf.com/docs";
      form.target = "_blank";
      const add = (name: string, value: string) => {
        const t = document.createElement("textarea");
        t.name = name;
        t.value = value;
        form.appendChild(t);
      };
      add("encoded_snip", encodeURIComponent(tex));
      add("snip_name", `${slug}-summary.tex`);
      add("engine", "lualatex");
      form.style.display = "none";
      document.body.appendChild(form);
      form.submit();
      form.remove();
    } catch (e) {
      setError((e as Error).message || "הייצוא נכשל");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className={`${card} p-4`}>
        <div className="font-bold text-accent">סגנון</div>
        <label className="mt-3 flex items-center gap-3 text-[16px]">
          <input type="checkbox" className="h-5 w-5 accent-[var(--accent)]" checked={bw} onChange={(e) => setBw(e.target.checked)} />
          שחור-לבן להדפסה (כל סוג קופסה מקבל מסגרת משלו)
        </label>
      </div>

      <button type="button" className={`${btn.primary} w-full`} onClick={openOverleaf} disabled={busy}>
        {busy ? "מכין..." : "פתח ב-Overleaf ליצירת PDF"}
      </button>
      <p className="text-[14px] text-muted">
        Overleaf חינמי. בפעם הראשונה צריך להיכנס לחשבון, ואז הוא מקמפל לבד ב-LuaLaTeX ומציג את ה-PDF להורדה.
      </p>

      <a href={`/api/sheet/${slug}/tex?${q}`} className={`${btn.ghost} w-full`}>
        הורד קובץ .tex
      </a>
      <p className="text-[14px] text-muted">אפשר גם לשלוח את הקובץ ל-Claude בצ׳אט ולבקש PDF בסגנון של איתי.</p>

      {error && <p style={{ color: "var(--c-important)" }}>{error}</p>}
    </div>
  );
}
