// The student app's mascot: a cartoon Joseph Fourier (curly hair, high collar, cravat), drawn as SVG.
// Moods: "happy" (practised today), "worried" (not yet today, streak at risk), "cheer" (just finished a lesson),
// "sad" (the streak broke a day or two ago), "dead" (a skull: no practice for days). `gold`: a 3+ day streak.
// Animations live in globals.css (.fourier ...) and switch off with the display setting.

export type Mood = "happy" | "worried" | "cheer" | "sad" | "dead";

const PLAIN = { skin: "#f7d3b8", hair: "#7a5236", coat: "#2b2670", collar: "#fff", tie: "#c0392b" };
const GOLD = { skin: "url(#f-gold-skin)", hair: "#b07a12", coat: "url(#f-gold-coat)", collar: "#fff6d6", tie: "#e0522f" };
const BONE = { skin: "#efe9dc", hair: "#8c8a86", coat: "#2b2b36", collar: "#e8e6ee", tie: "#5d5d6a" };
const INK = "#2a1d14";

// The wave above his head follows the mood: lively, low, or a flat line.
const WAVES: Record<string, string> = {
  live: "M30 14 C38 2, 46 2, 54 14 S70 26, 78 14 S94 2, 102 14",
  low: "M30 16 C38 11, 46 11, 54 16 S70 21, 78 16 S94 11, 102 16",
  flat: "M30 16 L58 16 L62 8 L66 22 L70 16 L102 16",
};

const LABELS: Record<Mood, string> = {
  happy: "פורייה שמח",
  worried: "פורייה דואג: עוד לא תרגלתם היום",
  cheer: "פורייה צוהל",
  sad: "פורייה עצוב: הסטריק נשבר",
  dead: "פורייה גולגולת: הרבה זמן לא תרגלתם",
};

// Curls around the head: [cx, cy, r]
const CURLS: [number, number, number][] = [
  [32, 50, 10], [28, 64, 10], [31, 78, 9], [38, 40, 9],
  [88, 50, 10], [92, 64, 10], [89, 78, 9], [82, 40, 9],
  [48, 32, 8], [60, 30, 8], [72, 32, 8],
];

export function Fourier({ mood = "happy", gold = false, size = 96, className = "" }: { mood?: Mood; gold?: boolean; size?: number; className?: string }) {
  const happy = mood === "happy" || mood === "cheer";
  const dead = mood === "dead";
  const c = dead ? BONE : gold ? GOLD : PLAIN;
  const SKIN = c.skin;
  const HAIR = c.hair;
  const COAT = c.coat;
  const wave = dead ? WAVES.flat : happy ? WAVES.live : WAVES.low;
  return (
    <svg viewBox="0 0 120 132" width={size} height={(size * 132) / 120} className={`fourier ${mood} ${gold ? "gold" : ""} ${className}`} role="img" aria-label={gold ? `${LABELS[mood]}, זהוב` : LABELS[mood]}>
      {gold && (
        <defs>
          <linearGradient id="f-gold-skin" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#ffe9a3" />
            <stop offset="0.55" stopColor="#f6c445" />
            <stop offset="1" stopColor="#d99a17" />
          </linearGradient>
          <linearGradient id="f-gold-coat" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#c98a12" />
            <stop offset="1" stopColor="#8a5a07" />
          </linearGradient>
        </defs>
      )}
      <g className="fourier-body">
        {/* a sine wave floating above his head */}
        <path className="fourier-wave" d={wave} fill="none" stroke={dead ? "#9a9aa6" : gold ? "#f0a400" : happy ? "#0f8f82" : "#9a8fc4"} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />

        {/* coat and shoulders */}
        <path d="M14 132 C16 110, 30 100, 60 100 C90 100, 104 110, 106 132 Z" fill={COAT} />
        <path d="M44 101 L60 124 L76 101 Z" fill="#fff" />
        <rect x="49" y="84" width="22" height="16" fill={SKIN} />
        {/* high collar and cravat */}
        <path d="M42 92 C46 104, 74 104, 78 92 L80 104 C70 112, 50 112, 40 104 Z" fill={c.collar} stroke="#d8d4ea" strokeWidth="1" />
        <path d="M52 104 L60 109 L68 104 L66 114 L60 110 L54 114 Z" fill={c.tie} />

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

        {dead ? <SkullFace /> : <Face mood={mood} hair={HAIR} happy={happy} />}
        {gold && (
          <g className="fourier-sparkles" fill="#fff6c2">
            <path d="M14 40 l2 5 l5 2 l-5 2 l-2 5 l-2 -5 l-5 -2 l5 -2 Z" />
            <path d="M104 30 l1.6 4 l4 1.6 l-4 1.6 l-1.6 4 l-1.6 -4 l-4 -1.6 l4 -1.6 Z" />
            <path d="M108 84 l1.4 3.5 l3.5 1.4 l-3.5 1.4 l-1.4 3.5 l-1.4 -3.5 l-3.5 -1.4 l3.5 -1.4 Z" />
          </g>
        )}
      </g>
    </svg>
  );
}

