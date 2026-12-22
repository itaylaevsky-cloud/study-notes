// Student app: the tabs of the bottom bar, in order. StudentShell draws the bar and the guide explains it,
// both from this list, so a new tab shows up in both.
export type Tab = { key: "map" | "sheet" | "shop" | "leagues" | "settings"; label: string; icon: string; href: string };

export function tabsFor(slug: string, shop: boolean): Tab[] {
  return [
    { key: "map", label: "מפה", icon: "🗺️", href: `/c/${slug}` },
    { key: "sheet", label: "סיכום", icon: "📖", href: `/c/${slug}/sheet` },
    ...(shop ? [{ key: "shop" as const, label: "חנות", icon: "🛒", href: `/c/${slug}/shop` }] : []),
    { key: "leagues", label: "ליגות", icon: "🏆", href: "/leagues" },
    { key: "settings", label: "הגדרות", icon: "⚙️", href: "/settings" },
  ];
}
