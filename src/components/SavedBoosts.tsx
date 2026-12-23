"use client";

// Boosts the student has now (chest.ts): the one running, the ones next in line and the saved ones, which
// can be started for 24 hours. SavedBoostsButton is the small button on the map, with a sheet that opens
// from it; MyThings is the "what you have now" part of the shop.
import Link from "next/link";
import { useState } from "react";
import { boosts, clock, SAVE_HOURS, savedBoosts, timeLeft, waitingChest } from "@/lib/chest";
import { startSavedBoost } from "@/lib/localProgress";
import { syncCloud } from "@/lib/cloudSync";
import { useNow } from "./PrizeChest";
import { useProgress } from "./StudentProgress";
import { btn, card } from "./ui";

/** Less than this left to start a saved boost: the time is shown in the warning colour. */
const SOON = 2 * 3_600_000;

function Row({ x, min, children, action }: { x: number; min: number; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <li className="flex items-center gap-3 rounded-2xl bg-accent-soft px-3 py-2.5 text-start">
      <span className="text-2xl" aria-hidden>
        ⚡
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[16px] font-bold">
          פי {x} ל-{min} דקות
        </span>
        <span className="block text-[13.5px] tabular-nums">{children}</span>
      </span>
      {action}
    </li>
  );
}

function BoostList({ slug, now }: { slug: string; now: number }) {
  const p = useProgress(slug);
  // Started and not over yet: the first one runs, the rest are next in line.
  const live = boosts(p).filter((b) => b.until > now);
  const saved = savedBoosts(p, now);
  return (
    <ul className="space-y-2">
      {live.map((b) => (
        <Row key={b.key} x={b.x} min={Math.round((b.until - b.from) / 60_000)}>
          {b.from <= now ? <b>רץ עכשיו, נשארו {clock(b.until - now)}</b> : <>הבא בתור, יתחיל בעוד {clock(b.from - now)}</>}
        </Row>
      ))}
      {saved.map((b) => (
        <Row
          key={b.key}
          x={b.x}
          min={b.min}
          action={
            <button
              type="button"
              className="shop-price shrink-0 rounded-xl px-3 py-2 text-[14.5px] font-bold active:translate-y-[2px]"
              onClick={() => {
                startSavedBoost(slug, b.key);
                void syncCloud(slug);
              }}
            >
              {live.length ? "להוסיף לתור" : "להפעיל"}
            </button>
          }
        >
          <span style={b.expires - now < SOON ? { color: "var(--c-important)", fontWeight: 600 } : undefined}>פג בעוד {timeLeft(b.expires - now)}</span>
        </Row>
      ))}
    </ul>
  );
}

const RULE = "רק בוסט אחד רץ בכל רגע. מה שמפעילים בזמן שבוסט אחר רץ מתחיל מיד אחריו.";

/** The map's small button for saved boosts; nothing when there are none. */
export function SavedBoostsButton({ slug }: { slug: string }) {
  const p = useProgress(slug);
  const [open, setOpen] = useState(false);
  const now = useNow(Object.values(p.chests ?? {}).some((c) => c.saved && !c.opened) || open);
  if (now === null) return null;
  const saved = savedBoosts(p, now);
  if (!saved.length && !open) return null;
  return (
    <>
      {saved.length > 0 && (
        <button type="button" onClick={() => setOpen(true)} className={`${card} mx-auto my-2 flex w-fit items-center gap-2 rounded-full px-4 py-1.5 text-[14px] font-semibold active:bg-accent-soft`}>
          <span aria-hidden>⚡</span>
          <span>{saved.length === 1 ? `בוסט שמור פי ${saved[0].x}` : `${saved.length} בוסטים שמורים`}</span>
          <span className="font-normal text-muted">פג בעוד {timeLeft(saved[0].expires - now)}</span>
          <span className="text-muted" aria-hidden>
            ‹
          </span>
        </button>
      )}
      {open && (
        <div className="shop-notice fixed inset-0 !m-0 z-50 flex items-end justify-center p-4" role="dialog" aria-modal="true" aria-label="הבוסטים שלכם" onClick={() => setOpen(false)}>
          <div className={`${card} shop-notice-card flex max-h-[75vh] w-full max-w-md flex-col p-5 shadow-xl`} onClick={(e) => e.stopPropagation()}>
            <div className="text-center text-[18px] font-bold text-accent">הבוסטים שלכם</div>
            <div className="mt-3 min-h-0 overflow-y-auto">
              <BoostList slug={slug} now={now} />
            </div>
            <p className="mt-3 text-center text-[13.5px] text-muted">{RULE}</p>
            <button type="button" autoFocus className={`${btn.ghost} mt-3 w-full`} onClick={() => setOpen(false)}>
              סגירה
            </button>
          </div>
        </div>
      )}
    </>
  );
}

/** The shop's "what you have now": boosts, a chest that was not opened, and the open map. */
export function MyThings({ slug, unlockedAll }: { slug: string; unlockedAll: boolean }) {
  const p = useProgress(slug);
  const now = useNow();
  if (now === null) return null;
  const any = boosts(p).some((b) => b.until > now) || savedBoosts(p, now).length > 0;
  const chest = !!waitingChest(p);
  return (
    <section className={`${card} rise p-4`}>
      <h2 className="text-[17px] font-bold text-accent">🎒 מה יש לכם עכשיו</h2>
      <div className="mt-2 space-y-2 text-[14px]">
        {any && (
          <>
            <BoostList slug={slug} now={now} />
            <p className="text-[13px] text-muted">{RULE}</p>
          </>
        )}
        {chest && (
          <p>
            🎁 תיבת פרס שעוד לא נפתחה{" "}
            <Link href={`/c/${slug}`} className="text-accent underline">
              מחכה במפה
            </Link>
          </p>
        )}
        {unlockedAll && <p>🔓 כל השלבים במפה פתוחים</p>}
        {!any && !chest && <p className="text-muted">אין לכם כרגע בוסטים. בסוף כל שלב חדש מחכה תיבת פרס עם בוסט XP, ואפשר לשמור אותו עד {SAVE_HOURS} שעות.</p>}
      </div>
    </section>
  );
}
