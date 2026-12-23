"use client";

// Student mode home: streak, XP and the week, the daily practice, and the learning path:
// units as banners, stages as round nodes on a winding path (passed, current, locked).
import Link from "next/link";
import { useRef, useSyncExternalStore } from "react";
import { MdInline } from "./Md";
import { useProgress } from "./StudentProgress";
import { card } from "./ui";
import { useEffect } from "react";
import { allStages, currentStage, dayOf, jumpTarget, mascotState, streak, unitColor, unlocked, week, type MascotState, type Roadmap } from "@/lib/roadmap";
import { syncStreak } from "@/lib/streakPush";
import { reportProgress } from "@/lib/progressReport";
import { syncCloud } from "@/lib/cloudSync";
import { useState } from "react";
import { useCalm } from "@/lib/useCalm";
import { MessagesBanner } from "./MessagesBanner";
import { ReminderOffer, StreakAlarm } from "./StreakAlarm";
import { Fourier } from "./Fourier";
import { balance, hasUnlockAll, reviveOffer, streakDays } from "@/lib/shop";
import { BoostPill, ChestCard, ChestScreen } from "./PrizeChest";
import { SavedBoostsButton } from "./SavedBoosts";
import { waitingChest, type Chest } from "@/lib/chest";
import { FlameSvg } from "./StreakFlame";

// Sideways offset of the nodes along the path (a gentle S curve).
const SWAY = [0, 52, 72, 40, -10, -55, -70, -38];
const WEEKDAY = ["א", "ב", "ג", "ד", "ה", "ו", "ש"];

// Today's date only exists on the phone; the server renders a neutral placeholder.
function useToday(): string | null {
  return useSyncExternalStore(
    () => () => {},
    () => dayOf(new Date()),
    () => null,
  );
}

/**
 * The backdrop takes the colour of the unit on screen: the last unit whose banner has passed 60% of
 * the screen height (sets --unit-tint and data-unit-tint on <html>; the fade is in CSS).
 */
function useUnitTint() {
  useEffect(() => {
    const root = document.documentElement;
    let frame = 0;
    let shown = "";
    const update = () => {
      frame = 0;
      let color = "";
      for (const el of document.querySelectorAll<HTMLElement>("[data-unit-color]")) {
        if (el.getBoundingClientRect().top < window.innerHeight * 0.6) color = el.dataset.unitColor ?? "";
        else break;
      }
      if (color === shown) return;
      shown = color;
      if (color) {
        root.style.setProperty("--unit-tint", color);
        root.dataset.unitTint = "";
      } else delete root.dataset.unitTint;
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frame) cancelAnimationFrame(frame);
      delete root.dataset.unitTint;
    };
  }, []);
}

/** The day this phone first opened the map (saved once), for Fourier before the first practice. */
function useFirstSeen(slug: string, today: string | null): string | null {
  const key = `sn-first-seen:${slug}`;
  const seen = useSyncExternalStore(
    () => () => {},
    () => {
      try {
        return localStorage.getItem(key);
      } catch {
        return null;
      }
    },
    () => null,
  );
  useEffect(() => {
    if (!today || seen) return;
    try {
      localStorage.setItem(key, today);
    } catch {}
  }, [key, today, seen]);
  return seen ?? today;
}

