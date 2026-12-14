// The student app's mascot: a cartoon Joseph Fourier (curly hair, high collar, cravat), drawn as SVG.
// Moods: "happy" (practised today), "worried" (not yet today), "cheer" (just finished a lesson).
// Animations live in globals.css (.fourier ...) and switch off with the display setting.

export type Mood = "happy" | "worried" | "cheer";

const SKIN = "#f7d3b8";
const HAIR = "#7a5236";
const COAT = "#2b2670";
const INK = "#2a1d14";

// Curls around the head: [cx, cy, r]
const CURLS: [number, number, number][] = [
  [32, 50, 10], [28, 64, 10], [31, 78, 9], [38, 40, 9],
  [88, 50, 10], [92, 64, 10], [89, 78, 9], [82, 40, 9],
  [48, 32, 8], [60, 30, 8], [72, 32, 8],
];

export function Fourier({ mood = "happy", size = 96, className = "" }: { mood?: Mood; size?: number; className?: string }) {
  const happy = mood !== "worried";
  return (
    <svg viewBox="0 0 120 132" width={size} height={(size * 132) / 120} className={`fourier ${mood} ${className}`} role="img" aria-label={mood === "worried" ? "פורייה מחכה לתרגול של היום" : "פורייה שמח"}>
      <g className="fourier-body">
        {/* a sine wave floating above his head */}
        <path className="fourier-wave" d="M30 14 C38 2, 46 2, 54 14 S70 26, 78 14 S94 2, 102 14" fill="none" stroke={happy ? "#0f8f82" : "#9a8fc4"} strokeWidth="3.5" strokeLinecap="round" />

        {/* coat and shoulders */}
        <path d="M14 132 C16 110, 30 100, 60 100 C90 100, 104 110, 106 132 Z" fill={COAT} />
        <path d="M44 101 L60 124 L76 101 Z" fill="#fff" />
        <rect x="49" y="84" width="22" height="16" fill={SKIN} />
        {/* high collar and cravat */}
        <path d="M42 92 C46 104, 74 104, 78 92 L80 104 C70 112, 50 112, 40 104 Z" fill="#fff" stroke="#d8d4ea" strokeWidth="1" />
        <path d="M52 104 L60 109 L68 104 L66 114 L60 110 L54 114 Z" fill="#c0392b" />

        {/* curls behind the face */}
        {CURLS.map(([cx, cy, r], i) => (
          <circle key={i} cx={cx} cy={cy} r={r} fill={HAIR} />
        ))}
        {/* face */}
        <ellipse cx="60" cy="62" rx="29" ry="32" fill={SKIN} />
        <ellipse cx="31" cy="64" rx="5" ry="7" fill={SKIN} />
        <ellipse cx="89" cy="64" rx="5" ry="7" fill={SKIN} />
        {/* receding hairline: a few curls on top */}
        <path d="M40 40 C44 28, 76 28, 80 40 C72 34, 48 34, 40 40 Z" fill={HAIR} />

        {/* brows */}
        {happy ? (
          <g stroke={HAIR} strokeWidth="3" strokeLinecap="round" fill="none">
            <path d="M42 46 Q48 42 54 46" />
            <path d="M66 46 Q72 42 78 46" />
          </g>
        ) : (
          <g stroke={HAIR} strokeWidth="3" strokeLinecap="round" fill="none">
            <path d="M43 47 L54 43" />
            <path d="M77 47 L66 43" />
          </g>
        )}

        {/* eyes */}
        {mood === "cheer" ? (
          <g stroke={INK} strokeWidth="3" strokeLinecap="round" fill="none">
            <path d="M43 58 Q48 52 53 58" />
            <path d="M67 58 Q72 52 77 58" />
          </g>
        ) : (
          <g className="fourier-eyes" fill={INK}>
            <ellipse cx="48" cy="58" rx="3.6" ry="4.6" />
            <ellipse cx="72" cy="58" rx="3.6" ry="4.6" />
            <circle cx="49.2" cy="56.4" r="1.2" fill="#fff" />
            <circle cx="73.2" cy="56.4" r="1.2" fill="#fff" />
          </g>
        )}

        {/* nose and cheeks */}
        <path d="M60 60 Q57 68 61 70" fill="none" stroke="#d9a284" strokeWidth="2.2" strokeLinecap="round" />
        {happy && (
          <g fill="#f29b9b" opacity="0.55">
            <ellipse cx="40" cy="70" rx="5" ry="3" />
            <ellipse cx="80" cy="70" rx="5" ry="3" />
          </g>
        )}

        {/* mouth */}
        {mood === "cheer" ? (
          <path d="M47 76 Q60 92 73 76 Z" fill="#8b2b2b" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
        ) : mood === "happy" ? (
          <path d="M48 77 Q60 87 72 77" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" />
        ) : (
          <path d="M50 82 Q55 78 60 81 Q65 84 70 80" fill="none" stroke={INK} strokeWidth="2.6" strokeLinecap="round" />
        )}

        {/* worried: a sweat drop */}
        {mood === "worried" && <path className="fourier-drop" d="M86 42 Q90 50 86 54 Q82 50 86 42 Z" fill="#7ec4ef" />}
      </g>
    </svg>
  );
}
