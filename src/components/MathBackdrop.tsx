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

export function MathBackdrop() {
  return (
    <div className="math-backdrop" aria-hidden>
      <svg viewBox="0 0 1200 860" preserveAspectRatio="xMidYMid slice">
        {WAVES.map((w) => (
          <g
            key={w.name}
            className="wave"
            style={
              {
                "--wave-shift": `${-w.period}px`,
                animationDuration: `${w.seconds}s`,
                animationDirection: w.dir > 0 ? "normal" : "reverse",
              } as React.CSSProperties
            }
          >
            <path d={w.d} fill="none" stroke={w.color} strokeWidth={w.width} strokeOpacity={w.opacity} strokeLinecap="round" />
          </g>
        ))}
      </svg>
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
