"use client";

// Brings back an older cheat sheet version (copied as a new version), then opens the sheet.
import { useRouter } from "next/navigation";
import { useState } from "react";
import { btn } from "./ui";

export function RestoreButton({ slug, version, className = btn.soft, label = "שחזר את הגרסה הזו" }: { slug: string; version: number; className?: string; label?: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function restore() {
    if (!confirm(`לשחזר את גרסה ${version}? הגרסה הנוכחית נשמרת ואפשר לחזור אליה.`)) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/sheet/${slug}/restore`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ version }) });
      const a = await res.json();
      if (!res.ok) throw new Error(a.error ?? "השחזור נכשל");
      router.push(`/c/${slug}/sheet`);
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }
  return (
    <>
      <button type="button" className={className} onClick={restore} disabled={busy}>
        {busy ? "משחזר..." : label}
      </button>
      {error && <p className="mt-1 text-[14px]" style={{ color: "var(--c-important)" }}>{error}</p>}
    </>
  );
}
