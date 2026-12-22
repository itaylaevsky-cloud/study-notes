// Small sounds made on the fly with Web Audio (no audio files): a stage opening, a right or wrong
// answer, a finished lesson, the taps on a prize chest and its opening (richer for a rarer prize), a longer streak (grander with a golden Fourier), a finished unit, and a
// worried ticking clock when the streak is about to break. Off when the "sounds" display setting is off.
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

/** One note: a soft start (`attack` seconds) and a natural fade. `cut` is a low-pass filter in Hz that takes the
 *  sharp edge off (the lower, the rounder the sound). */
type Note = { f: number; at: number; len: number; vol: number; type?: OscillatorType; attack?: number; cut?: number };

function note(a: BaseAudioContext, t: number, n: Note): void {
  const o = a.createOscillator();
  const g = a.createGain();
  const lp = a.createBiquadFilter();
  const start = t + n.at;
  const attack = n.attack ?? 0.012;
  o.type = n.type ?? "sine";
  o.frequency.value = n.f;
  lp.type = "lowpass";
  lp.frequency.value = n.cut ?? 6000;
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(n.vol, start + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, start + n.len);
  o.connect(lp).connect(g).connect(a.destination);
  o.start(start);
  o.stop(start + n.len + 0.02);
}

/** A rising breath of air (filtered noise), the flame catching before the streak chord. */
function whoosh(a: BaseAudioContext, start: number, length: number, volume: number): void {
  const buffer = a.createBuffer(1, Math.ceil(a.sampleRate * length), a.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const src = a.createBufferSource();
  src.buffer = buffer;
  const band = a.createBiquadFilter();
  band.type = "bandpass";
  band.Q.value = 1.2;
  band.frequency.setValueAtTime(250, start);
  band.frequency.exponentialRampToValueAtTime(2200, start + length);
  const g = a.createGain();
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(volume, start + length * 0.85);
  g.gain.exponentialRampToValueAtTime(0.0001, start + length);
  src.connect(band).connect(g).connect(a.destination);
  src.start(start);
}

/** Resolves when audio is running, or false if the phone keeps it locked (no touch yet). */
async function running(a: AudioContext): Promise<boolean> {
  if (a.state === "running") return true;
  // resume() waits forever on a page nobody has touched yet, so give it a moment only.
  await Promise.race([a.resume().catch(() => {}), new Promise((r) => setTimeout(r, 300))]);
  return (a.state as AudioContextState) === "running";
}

/** Every sound, as notes on a given audio context from time `t` (so they can also be rendered to a file). */
export const SOUNDS = {
  /** Right: two round notes up, low and soft so they stay pleasant after many questions. */
  right(a: BaseAudioContext, t: number) {
    note(a, t, { f: 392, at: 0, len: 0.32, vol: 0.13, attack: 0.02, cut: 1400 });
    note(a, t, { f: 587.33, at: 0.11, len: 0.55, vol: 0.13, attack: 0.025, cut: 1600 });
    note(a, t, { f: 293.66, at: 0.11, len: 0.5, vol: 0.05, attack: 0.03, cut: 1200 });
  },
  /** Wrong: two low soft notes down, never harsh. */
  wrong(a: BaseAudioContext, t: number) {
    note(a, t, { f: 311.13, at: 0, len: 0.2, vol: 0.13, type: "triangle" });
    note(a, t, { f: 233.08, at: 0.13, len: 0.34, vol: 0.13, type: "triangle" });
  },
  /** A stage opens: a light run of three notes. */
  start(a: BaseAudioContext, t: number) {
    note(a, t, { f: 392, at: 0, len: 0.22, vol: 0.08 });
    note(a, t, { f: 523.25, at: 0.08, len: 0.22, vol: 0.08 });
    note(a, t, { f: 659.25, at: 0.16, len: 0.4, vol: 0.09 });
  },
  /** A lesson is done: a harp-like run up that rests on a warm chord. */
  lesson(a: BaseAudioContext, t: number) {
    [261.63, 329.63, 392, 523.25].forEach((f, i) => note(a, t, { f, at: i * 0.1, len: 0.7, vol: 0.09, type: "triangle", attack: 0.015, cut: 1800 }));
    for (const f of [329.63, 392, 659.25]) note(a, t, { f, at: 0.44, len: 1.3, vol: 0.06, attack: 0.04, cut: 2000 });
    note(a, t, { f: 130.81, at: 0.44, len: 1.2, vol: 0.09, attack: 0.03 });
  },
  /**
   * The streak grew: the flame catches (a whoosh), quick steps climb, and STREAK_LEAD seconds in, a big
   * chord lands. A golden Fourier (3+ days) gets a deeper drum, a fuller chord and a trail of sparkles.
   */
  streak(a: BaseAudioContext, t: number, gold = false) {
    whoosh(a, t, STREAK_LEAD, gold ? 0.09 : 0.06);
    [293.66, 369.99, 440, 587.33].forEach((f, i) => note(a, t, { f, at: STREAK_LEAD - 0.36 + i * 0.09, len: 0.25, vol: 0.07, type: "triangle", cut: 2400 }));
    const hit = STREAK_LEAD;
    note(a, t, { f: 73.42, at: hit, len: gold ? 0.9 : 0.6, vol: gold ? 0.24 : 0.16 });
    const chord = gold ? [293.66, 440, 587.33, 739.99, 880] : [293.66, 440, 739.99];
    for (const f of chord) note(a, t, { f, at: hit, len: gold ? 1.9 : 1.3, vol: gold ? 0.065 : 0.07, type: "triangle", attack: 0.02, cut: 2600 });
    if (!gold) return;
    // A second, higher lift, then sparkles.
    for (const f of [493.88, 783.99, 987.77]) note(a, t, { f, at: hit + 0.32, len: 0.5, vol: 0.045, type: "triangle", attack: 0.02, cut: 2600 });
    for (const f of [587.33, 880, 1174.66]) note(a, t, { f, at: hit + 0.62, len: 1.7, vol: 0.06, type: "triangle", attack: 0.02, cut: 2800 });
    note(a, t, { f: 146.83, at: hit + 0.62, len: 1.4, vol: 0.12 });
    [1174.66, 1479.98, 1760, 1479.98, 2349.32].forEach((f, i) => note(a, t, { f, at: hit + 0.85 + i * 0.1, len: 0.5, vol: 0.022 }));
  },
  /** A tap on a prize chest: a wooden knock and a small rattle, higher on the second tap. */
  chestTap(a: BaseAudioContext, t: number, step = 1) {
    const up = step > 1 ? 1.33 : 1;
    note(a, t, { f: 130.81 * up, at: 0, len: 0.16, vol: 0.24, attack: 0.004, cut: 900 });
    note(a, t, { f: 261.63 * up, at: 0, len: 0.09, vol: 0.1, type: "triangle", attack: 0.004, cut: 1500 });
    for (let k = 0; k < 2 + step; k++) note(a, t, { f: (k % 2 ? 987.77 : 1174.66) * up, at: 0.09 + k * 0.06, len: 0.08, vol: 0.03, type: "triangle", attack: 0.004, cut: 3000 });
  },
  /** The chest opens: a breath of air, a chord, and a run of sparkles that is longer for a rarer prize. */
  chestOpen(a: BaseAudioContext, t: number, tier = 1) {
    whoosh(a, t, 0.22, 0.07);
    note(a, t, { f: 98, at: 0.2, len: 0.7, vol: 0.2 });
    const chord = [392, 493.88, 587.33, 783.99, 987.77].slice(0, 2 + tier);
    for (const f of chord) note(a, t, { f, at: 0.2, len: 1 + tier * 0.3, vol: 0.075, type: "triangle", attack: 0.02, cut: 2600 });
    if (tier > 1) for (const f of [523.25, 659.25, 783.99, 1046.5].slice(0, 1 + tier)) note(a, t, { f, at: 0.55, len: 1.4, vol: 0.055, type: "triangle", attack: 0.02, cut: 2800 });
    [783.99, 987.77, 1174.66, 1567.98, 1174.66, 1567.98, 1975.53, 2349.32].slice(0, 2 + tier * 2).forEach((f, i) => note(a, t, { f, at: 0.42 + i * 0.09, len: 0.45, vol: 0.03, cut: 5000 }));
  },
  /** A whole unit is finished: a small fanfare that ends on a chord. */
  unit(a: BaseAudioContext, t: number) {
    note(a, t, { f: 523.25, at: 0, len: 0.16, vol: 0.1, type: "triangle" });
    note(a, t, { f: 523.25, at: 0.14, len: 0.16, vol: 0.1, type: "triangle" });
    note(a, t, { f: 659.25, at: 0.28, len: 0.2, vol: 0.1, type: "triangle" });
    note(a, t, { f: 783.99, at: 0.46, len: 1, vol: 0.09, type: "triangle" });
    note(a, t, { f: 1046.5, at: 0.46, len: 1.1, vol: 0.09, type: "triangle" });
    note(a, t, { f: 1318.51, at: 0.46, len: 1.2, vol: 0.05 });
  },
  /** The streak is in danger: a clock ticking softly under a worried "uh-oh", twice, the second time lower. */
  alarm(a: BaseAudioContext, t: number) {
    for (let k = 0; k < 8; k++) note(a, t, { f: k % 2 ? 620 : 820, at: k * 0.3, len: 0.06, vol: 0.05, type: "triangle", attack: 0.004, cut: 1800 });
    const uhOh = (at: number, high: number, low: number) => {
      note(a, t, { f: high, at, len: 0.3, vol: 0.12, type: "triangle", attack: 0.03, cut: 1100 });
      note(a, t, { f: low, at: at + 0.3, len: 0.65, vol: 0.12, type: "triangle", attack: 0.03, cut: 1000 });
    };
    uhOh(0.15, 440, 349.23);
    uhOh(1.35, 415.3, 311.13);
  },
};

/** Seconds from the start of the streak sound to its big chord (the streak screen lands it on the number roll). */
export const STREAK_LEAD = 0.55;

/** Plays a sound; true if the phone let it. */
async function play(sound: (a: BaseAudioContext, t: number) => void): Promise<boolean> {
  const a = audio();
  if (!a || !(await running(a))) return false;
  sound(a, a.currentTime + 0.03);
  return true;
}

export const playAlarm = () => play(SOUNDS.alarm);
export const playLessonDone = () => play(SOUNDS.lesson);
export const playStreak = (gold: boolean) => play((a, t) => SOUNDS.streak(a, t, gold));
export const playAnswer = (correct: boolean) => play(correct ? SOUNDS.right : SOUNDS.wrong);
export const playChestTap = (step: number) => play((a, t) => SOUNDS.chestTap(a, t, step));
export const playChestOpen = (tier: number) => play((a, t) => SOUNDS.chestOpen(a, t, tier));
export const playStart = () => play(SOUNDS.start);
export const playFanfare = () => play(SOUNDS.unit);

/** Call from a tap so later sounds are allowed (phones keep audio locked until the first touch). */
export function unlockAudio(): void {
  const a = audio();
  if (a && a.state !== "running") void a.resume().catch(() => {});
}
