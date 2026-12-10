"use client";

// Copies text (from a prop, or fetched from a URL when pressed) to the clipboard.
import { useState } from "react";
import { btn } from "./ui";

export function CopyButton({ label, text, url, className = btn.soft }: { label: string; text?: string; url?: string; className?: string }) {
  const [state, setState] = useState<"idle" | "busy" | "done" | "error">("idle");
  async function copy() {
    setState("busy");
    try {
      let value = text ?? "";
      if (url) {
        const res = await fetch(url, { cache: "no-store" });
        if (!res.ok) throw new Error(String(res.status));
        value = await res.text();
      }
      await navigator.clipboard.writeText(value);
      setState("done");
      setTimeout(() => setState("idle"), 2500);
    } catch {
      setState("error");
    }
  }
  return (
    <button type="button" onClick={copy} disabled={state === "busy"} className={className}>
      {state === "done" ? "הועתק" : state === "error" ? "ההעתקה נכשלה, נסה שוב" : state === "busy" ? "מעתיק..." : label}
    </button>
  );
}
