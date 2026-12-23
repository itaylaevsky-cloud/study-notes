"use client";

// The prize chest at the end of a stage (chest.ts): three taps open it. The first makes it jump, the
// second breaks the lock and lets the light out (its colour hints at the prize), the third throws the lid
// open and the prize rises. The boost is saved at the third tap (so closing the app loses nothing), and two
// buttons ask whether to start it now or keep it. Animations live in globals.css (.chest-*),
// driven by data-step; with animations off each step simply shows its final state.
// BoostPill: the running boost with its countdown, on the map and in lessons. Saved boosts: SavedBoosts.tsx.
import { useEffect, useRef, useState } from "react";
import { boostAt, boosts, CHEST_TAPS, clock, prizeTier, SAVE_HOURS, type Chest } from "@/lib/chest";
import { openStageChest, startSavedBoost } from "@/lib/localProgress";
import { syncCloud } from "@/lib/cloudSync";
import { playChestOpen, playChestTap } from "@/lib/sound";
import { useProgress } from "./StudentProgress";

/** The time now, once a second while `on`; null before the page is live. */
export function useNow(on = true): number | null {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    if (!on) return;
    const first = setTimeout(() => setNow(Date.now()), 0);
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      clearTimeout(first);
      clearInterval(t);
    };
  }, [on]);
  return now;
}

/** The chest drawing: the lid, the lock and the light are moved by CSS. */
function ChestSvg() {
  return (
    <svg className="chest-svg" viewBox="0 0 240 210" width={240} height={210} aria-hidden>
      <defs>
        <linearGradient id="ch-wood" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#b8692e" />
          <stop offset="1" stopColor="#7c3f17" />
        </linearGradient>
        <linearGradient id="ch-lid" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#d58642" />
          <stop offset="1" stopColor="#a2571f" />
        </linearGradient>
        <linearGradient id="ch-gold" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffe48a" />
          <stop offset="1" stopColor="#e29a12" />
        </linearGradient>
        <linearGradient id="ch-beam" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="var(--glow)" stopOpacity="0.95" />
          <stop offset="1" stopColor="var(--glow)" stopOpacity="0" />
        </linearGradient>
      </defs>
      <ellipse cx="120" cy="199" rx="96" ry="9" fill="#000" opacity="0.28" />
      {/* the inside, seen once the lid is up */}
      <path d="M30 104 L38 82 H202 L210 104 Z" fill="#3a1c08" />
      <path className="chest-inner" d="M36 104 L43 86 H197 L204 104 Z" fill="var(--glow)" />
      <path className="chest-beam" d="M42 102 L-10 -60 H250 L198 102 Z" fill="url(#ch-beam)" />
      <g className="chest-pile" fill="url(#ch-gold)" stroke="#b87708" strokeWidth="1.5">
        {[[62, 100], [84, 94], [106, 98], [128, 92], [150, 97], [172, 95], [186, 102], [95, 103], [140, 103]].map(([x, y]) => (
          <circle key={x} cx={x} cy={y} r="12" />
        ))}
      </g>
      {/* the body */}
      <rect x="24" y="102" width="192" height="92" rx="12" fill="url(#ch-wood)" />
      <path d="M24 132 H216 M24 163 H216" stroke="#5f2d0e" strokeWidth="2.5" opacity="0.55" />
      {/* a sine wave carved in the wood */}
      <path d="M66 148 C73 132, 81 132, 88 148 S103 164, 110 148 M130 148 C137 132, 145 132, 152 148 S167 164, 174 148" fill="none" stroke="#ffd98a" strokeWidth="3.5" strokeLinecap="round" opacity="0.6" />
      <g fill="url(#ch-gold)">
        <rect x="24" y="102" width="192" height="13" rx="5" />
        <rect x="38" y="102" width="18" height="92" rx="4" />
        <rect x="184" y="102" width="18" height="92" rx="4" />
      </g>
      <g fill="#9a6206">
        {[[47, 124], [47, 180], [193, 124], [193, 180]].map(([x, y]) => (
          <circle key={`${x}${y}`} cx={x} cy={y} r="3.4" />
        ))}
      </g>
      {/* the line of light under the lid */}
      <rect className="chest-crack" x="30" y="93" width="180" height="11" rx="5" fill="var(--glow)" />
      <g className="chest-lid">
        <path d="M22 102 V78 C22 44, 50 28, 84 28 H156 C190 28, 218 44, 218 78 V102 Z" fill="url(#ch-lid)" />
        <path d="M30 70 C36 48, 58 38, 86 38 H154 C176 38, 194 44, 204 58" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" opacity="0.25" />
        <g fill="url(#ch-gold)">
          <rect x="22" y="89" width="196" height="13" rx="5" />
          <path d="M38 96 V52 C42 45, 49 40, 56 36 V96 Z" />
          <path d="M202 96 V52 C198 45, 191 40, 184 36 V96 Z" />
        </g>
      </g>
      <g className="chest-lock">
        <rect x="99" y="86" width="42" height="42" rx="9" fill="url(#ch-gold)" stroke="#a86c08" strokeWidth="2.5" />
        <circle cx="120" cy="103" r="6" fill="#5b3204" />
        <path d="M117 105 H123 L125 118 H115 Z" fill="#5b3204" />
      </g>
    </svg>
  );
}

