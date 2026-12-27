"use client";

// The app password field. After login, back to the page that asked for it.
import { useState } from "react";
import { btn, field } from "@/components/ui";

export function PasswordForm({ autoFocus = true, placeholder = "סיסמה" }: { autoFocus?: boolean; placeholder?: string }) {
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const a = await res.json();
      if (!res.ok) throw new Error(a.error ?? "הכניסה נכשלה");
      const next = new URLSearchParams(window.location.search).get("next");
      window.location.replace(next && next.startsWith("/") && !next.startsWith("//") ? next : "/");
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
      <form onSubmit={submit} className="space-y-3">
        <input
          className={field}
          type="password"
          autoComplete="current-password"
          placeholder={placeholder}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoFocus={autoFocus}
        />
        {error && (
          <p className="text-[15px]" style={{ color: "var(--c-important)" }}>
            {error}
          </p>
        )}
        <button type="submit" className={`${btn.primary} w-full`} disabled={busy || !password}>
          {busy ? "בודק..." : "כניסה"}
        </button>
      </form>
  );
}