export function RoadmapView({
  slug,
  title,
  subtitle,
  roadmap,
  preview = false,
  shop = null,
}: {
  slug: string;
  title: string;
  subtitle?: string;
  roadmap: Roadmap;
  /** The staff preview of the staging course: no reports to the staff screen, leagues or reminders. */
  preview?: boolean;
  /** The shop is on for this course: a card on the map (and the title of this week's open question, if any). */
  shop?: { openQuestion: string | null } | null;
}) {
  const p = useProgress(slug);
  const today = useToday();
  const results = p.stages ?? {};
  const passed = new Set(Object.keys(results));
  // In the staff preview every stage is open, so the whole new course can be checked in any order.
  const open = preview || hasUnlockAll(p) ? new Set(allStages(roadmap).map((s) => s.key)) : unlocked(roadmap, passed);
  const stages = allStages(roadmap);
  const current = currentStage(roadmap, passed);
  // Revived days (shop) count for the streak like practice days.
  const days = streakDays(p);
  const run = today ? streak(days, today) : 0;
  const doneToday = !!today && days.includes(today);
  const calm = useCalm();
  const firstSeen = useFirstSeen(slug, today);
  const face: MascotState | null = !today
    ? null
    : calm
      ? { mood: "happy", gold: false, line: "למידה רגועה: מתקדמים בקצב שלכם 🌿" }
      : mascotState(days, today, firstSeen);
  // Bring this phone's progress and the copy in the account together (cloud progress).
  const [synced, setSynced] = useState(false);
  useEffect(() => {
    void syncCloud(slug).then((ok) => ok && setSynced(true));
  }, [slug]);
  // Keep the server's copy of this phone's streak fresh (only if the reminder is on).
  useEffect(() => {
    if (!preview) void syncStreak(slug);
  }, [slug, preview]);
  // Keep the staff screen's summary of this phone fresh (stars, XP, streak; never answers).
  useEffect(() => {
    if (today && !preview) void reportProgress(slug, p, today);
  }, [slug, p, today, calm, preview, synced]);
  useUnitTint();
  // A chest won and not opened yet (the app was closed at the end of the stage).
  const waiting = shop ? waitingChest(p) : null;
  const [chest, setChest] = useState<{ key: string; chest: Chest } | null>(null);
  const starts = roadmap.units.map((_, ui) => roadmap.units.slice(0, ui).reduce((a, u) => a + u.stages.length, 0));

  return (
    <>
      <MessagesBanner />
      <MapHero igniteKey={slug} title={title} subtitle={subtitle} run={run} xp={p.xp ?? 0} doneToday={doneToday} face={face} weekDays={today ? week(days, today) : null} today={today} calm={calm} />
      <BoostPill slug={slug} />
      {shop && <SavedBoostsButton slug={slug} />}
      {waiting && <ChestCard onOpen={() => setChest(waiting)} />}
      {chest && <ChestScreen slug={slug} stage={chest.key} chest={chest.chest} onDone={() => setChest(null)} />}

      {!calm && today && !doneToday && run > 0 && <StreakAlarm streak={run} href={passed.size ? `/c/${slug}/learn/daily` : `/c/${slug}/learn/${current ?? stages[0]?.key}`} />}
      {!calm && today && days.length > 0 && <ReminderOffer slug={slug} />}
      {calm && (
        <Link href={`/c/${slug}/sheet`} className={`${card} lift rise mt-3 flex items-center gap-3 p-4 active:bg-accent-soft`}>
          <span className="text-2xl" aria-hidden>📖</span>
          <span className="min-w-0 flex-1">
            <span className="block text-[17px] font-bold text-accent">דף הסיכום</span>
            <span className="block text-[13.5px] text-muted">כל החומר במקום אחד, עם ההערות שלכם</span>
          </span>
          <span className="text-muted">‹</span>
        </Link>
      )}

      <Link href={`/c/${slug}/learn/daily`} className={`${card} lift rise mt-3 flex items-center gap-3 p-4 active:bg-accent-soft`}>
        <span className="daily-icon flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-2xl">{doneToday ? "✓" : "🎯"}</span>
        <span className="min-w-0 flex-1">
          <span className="block text-[17px] font-bold text-accent">תרגול יומי</span>
          <span className="block text-[13.5px] text-muted">
            {calm
              ? doneToday
                ? "תרגלתם היום, כל הכבוד 🌿 אפשר עוד סבב."
                : "5 שאלות קצרות מהחומר שעברתם, מתי שבא לכם"
              : doneToday
                ? "היום כבר תרגלתם, הרצף שמור. אפשר עוד סבב."
                : run > 0
                  ? `5 שאלות קצרות כדי לשמור על רצף של ${run} ימים`
                  : "5 שאלות קצרות ביום, ומתחילים רצף"}
          </span>
        </span>
        <span className="text-muted">‹</span>
      </Link>

      {shop && <ShopCard slug={slug} xp={balance(p)} revive={!calm && !!today && !!reviveOffer(p, today)} openQuestion={shop.openQuestion} />}

      <Link href="/guide" className="mt-2 flex items-center justify-center gap-1.5 text-[14px] font-medium text-accent">
        <span aria-hidden>📖</span> איך זה עובד? מדריך קצר
      </Link>

      <div className="mt-4 space-y-6 pb-2">
        {roadmap.units.map((u, ui) => {
          const color = unitColor(roadmap, ui);
          const unitDone = u.stages.every((s) => passed.has(s.key));
          return (
            <section key={ui} data-unit-color={color}>
              <div className="unit-banner rise flex items-center gap-3 rounded-2xl px-4 py-3 text-white" style={{ ["--unit" as string]: color }}>
                <span className="min-w-0 flex-1">
                  <span className="block text-[12.5px] opacity-85">
                    יחידה {ui + 1}
                    {u.subtitle ? ` · ${u.subtitle}` : ""}
                  </span>
                  <span className="block text-lg font-bold">
                    <MdInline>{u.title}</MdInline>
                  </span>
                </span>
                <span className="rounded-full bg-white/20 px-2.5 py-1 text-[13px] font-semibold">
                  {unitDone ? "🏆 הושלמה" : `${u.stages.filter((s) => passed.has(s.key)).length}/${u.stages.length}`}
                </span>
              </div>
              {(() => {
                const j = ui > 0 && !open.has(u.stages[0].key) ? jumpTarget(roadmap, ui, passed) : null;
                return j ? (
                  <Link href={`/c/${slug}/learn/jump-${ui}`} className="jump-link mx-auto mt-3 flex w-fit items-center gap-2 rounded-full px-4 py-2 text-[14px] font-semibold" style={{ ["--unit" as string]: color }}>
                    🔑 כבר יודעים? קפיצה ליחידה {ui + 1}
                  </Link>
                ) : null;
              })()}
              <ol className="mt-5 flex flex-col items-center gap-9">
                {u.stages.map((s, si) => {
                  const sway = SWAY[(starts[ui] + si) % SWAY.length];
                  const r = results[s.key];
                  const isOpen = open.has(s.key);
                  const isCurrent = s.key === current;
                  const state = r ? "done" : isCurrent ? "current" : isOpen ? "open" : "locked";
                  const node = (
                    <>
                      {isCurrent && <span className="node-bubble">{passed.size ? "המשיכו!" : "מתחילים כאן"}</span>}
                      <span className={`path-node ${state}`} style={{ ["--unit" as string]: color }}>
                        <span className="path-node-face">{state === "locked" ? "🔒" : r ? "✓" : (s.icon ?? "★")}</span>
                      </span>
                      <span className="mt-1.5 block max-w-[10rem] text-center text-[13.5px] font-medium leading-tight">
                        <MdInline>{s.title}</MdInline>
                      </span>
                      {r && (
                        <span className="node-stars" aria-label={`${r.stars} כוכבים`}>
                          {[0, 1, 2].map((k) => (
                            <span key={k} className={k < r.stars ? "on" : ""}>
                              ★
                            </span>
                          ))}
                        </span>
                      )}
                    </>
                  );
                  return (
                    <li key={s.key} className="relative flex flex-col items-center" style={{ transform: `translateX(${sway}px)` }}>
                      {state === "locked" ? (
                        <span className="flex flex-col items-center opacity-70" aria-disabled>
                          {node}
                        </span>
                      ) : (
                        <Link href={`/c/${slug}/learn/${s.key}`} className="flex flex-col items-center">
                          {node}
                        </Link>
                      )}
                    </li>
                  );
                })}
              </ol>
            </section>
          );
        })}
        {stages.length > 0 && passed.size === stages.length && (
          <div className={`${card} pop p-4 text-center`}>
            <div className="text-3xl">🏆</div>
            <div className="mt-1 font-bold text-accent">סיימתם את כל המפה!</div>
            <p className="text-[14px] text-muted">התרגול היומי ממשיך לשאול על הכל, כדי שהחומר יישאר טרי.</p>
          </div>
        )}
      </div>
    </>
  );
}