const HINTS = ["הקישו על התיבה כדי לפתוח", "עוד קצת... הקישו שוב!", "המנעול נשבר! הקשה אחרונה"];

/** Full-screen chest of one stage. `chest` = the chest as it was when the screen opened. */
export function ChestScreen({ slug, stage, chest, onDone }: { slug: string; stage: string; chest: Chest; onDone: () => void }) {
  const p = useProgress(slug);
  const [step, setStep] = useState(0);
  const last = useRef(0);
  const open = step >= CHEST_TAPS;
  const tier = prizeTier(chest);
  const now = useNow(open);
  const running = now === null ? null : boostAt(p, now);

  function start() {
    startSavedBoost(slug, stage);
    void syncCloud(slug);
    onDone();
  }

  function tap() {
    // Two touches in the same moment count once, so every step is seen.
    const t = Date.now();
    if (open || t - last.current < 280) return;
    last.current = t;
    const next = step + 1;
    setStep(next);
    if (next < CHEST_TAPS) void playChestTap(next);
    else {
      void playChestOpen(tier);
      openStageChest(slug, stage);
      void syncCloud(slug);
    }
    try {
      navigator.vibrate?.(next < CHEST_TAPS ? 20 * next : [30, 30, 90]);
    } catch {}
  }

  return (
    <div className="chest-screen fixed inset-0 !m-0 z-50 flex flex-col items-center justify-center overflow-hidden px-6 text-center text-white" data-step={step} data-tier={tier} role="dialog" aria-modal="true" aria-label="תיבת פרס">
      <div className="chest-rays" aria-hidden />
      <div className="relative z-10 flex h-[250px] w-full max-w-sm flex-col items-center justify-end">
        {open ? (
          <div className="chest-prize pb-[66px]" role="status">
            <div className="text-[16px] font-semibold opacity-90">קיבלתם בוסט XP</div>
            <div className="chest-x">פי {chest.x}</div>
            <div className="mt-1 text-[19px] font-bold">ל-{chest.min} דקות</div>
            <div className="mx-auto mt-2 w-fit rounded-full bg-white/20 px-4 py-1.5 text-[16px] font-semibold tabular-nums">
              {running && now !== null ? <>עכשיו רץ פי {running.x}, עוד {clock(running.until - now)}</> : "מתי להפעיל אותו?"}
            </div>
          </div>
        ) : (
          <div className="chest-title pb-3">
            <div className="text-[15px] font-semibold opacity-90">השלב הושלם</div>
            <div className="mt-1 text-3xl font-extrabold">תיבת פרס!</div>
            <div className="mt-2 text-[16px] font-medium opacity-95">{HINTS[step]}</div>
          </div>
        )}
      </div>

      <button type="button" className="chest-tap relative z-0 mt-4" onClick={tap} disabled={open} autoFocus aria-label={open ? "התיבה פתוחה" : `פתיחת התיבה, הקשה ${step + 1} מתוך ${CHEST_TAPS}`}>
        <span className="chest-halo" aria-hidden />
        {/* The key restarts the jump on every tap. */}
        <span key={step} className="chest-body">
          <ChestSvg />
        </span>
        {open && (
          <span className="chest-coins" aria-hidden>
            {Array.from({ length: 16 }, (_, i) => (
              <span
                key={i}
                style={{
                  ["--dx" as string]: `${Math.round(Math.sin(i * 2.4) * (70 + ((i * 37) % 90)))}px`,
                  ["--up" as string]: `${-(130 + ((i * 53) % 150))}px`,
                  animationDelay: `${(i % 5) * 0.05}s`,
                }}
              >
                {i % 4 === 3 ? "✦" : "⚡"}
              </span>
            ))}
          </span>
        )}
      </button>

      <div className="relative z-10 mt-5 flex h-[132px] w-full max-w-sm flex-col items-center">
        {open ? (
          <div className="chest-end w-full">
            <div className="flex gap-2.5">
              <button type="button" className="flex-1 rounded-2xl bg-white px-2 py-2.5 text-[#3b2486] shadow-lg" onClick={start}>
                <span className="block text-[17px] font-bold">{running ? "להוסיף לתור" : "להפעיל עכשיו"}</span>
                <span className="block text-[12.5px]">{running ? "יתחיל כשהנוכחי ייגמר" : `${chest.min} הדקות מתחילות מיד`}</span>
              </button>
              <button type="button" className="flex-1 rounded-2xl bg-white/20 px-2 py-2.5 ring-1 ring-white/50" onClick={onDone}>
                <span className="block text-[17px] font-bold">לשמור</span>
                <span className="block text-[12.5px]">תקף ל-{SAVE_HOURS} שעות</span>
              </button>
            </div>
            <p className="mt-2.5 text-[13.5px] opacity-90">הבוסט נכנס ל-XP ולחנות, לא לליגה. הוא חל על שלבים חדשים ועל התרגול היומי הראשון של היום, לא על חזרות.</p>
          </div>
        ) : (
          <div className="flex gap-3" aria-hidden>
            {Array.from({ length: CHEST_TAPS }, (_, k) => (
              <span key={k} className={`chest-dot ${k < step ? "on" : ""}`} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/** The boost that is running now, with its countdown; nothing when there is none. */
export function BoostPill({ slug }: { slug: string }) {
  const p = useProgress(slug);
  const now = useNow(boosts(p).length > 0);
  const b = now === null ? null : boostAt(p, now);
  if (!b || now === null) return null;
  return (
    <div className="boost-pill mx-auto my-2 flex w-fit items-center gap-2 rounded-full px-4 py-1.5 text-[14.5px] font-bold" role="timer" aria-label={`בוסט XP פי ${b.x}`}>
      <span aria-hidden>⚡</span>
      <span>XP פי {b.x}</span>
      <span className="tabular-nums">{clock(b.until - now)}</span>
    </div>
  );
}

/** The map's card for a chest that was won and not opened yet. */
export function ChestCard({ onOpen }: { onOpen: () => void }) {
  return (
    <button type="button" onClick={onOpen} className="chest-card lift rise mt-3 flex w-full items-center gap-3 rounded-2xl p-4 text-start">
      <span className="shop-icon-alert text-3xl" aria-hidden>
        🎁
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[17px] font-bold">תיבת פרס מחכה לכם</span>
        <span className="block text-[13.5px]">בפנים יש בוסט XP. אפשר להפעיל אותו מיד או לשמור ל-{SAVE_HOURS} שעות.</span>
      </span>
      <span aria-hidden>‹</span>
    </button>
  );
}
