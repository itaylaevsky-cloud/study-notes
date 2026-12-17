// League medals, drawn in SVG: Riemann (bronze) with rectangles under a curve (a Riemann sum),
// Lebesgue (silver) with horizontal slices (measuring by value), Fourier (gold) with a sine wave.
import type { LeagueId } from "@/lib/leagues";

const METAL: Record<LeagueId, { light: string; mid: string; dark: string; ribbon: string }> = {
  1: { light: "#f3c39a", mid: "#c9783a", dark: "#7a4116", ribbon: "#8a3b12" },
  2: { light: "#ffffff", mid: "#c4cad3", dark: "#6b7380", ribbon: "#3d5a80" },
  3: { light: "#fff4b8", mid: "#f2c230", dark: "#9a6b00", ribbon: "#b3261e" },
};

function Emblem({ league }: { league: LeagueId }) {
  const ink = METAL[league].dark;
  if (league === 1)
    return (
      <g>
        {[0, 1, 2, 3, 4].map((i) => {
          const x = 34 + i * 7;
          const h = [8, 13, 17, 15, 10][i];
          return <rect key={i} x={x} y={68 - h} width={6} height={h} fill={ink} opacity={0.75} rx={0.8} />;
        })}
        <path d="M32 61 C 42 45, 54 46, 70 60" fill="none" stroke={ink} strokeWidth={2.2} strokeLinecap="round" />
      </g>
    );
  if (league === 2)
    return (
      <g>
        <path d="M31 66 C 40 40, 50 40, 55 52 S 66 64, 71 44" fill="none" stroke={ink} strokeWidth={2.2} strokeLinecap="round" />
        {[46, 52, 58, 64].map((y, i) => (
          <line key={i} x1={31} x2={71} y1={y} y2={y} stroke={ink} strokeWidth={1.6} strokeDasharray="3 2.5" opacity={0.8} />
        ))}
      </g>
    );
  return (
    <g>
      <path d="M29 56 C 35 40, 41 40, 47 56 S 59 72, 65 56 S 71 44, 74 48" fill="none" stroke={ink} strokeWidth={2.6} strokeLinecap="round" />
      <text x={51} y={46} textAnchor="middle" fontSize={11} fontStyle="italic" fontFamily="Times New Roman, serif" fill={ink}>
        f̂
      </text>
    </g>
  );
}

export function LeagueMedal({ league, size = 96, dim = false, className = "" }: { league: LeagueId; size?: number; dim?: boolean; className?: string }) {
  const m = METAL[league];
  const id = `medal-${league}`;
  return (
    <svg viewBox="0 0 102 120" width={size} height={(size * 120) / 102} className={className} style={dim ? { filter: "grayscale(0.85)", opacity: 0.45 } : undefined} aria-hidden>
      <defs>
        <radialGradient id={`${id}-g`} cx="35%" cy="30%" r="75%">
          <stop offset="0" stopColor={m.light} />
          <stop offset="0.55" stopColor={m.mid} />
          <stop offset="1" stopColor={m.dark} />
        </radialGradient>
        <linearGradient id={`${id}-shine`} x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.55" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d="M33 0 L51 30 L69 0 L82 0 L60 38 L42 38 L20 0 Z" fill={m.ribbon} />
      <path d="M33 0 L51 30 L42 38 L20 0 Z" fill="#000" opacity="0.15" />
      <circle cx="51" cy="72" r="40" fill={`url(#${id}-g)`} stroke={m.dark} strokeWidth="2" />
      <circle cx="51" cy="72" r="32" fill="none" stroke={m.light} strokeOpacity="0.7" strokeWidth="1.5" />
      <g transform="translate(0 4)">
        <Emblem league={league} />
      </g>
      <ellipse cx="38" cy="52" rx="20" ry="11" fill={`url(#${id}-shine)`} transform="rotate(-25 38 52)" />
    </svg>
  );
}