/** The top of the map: streak, XP, Fourier and the week. Also drawn with made-up numbers on the guide screen. */
export function MapHero({
  title,
  subtitle = "מפת הלמידה",
  run,
  xp,
  doneToday,
  face,
  weekDays,
  today,
  calm = false,
  igniteKey,
}: {
  title: string;
  /** The small line above the title (the student app shows the course name there). */
  subtitle?: string;
  run: number;
  xp: number;
  doneToday: boolean;
  face: MascotState | null;
  weekDays: { day: string; done: boolean }[] | null;
  today: string | null;
  /** Calm learning mode: no streak count and no week row. */
  calm?: boolean;
  /** The course slug: the first time the map shows today's lit flame, it bursts once (remembered per day). */
  igniteKey?: string;
}) {
  const flame = useRef<HTMLDivElement>(null);
  const lit = run > 0 && doneToday;
  useEffect(() => {
    if (!igniteKey || !lit || !today || !flame.current) return;
    const key = `sn-flame-seen:${igniteKey}`;
    try {
      if (localStorage.getItem(key) === today) return;
      localStorage.setItem(key, today);
    } catch {
      return;
    }
    flame.current.classList.add("ignite");
  }, [igniteKey, lit, today]);
  return (
      <div className="student-hero rise mt-1 rounded-2xl px-5 pt-4 pb-4">
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <div className="text-[13px] opacity-85">{subtitle}</div>
            <div className="mt-0.5 text-2xl font-bold">{title}</div>
            <div className="mt-2 flex gap-2">
            {!calm && (
              <div ref={flame} className={`hero-stat ${lit ? "lit" : ""}`} aria-label={`רצף של ${run} ימים`}>
                <span className="flame">
                  <FlameSvg size={21} />
                </span>
                <b>{run}</b>
              </div>
            )}
            <div className="hero-stat" aria-label={`${xp} נקודות ניסיון`}>
              <span>⚡</span>
              <b>{xp}</b>
            </div>
            </div>
            <div className="mt-2 text-[13px] opacity-90">{face?.line ?? ""}</div>
          </div>
          <Fourier mood={face?.mood ?? "happy"} gold={face?.gold ?? false} size={92} className="hero-fourier shrink-0" />
        </div>
        {!calm && (
        <>
        <div className="mt-2 text-[13px] font-semibold opacity-90">סטריק שבועי</div>
        <div className="mt-1.5 flex justify-between gap-1" aria-label="סטריק שבועי">
          {(weekDays ?? Array.from({ length: 7 }, () => ({ day: "", done: false }))).map((d, k) => (
            <span key={k} className="flex flex-1 flex-col items-center gap-1">
              <span className={`week-dot ${d.done ? "on" : ""} ${d.day === today ? "today" : ""}`}>{d.done ? "✓" : ""}</span>
              <span className="text-[11px] opacity-80">{d.day ? WEEKDAY[new Date(d.day + "T12:00").getDay()] : ""}</span>
            </span>
          ))}
        </div>
        </>
        )}
      </div>

  );
}

/** The shop's card on the map: the XP balance, and a nudge when a streak can be revived or an open question is waiting. */
function ShopCard({ slug, xp, revive, openQuestion }: { slug: string; xp: number; revive: boolean; openQuestion: string | null }) {
  const line = revive ? "הסטריק נשבר? אפשר להחיות אותו בחנות" : openQuestion ? `שאלה פתוחה של השבוע: ${openQuestion}` : "החייאת סטריק, פתיחת כל השלבים ושאלה פתוחה";
  return (
    <Link href={`/c/${slug}/shop`} className={`${card} lift rise mt-3 flex items-center gap-3 p-4 active:bg-accent-soft`}>
      <span className={`shop-icon flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-2xl ${revive || openQuestion ? "shop-icon-alert" : ""}`}>🛒</span>
      <span className="min-w-0 flex-1">
        <span className="block text-[17px] font-bold text-accent">
          החנות <span className="ms-1 text-[13.5px] font-semibold text-muted tabular-nums">יתרה: ⚡ {xp}</span>
        </span>
        <span className="block truncate text-[13.5px] text-muted"><MdInline>{line}</MdInline></span>
      </span>
      <span className="text-muted">‹</span>
    </Link>
  );
}