function Face({ mood, hair, happy }: { mood: Mood; hair: string; happy: boolean }) {
  return (
    <>
      {/* brows: relaxed when happy, inner ends up when worried or sad */}
      <g stroke={hair} strokeWidth="3" strokeLinecap="round" fill="none">
        {happy ? (
          <>
            <path d="M42 46 Q48 42 54 46" />
            <path d="M66 46 Q72 42 78 46" />
          </>
        ) : (
          <>
            <path d="M43 47 L54 43" />
            <path d="M77 47 L66 43" />
          </>
        )}
      </g>

      {/* eyes */}
      {mood === "cheer" ? (
        <g stroke={INK} strokeWidth="3" strokeLinecap="round" fill="none">
          <path d="M43 58 Q48 52 53 58" />
          <path d="M67 58 Q72 52 77 58" />
        </g>
      ) : (
        <g className="fourier-eyes" fill={INK}>
          <ellipse cx="48" cy="58" rx="3.6" ry={mood === "sad" ? 3.6 : 4.6} />
          <ellipse cx="72" cy="58" rx="3.6" ry={mood === "sad" ? 3.6 : 4.6} />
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
      ) : mood === "sad" ? (
        <path d="M49 84 Q60 75 71 84" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" />
      ) : (
        <path d="M50 82 Q55 78 60 81 Q65 84 70 80" fill="none" stroke={INK} strokeWidth="2.6" strokeLinecap="round" />
      )}

      {/* worried: a sweat drop; sad: a tear */}
      {mood === "worried" && <path className="fourier-drop" d="M86 42 Q90 50 86 54 Q82 50 86 42 Z" fill="#7ec4ef" />}
      {mood === "sad" && <path className="fourier-tear" d="M45 64 Q49 71 45 75 Q41 71 45 64 Z" fill="#7ec4ef" />}
    </>
  );
}

/** The skull face: dark eye sockets, a triangle nose, a row of teeth (the curls and cravat stay). */
function SkullFace() {
  return (
    <>
      <path d="M40 80 Q42 94 60 96 Q78 94 80 80 Z" fill="#efe9dc" />
      <g fill="#2b2b36">
        <ellipse className="skull-eye" cx="48" cy="60" rx="7.5" ry="8.5" />
        <ellipse className="skull-eye" cx="72" cy="60" rx="7.5" ry="8.5" />
        <path d="M60 68 L55.5 76 L64.5 76 Z" />
      </g>
      <g fill="#c94b4b" opacity="0.9">
        <circle cx="49.5" cy="61" r="1.8" />
        <circle cx="73.5" cy="61" r="1.8" />
      </g>
      <g stroke="#2b2b36" strokeWidth="1.6" strokeLinecap="round">
        <path d="M46 84 H74" />
        <path d="M51 80 V88 M56 80 V89 M60 80 V89 M64 80 V89 M69 80 V88" />
      </g>
    </>
  );
}
