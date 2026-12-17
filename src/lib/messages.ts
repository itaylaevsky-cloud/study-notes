// Staff messages in the student app, the pure parts: where a message can lead, and checking what
// staff typed. (Server: src/lib/server/messages.ts.)

export const MESSAGE_LINKS = [
  { key: "map", label: "המפה" },
  { key: "sheet", label: "דף הסיכום" },
  { key: "leagues", label: "הליגות" },
  { key: "guide", label: "המדריך" },
  { key: "settings", label: "ההגדרות" },
  { key: "none", label: "בלי קישור" },
] as const;
export type MessageLink = (typeof MESSAGE_LINKS)[number]["key"];

export function linkUrl(key: string, slug: string): string {
  switch (key) {
    case "map":
      return `/c/${slug}`;
    case "sheet":
      return `/c/${slug}/sheet`;
    case "leagues":
      return "/leagues";
    case "guide":
      return "/guide";
    case "settings":
      return "/settings";
    default:
      return "";
  }
}

export const STAFF_ALL = "staff:all";

export type NewMessage = { to: string | null; title: string; body: string; link: MessageLink; push: boolean };

/** Checks a message from the staff screen; returns it cleaned, or an error in Hebrew. */
export function cleanMessage(v: unknown): NewMessage | { error: string } {
  if (!v || typeof v !== "object") return { error: "בקשה לא תקינה" };
  const r = v as Record<string, unknown>;
  const title = typeof r.title === "string" ? r.title.replace(/\s+/g, " ").trim() : "";
  const body = typeof r.body === "string" ? r.body.trim() : "";
  if (!title) return { error: "צריך כותרת" };
  if (title.length > 60) return { error: "הכותרת ארוכה מדי (עד 60 תווים)" };
  if (body.length > 300) return { error: "ההודעה ארוכה מדי (עד 300 תווים)" };
  // An email, "staff:all" (every staff member but the sender), or null for every student.
  const to = r.to === STAFF_ALL ? STAFF_ALL : typeof r.to === "string" && r.to.includes("@") ? r.to.trim().toLowerCase() : null;
  const link = MESSAGE_LINKS.some((l) => l.key === r.link) ? (r.link as MessageLink) : "none";
  return { to, title, body, link, push: r.push === true };
}
