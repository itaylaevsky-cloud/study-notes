// Display preferences, kept per device in localStorage and mirrored on <html> as data attributes
// (data-theme, data-motion) so CSS can follow them. PREFS_SCRIPT runs before the first paint.

export type Theme = "system" | "light" | "dark";
export type Motion = "on" | "off";
export type PdfColor = "color" | "bw";
/** calm: calm learning mode in the student app (no streak, alarm or reminder; out of the competition). */
export type Prefs = { theme: Theme; motion: Motion; pdf: PdfColor; sound: "on" | "off"; calm: "on" | "off" };

export const DEFAULT_PREFS: Prefs = { theme: "system", motion: "on", pdf: "color", sound: "on", calm: "off" };
const KEY = "sn-prefs";

export function readPrefs(): Prefs {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    return {
      theme: ["system", "light", "dark"].includes(raw.theme) ? raw.theme : DEFAULT_PREFS.theme,
      motion: raw.motion === "off" ? "off" : "on",
      pdf: raw.pdf === "bw" ? "bw" : "color",
      sound: raw.sound === "off" ? "off" : "on",
      calm: raw.calm === "on" ? "on" : "off",
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function applyPrefs(p: Prefs) {
  const el = document.documentElement;
  if (p.theme === "system") delete el.dataset.theme;
  else el.dataset.theme = p.theme;
  el.dataset.motion = p.motion;
}

export function savePrefs(p: Prefs) {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {}
  applyPrefs(p);
  window.dispatchEvent(new Event("sn-prefs"));
}

/** Which colour scheme is on screen right now (resolves "system"). */
export function effectiveTheme(): "light" | "dark" {
  const t = document.documentElement.dataset.theme;
  if (t === "light" || t === "dark") return t;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export const PREFS_SCRIPT = `(function(){try{var p=JSON.parse(localStorage.getItem("${KEY}")||"{}");var e=document.documentElement;if(p.theme==="light"||p.theme==="dark")e.dataset.theme=p.theme;e.dataset.motion=p.motion==="off"?"off":"on";}catch(_){}})();`;

/** For useSyncExternalStore: re-render when the display settings or the phone's scheme change. */
export function subscribePrefs(cb: () => void): () => void {
  const mq = window.matchMedia("(prefers-color-scheme: dark)");
  window.addEventListener("sn-prefs", cb);
  window.addEventListener("storage", cb);
  mq.addEventListener("change", cb);
  return () => {
    window.removeEventListener("sn-prefs", cb);
    window.removeEventListener("storage", cb);
    mq.removeEventListener("change", cb);
  };
}
