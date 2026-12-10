"use client";

// Turns the evening review reminder on or off on this phone (Web Push).
import { useEffect, useState } from "react";
import { btn } from "./ui";

function urlB64ToUint8Array(b64: string): Uint8Array<ArrayBuffer> {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

type State = "loading" | "unsupported" | "off" | "on" | "blocked" | "busy";

export function ReminderToggle() {
  const [state, setState] = useState<State>("loading");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return setState("unsupported");
      if (Notification.permission === "denied") return setState("blocked");
      const reg = await navigator.serviceWorker.getRegistration();
      const sub = await reg?.pushManager.getSubscription();
      setState(sub ? "on" : "off");
    })().catch(() => setState("off"));
  }, []);

  async function turnOn() {
    setState("busy");
    setError(null);
    try {
      const perm = await Notification.requestPermission();
      if (perm !== "granted") return setState(perm === "denied" ? "blocked" : "off");
      const reg = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
      const { publicKey } = await (await fetch("/api/push")).json();
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlB64ToUint8Array(publicKey) });
      const res = await fetch("/api/push?test=1", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(sub) });
      if (!res.ok) throw new Error();
      setState("on");
    } catch {
      setError("ההפעלה נכשלה. נסה שוב, או התקן קודם את האפליקציה למסך הבית.");
      setState("off");
    }
  }

  async function turnOff() {
    setState("busy");
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        await fetch("/api/push", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ endpoint: sub.endpoint }) });
        await sub.unsubscribe();
      }
    } finally {
      setState("off");
    }
  }

  if (state === "loading") return null;
  if (state === "unsupported") return <p className="text-[14px] text-muted">הדפדפן הזה לא תומך בתזכורות. פתח את האפליקציה מ-Chrome.</p>;
  if (state === "blocked")
    return <p className="text-[14px] text-muted">התראות חסומות לאתר הזה. בהגדרות של Chrome: הגדרות אתר, התראות, ולאפשר את האתר.</p>;
  return (
    <>
      {state === "on" ? (
        <button type="button" className={`${btn.ghost} w-full`} onClick={turnOff}>
          כבה תזכורת
        </button>
      ) : (
        <button type="button" className={`${btn.primary} w-full`} onClick={turnOn} disabled={state === "busy"}>
          {state === "busy" ? "מפעיל..." : "הפעל תזכורת ערב"}
        </button>
      )}
      {error && <p className="mt-2 text-[14px]" style={{ color: "var(--c-important)" }}>{error}</p>}
    </>
  );
}
