// Small sounds made on the fly with Web Audio (no audio files): a stage opening, a right or wrong
// answer, a finished lesson, a finished unit, and an alarm clock ring when the streak is about to break. Off when the "sounds" display setting is off.
// Phones only allow sound after the user has touched the page, so playing may silently do nothing.
import { readPrefs } from "./prefs";

let ctx: AudioContext | null = null;

function audio(): AudioContext | null {
  if (readPrefs().sound === "off") return null;
  try {
    if (!ctx) {
      // Where supported (iOS): play next to the user's music and stay quiet when the phone is on silent.
      const session = (navigator as { audioSession?: { type: string } }).audioSession;
      if (session) session.type = "ambient";
      ctx = new AudioContext();
    }
    return ctx;
  } catch {
    return null;
  }
}

function tone(a: AudioContext, freq: number, start: number, length: number, type: OscillatorType = "square", volume = 0.06) {
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.value = freq;
  g.gain.setValueAtTime(0, start);
  g.gain.linearRampToValueAtTime(volume, start + 0.01);
  g.gain.setValueAtTime(volume, start + length - 0.02);
  g.gain.linearRampToValueAtTime(0, start + length);
  o.connect(g).connect(a.destination);
  o.start(start);
  o.stop(start + length + 0.02);
}

/** Resolves when audio is running, or false if the phone keeps it locked (no touch yet). */
async function running(a: AudioContext): Promise<boolean> {
  if (a.state === "running") return true;
  // resume() waits forever on a page nobody has touched yet, so give it a moment only.
  await Promise.race([a.resume().catch(() => {}), new Promise((r) => setTimeout(r, 300))]);
  return (a.state as AudioContextState) === "running";
}

/** An old alarm clock: three bursts of fast double beeps (about 2 seconds). True if it played. */
export async function playAlarm(): Promise<boolean> {
  const a = audio();
  if (!a || !(await running(a))) return false;
  const t = a.currentTime + 0.05;
  for (let burst = 0; burst < 3; burst++)
    for (let k = 0; k < 4; k++) {
      const s = t + burst * 0.7 + k * 0.12;
      tone(a, 1760, s, 0.05);
      tone(a, 1320, s + 0.06, 0.05);
    }
  return true;
}

/** A short rising chime for a finished task. */
export async function playChime(): Promise<void> {
  const a = audio();
  if (!a || !(await running(a))) return;
  const t = a.currentTime + 0.05;
  [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(a, f, t + i * 0.11, 0.22, "triangle", 0.09));
}

/** A soft bell note: a quick start and a natural fade. */
function bell(a: AudioContext, freq: number, start: number, length: number, volume: number, type: OscillatorType = "sine") {
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(volume, start + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, start + length);
  o.connect(g).connect(a.destination);
  o.start(start);
  o.stop(start + length + 0.02);
}

/** Notes as [frequency, seconds from the start, length, volume, wave]. */
type Note = [freq: number, at: number, length: number, volume: number, type?: OscillatorType];

async function play(notes: Note[]): Promise<void> {
  const a = audio();
  if (!a || !(await running(a))) return;
  const t = a.currentTime + 0.02;
  for (const [freq, at, length, volume, type] of notes) bell(a, freq, t + at, length, volume, type);
}

/** Right: two quick notes up. Wrong: two low soft notes down, never harsh. */
export function playAnswer(correct: boolean): Promise<void> {
  return play(
    correct
      ? [
          [783.99, 0, 0.18, 0.14],
          [1174.66, 0.09, 0.34, 0.14],
          [2349.32, 0.09, 0.2, 0.03],
        ]
      : [
          [311.13, 0, 0.2, 0.13, "triangle"],
          [233.08, 0.13, 0.34, 0.13, "triangle"],
        ],
  );
}

/** A stage opens: a light run of three notes. */
export function playStart(): Promise<void> {
  return play([
    [392, 0, 0.22, 0.08],
    [523.25, 0.08, 0.22, 0.08],
    [659.25, 0.16, 0.4, 0.09],
  ]);
}

/** A whole unit is finished: a small fanfare that ends on a chord. */
export function playFanfare(): Promise<void> {
  return play([
    [523.25, 0, 0.16, 0.1, "triangle"],
    [523.25, 0.14, 0.16, 0.1, "triangle"],
    [659.25, 0.28, 0.2, 0.1, "triangle"],
    [783.99, 0.46, 1, 0.09, "triangle"],
    [1046.5, 0.46, 1.1, 0.09, "triangle"],
    [1318.51, 0.46, 1.2, 0.05],
  ]);
}

/** Call from a tap so later sounds are allowed (phones keep audio locked until the first touch). */
export function unlockAudio(): void {
  const a = audio();
  if (a && a.state !== "running") void a.resume().catch(() => {});
}
