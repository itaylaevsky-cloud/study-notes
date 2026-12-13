"use client";

// The only open page: one password field. After login, back to the page that asked for it.
import { useState } from "react";
import { btn, field } from "@/components/ui";
import { appName } from "@/lib/mode";

export default function LoginPage() {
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
    <main className="flex min-h-[80vh] flex-col justify-center">
      <div className="text-center text-3xl font-bold text-accent">{appName()}</div>
      <p className="mt-2 text-center text-muted">כניסה עם הסיסמה של האפליקציה</p>
      <form onSubmit={submit} className="mt-8 space-y-3">
        <input
          className={field}
          type="password"
          autoComplete="current-password"
          placeholder="סיסמה"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoFocus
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
    </main>
  );
}
