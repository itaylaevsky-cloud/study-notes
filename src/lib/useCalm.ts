"use client";

// Calm learning mode (student app setting), read live from the display settings on this device.
import { useSyncExternalStore } from "react";
import { readPrefs, subscribePrefs } from "./prefs";

export function useCalm(): boolean {
  return useSyncExternalStore(subscribePrefs, () => readPrefs().calm === "on", () => false);
}
