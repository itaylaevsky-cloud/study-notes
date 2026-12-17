"use client";

// Student app: a text box that sends feedback straight to the staff (read only on the staff screen).
import { useState } from "react";
import { btn, field } from "./ui";

export function FeedbackForm() {
  const [body, setBody] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setState("busy");
    setError(null);
    try {
      const res = await fetch("/api/feedback", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ body }) });
      const a = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(a.error ?? "השליחה נכשלה");
      setBody("");
      setState("sent");
    } catch (e) {
      setError((e as Error).message);
      setState("idle");
    }
  }

  return (
    <div className="space-y-2">
      <textarea
        className={`${field} min-h-28 text-[15px]`}
        dir="auto"
        maxLength={2000}
        value={body}
        onChange={(e) => {
          setBody(e.target.value);
          if (state === "sent") setState("idle");
        }}
        placeholder="כתבו כאן..."
      />
      {error && <p className="text-[14px]" style={{ color: "var(--c-important)" }}>{error}</p>}
      {state === "sent" && <p className="text-[14px] font-semibold" style={{ color: "var(--good, #2e7d32)" }}>✓ נשלח. תודה!</p>}
      <div className="flex items-center gap-2">
        <button type="button" className={`${btn.primary} flex-1 !py-2.5`} disabled={state === "busy" || !body.trim()} onClick={submit}>
          {state === "busy" ? "שולח..." : "שליחה למתרגל"}
        </button>
        <span className="text-[12px] text-muted tabular-nums">{body.length}/2000</span>
      </div>
    </div>
  );
}
