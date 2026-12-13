// Student mode only: a quiet animated background of drifting waves behind every page.
// Pure SVG + CSS (no script). Each wave slides by exactly one period, so the loop is seamless.
// It stops when animations are off (display settings) or the phone asks for reduced motion.
import { WAVES } from "@/lib/waves";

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
    </div>
  );
}
