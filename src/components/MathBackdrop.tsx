// Student mode only: a quiet animated background of drifting waves behind every page.
// Pure SVG + CSS (no script). Each wave slides by exactly one period, so the loop is seamless.
// It stops when animations are off (display settings) or the phone asks for reduced motion.
import { WAVES } from "@/lib/waves";

// Symbols of the course that float up slowly: [symbol, left %, size px, seconds, delay s].
const SYMBOLS: [string, number, number, number, number][] = [
  ["∑", 8, 34, 26, 0],
  ["∫", 22, 40, 31, -9],
  ["π", 38, 28, 23, -4],
  ["⟨u,v⟩", 55, 22, 29, -15],
  ["‖x‖", 70, 26, 25, -7],
  ["e^{inx}", 84, 20, 33, -20],
  ["∞", 92, 30, 27, -12],
  ["ω", 30, 24, 35, -25],
  ["f̂", 62, 30, 30, -2],
];

/** One band of waves. `flip` mirrors it upside down, so the band below the first looks different. */
function Band({ className, flip = false }: { className: string; flip?: boolean }) {
  return (
    <svg className={className} viewBox="0 0 1200 860" preserveAspectRatio="xMidYMid slice">
      <g transform={flip ? "translate(0 860) scale(1 -1)" : undefined}>
        {WAVES.map((w) => (
          <g
            key={w.name}
            className="wave"
            style={
              {
                "--wave-shift": `${-w.period}px`,
                animationDuration: `${flip ? Math.round(w.seconds * 1.3) : w.seconds}s`,
                animationDirection: (flip ? -w.dir : w.dir) > 0 ? "normal" : "reverse",
              } as React.CSSProperties
            }
          >
            <path d={w.d} fill="none" stroke={w.color} strokeWidth={w.width} strokeOpacity={w.opacity} strokeLinecap="round" />
          </g>
        ))}
      </g>
    </svg>
  );
}

// The waves sit in a tall strip (the screen plus a second, mirrored band below it) that drifts up with
// scrolling (parallax, --parallax from StudentShell, capped so the strip never runs out). The colour
// glow, the unit / tab tint and the floating symbols stay fixed to the screen.
export function MathBackdrop() {
  return (
    <div className="math-backdrop" aria-hidden>
      <div className="bd-strip">
        <Band className="bd-band" />
        <Band className="bd-band bd-band-low" flip />
      </div>
      {SYMBOLS.map(([sym, left, size, sec, delay]) => (
        <span
          key={sym}
          className="math-float"
          style={{ left: `${left}%`, fontSize: `${size}px`, animationDuration: `${sec}s`, animationDelay: `${delay}s` }}
        >
          {sym.replace("e^{inx}", "eⁱⁿˣ")}
        </span>
      ))}
    </div>
  );
}
