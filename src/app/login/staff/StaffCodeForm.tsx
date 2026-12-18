"use client";
// Staff sign-in with a code sent by email: type the address, then the 6-digit code from the mail.
import { useEffect, useRef, useState } from "react";
import { btn, field } from "@/components/ui";

export function StaffCodeForm({ next }: { next: string }) {
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"email" | "code">("email");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; bad?: boolean } | null>(null);
  const [wait, setWait] = useState(0);
  const codeRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  async function send(e?: React.FormEvent) {
    e?.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const r = await fetch("/api/auth/email/start", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email }) });
      const a = await r.json().catch(() => ({}));
      if (!r.ok) {
        if (a.wait) setWait(Math.min(a.wait, 3600));
        if (r.status !== 429 || step === "email") setMsg({ text: a.error ?? "משהו השתבש", bad: true });
        if (r.status === 429 && step === "email") setStep("code");
        return;
      }
      setStep("code");
      setCode("");
      setWait(60);
      setMsg({ text: "אם הכתובת רשומה כצוות בקורס, נשלח אליה עכשיו קוד בן 6 ספרות. כדאי לבדוק גם בספאם." });
      setTimeout(() => codeRef.current?.focus(), 50);
    } finally {
      setBusy(false);
    }
  }

  async function verify(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const r = await fetch("/api/auth/email/verify", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, code, next }) });
      const a = await r.json().catch(() => ({}));
      if (!r.ok) return setMsg({ text: a.error ?? "משהו השתבש", bad: true });
      window.location.assign(a.next || "/");
    } finally {
      setBusy(false);
    }
  }

  const note = msg && (
    <p className="mt-3 text-center text-[14.5px] leading-relaxed" style={msg.bad ? { color: "var(--c-important)" } : { color: "var(--muted)" }}>
      {msg.text}
    </p>
  );

  if (step === "email")
    return (
      <form onSubmit={send} className="mt-8 space-y-3">
        <input
          className={field}
          type="email"
          dir="ltr"
          inputMode="email"
          autoComplete="email"
          placeholder="name@tauex.tau.ac.il"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoFocus
          required
        />
        <button className={`${btn.primary} w-full`} disabled={busy || !email.includes("@")}>
          {busy ? "שולח..." : "שליחת קוד למייל"}
        </button>
        {note}
      </form>
    );

  return (
    <form onSubmit={verify} className="mt-8 space-y-3">
      <p className="text-center text-[15px]">
        הקוד נשלח אל <bdi dir="ltr" className="font-semibold">{email}</bdi>
      </p>
      <input
        ref={codeRef}
        className={`${field} text-center text-2xl tracking-[0.4em]`}
        dir="ltr"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={7}
        placeholder="000000"
        value={code}
        onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
      />
      <button className={`${btn.primary} w-full`} disabled={busy || code.length !== 6}>
        {busy ? "בודק..." : "כניסה"}
      </button>
      {note}
      <div className="flex justify-between pt-1 text-[14px]">
        <button type="button" className="text-muted underline" onClick={() => (setStep("email"), setMsg(null))}>
          כתובת אחרת
        </button>
        <button type="button" className="text-muted underline disabled:no-underline disabled:opacity-60" disabled={busy || wait > 0} onClick={() => send()}>
          {wait > 0 ? `קוד חדש בעוד ${wait > 90 ? `${Math.ceil(wait / 60)} דק'` : `${wait} שנ'`}` : "שליחת קוד חדש"}
        </button>
      </div>
    </form>
  );
}
