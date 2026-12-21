"use client";

// What comes after a finished stage. UnitDoneScreen: the full-screen celebration of a finished unit -
// its badge gets a gold tick, Fourier hops along the path to the next unit, whose colour then fills the
// screen. NextStage: the small path on the result card, where the next stage's lock opens.
// Animations live in globals.css (.unit-done, .next-path); with animations off the final state shows.
import Link from "next/link";
import { useEffect, type CSSProperties } from "react";
import { playFanfare } from "@/lib/sound";
import { unitColor, type AfterStage, type Roadmap } from "@/lib/roadmap";
import { Fourier } from "./Fourier";
import { MdInline } from "./Md";
import { btn } from "./ui";

export function UnitDoneScreen({
  slug,
  roadmap,
  after,
  stars,
  confetti,
  onDone,
}: {
  slug: string;
  roadmap: Roadmap;
  after: AfterStage;
  /** Stars collected in the finished unit. */
  stars: number;
  confetti: React.ReactNode;
  onDone: () => void;
}) {
  const unit = roadmap.units[after.unit];
  const next = after.next;
  // "Next unit" only when the map really goes on to another unit (not back to a skipped stage).
  const onward = next && next.unit > after.unit ? next : null;
  useEffect(() => {
    const t = setTimeout(() => {
      void playFanfare();
      try {
        navigator.vibrate?.([30, 40, 30, 40, 90]);
      } catch {}
    }, 450);
    return () => clearTimeout(t);
  }, []);
  return (
    <div
      className="unit-done fixed inset-0 !m-0 z-50 flex flex-col items-center justify-center overflow-hidden px-6 text-center text-white"
      role="dialog"
      aria-label={`יחידה ${after.unit + 1} הושלמה`}
      style={{ "--from": unitColor(roadmap, after.unit), "--to": onward ? unitColor(roadmap, onward.unit) : unitColor(roadmap, after.unit) } as CSSProperties}
    >
      {onward && <div className="ud-wash" aria-hidden />}
      {confetti}
      <div className="ud-title relative">
        <div className="text-[15px] font-semibold opacity-90">{next ? `יחידה ${after.unit + 1} הושלמה!` : "סיימתם את כל המפה!"}</div>
        <div className="mt-1 text-3xl font-extrabold leading-tight">
          <MdInline>{unit.title}</MdInline>
        </div>
        <div className="mt-2 text-lg font-semibold">
          ⭐ {stars} מתוך {unit.stages.length * 3} כוכבים
        </div>
      </div>

      {onward ? (
        <div className="ud-road relative mt-24" aria-hidden>
          <span className="ud-badge ud-from">
            {after.unit + 1}
            <span className="ud-tick">✓</span>
          </span>
          <span className="ud-line">
            <span />
          </span>
          <span className="ud-badge ud-to">
            <span className="ud-num">{onward.unit + 1}</span>
            <span className="ud-lock">🔒</span>
          </span>
          <span className="ud-walker">
            <span className="ud-hop">
              <Fourier mood="cheer" gold size={76} />
            </span>
          </span>
        </div>
      ) : (
        <div className="ud-trophy relative mt-8">
          <Fourier mood="cheer" gold size={150} />
        </div>
      )}

      {onward && (
        <div className="ud-next relative mt-6 w-full max-w-xs rounded-2xl bg-white/15 px-4 py-3">
          <div className="text-[13.5px] opacity-90">הבא: יחידה {onward.unit + 1}</div>
          <div className="text-lg font-bold">
            <MdInline>{roadmap.units[onward.unit].title}</MdInline>
          </div>
        </div>
      )}
      <div className="ud-btn relative mt-6 w-full max-w-xs space-y-2">
        {next && (
          <Link href={`/c/${slug}/learn/${next.stage.key}`} className="block w-full rounded-2xl bg-white py-3.5 text-[17px] font-bold text-[#2b2350] shadow-lg">
            {onward ? "ליחידה הבאה" : "לשלב שנשאר"}
          </Link>
        )}
        <button type="button" className={`w-full py-3 text-[16px] font-semibold ${next ? "rounded-2xl bg-white/15" : "rounded-2xl bg-white text-[#2b2350] shadow-lg"}`} onClick={onDone}>
          לתוצאות השלב
        </button>
      </div>
    </div>
  );
}

/** The finished stage, a line that fills, and the next stage whose lock opens; tapping it goes there. */
export function NextStage({ slug, roadmap, after, title }: { slug: string; roadmap: Roadmap; after: AfterStage; title: string }) {
  if (!after.next) return null;
  const { stage, unit } = after.next;
  return (
    <div className="mt-5">
      <div className="next-path" aria-hidden style={{ "--unit": unitColor(roadmap, unit) } as CSSProperties}>
        <span className="np-col">
          <span className="np-node np-done">✓</span>
          <span className="np-label">
            <MdInline>{title}</MdInline>
          </span>
        </span>
        <span className="np-line">
          <span />
        </span>
        <span className="np-col">
          <span className="np-node np-next">
            <span className="np-icon">{stage.icon ?? "★"}</span>
            <span className="np-lock">🔒</span>
          </span>
          <span className="np-label">
            <MdInline>{stage.title}</MdInline>
          </span>
        </span>
      </div>
      <Link href={`/c/${slug}/learn/${stage.key}`} className={`${btn.primary} mt-4 w-full`}>
        {unit === after.unit ? "לשלב הבא" : `ליחידה ${unit + 1}`}
      </Link>
    </div>
  );
}
