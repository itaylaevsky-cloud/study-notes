"use client";

// Student app: the evening streak reminder on this phone (Web Push). The phone tells the server only its
// last practice day and streak, so the server knows whom to remind; answers and scores stay on the phone.
import { readProgress } from "./localProgress";
import { dayOf, streak } from "./roadmap";
import type { StreakReport } from "./streakReminder";
import { streakDays } from "./shop";

const API = "/api/streak-push";

export function pushSupported(): boolean {
  return typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
}

function urlB64ToUint8Array(b64: string): Uint8Array<ArrayBuffer> {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

export function currentReport(slug: string): StreakReport {
  const days = streakDays(readProgress(slug));
  const last = [...days].sort().pop() ?? null;
  return { last_day: last, streak: streak(days, dayOf(new Date())) };
}

export async function currentSubscription(): Promise<PushSubscription | null> {
  if (!pushSupported()) return null;
  const reg = await navigator.serviceWorker.getRegistration();
  return (await reg?.pushManager.getSubscription()) ?? null;
}

/** Asks for permission and subscribes. Returns "on", "blocked" or "off". */
export async function turnOnReminder(slug: string): Promise<"on" | "blocked" | "off"> {
  const perm = await Notification.requestPermission();
  if (perm !== "granted") return perm === "denied" ? "blocked" : "off";
  const reg = await navigator.serviceWorker.register("/sw.js");
  await navigator.serviceWorker.ready;
  const { publicKey } = await (await fetch(API)).json();
  const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlB64ToUint8Array(publicKey) });
  const res = await fetch(API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ subscription: sub, report: currentReport(slug), test: true }) });
  if (!res.ok) throw new Error("subscribe failed");
  return "on";
}

export async function turnOffReminder(): Promise<void> {
  const sub = await currentSubscription();
  if (!sub) return;
  await fetch(API, { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ endpoint: sub.endpoint }) });
  await sub.unsubscribe();
}

/** After a lesson (and when the map opens): tell the server this phone's day and streak. Never throws. */
export async function syncStreak(slug: string): Promise<void> {
  try {
    const sub = await currentSubscription();
    if (!sub) return;
    await fetch(API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ endpoint: sub.endpoint, report: currentReport(slug) }), keepalive: true });
  } catch {}
}
