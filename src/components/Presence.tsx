"use client";

// Student app: tells the server the app is open, now and every 2 minutes while the screen shows it.
import { useEffect } from "react";
import { usePathname } from "next/navigation";

const OPEN = ["/login", "/privacy"];

export function Presence() {
  const path = usePathname();
  const skip = OPEN.includes(path);
  useEffect(() => {
    if (skip) return;
    let last = 0;
    const ping = () => {
      if (document.visibilityState !== "visible" || Date.now() - last < 60_000) return;
      last = Date.now();
      void fetch("/api/presence", { method: "POST" }).catch(() => {});
    };
    ping();
    const t = setInterval(ping, 2 * 60 * 1000);
    const onShow = () => document.visibilityState === "visible" && ping();
    document.addEventListener("visibilitychange", onShow);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", onShow);
    };
  }, [skip]);
  return null;
}
