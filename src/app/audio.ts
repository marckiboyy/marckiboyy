/**
 * Placeholder sound: tiny WebAudio synth blips so actions have feedback.
 * Real SFX/music assets replace these later; volumes follow profile settings.
 */
import { profile } from './profile';

type Sfx = 'summon' | 'merge' | 'upgrade' | 'hero' | 'kill' | 'leak' | 'wave' | 'boss' | 'tick' | 'vs' | 'victory' | 'defeat' | 'tap';

let ctx: AudioContext | null = null;
function ac(): AudioContext | null {
  if (!ctx) {
    try {
      ctx = new AudioContext();
    } catch {
      return null;
    }
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

const NOTES: Record<Sfx, [number, number, OscillatorType, number][]> = {
  // [freq, startOffset s, wave, duration s]
  summon: [[520, 0, 'triangle', 0.08], [780, 0.05, 'triangle', 0.09]],
  merge: [[440, 0, 'square', 0.06], [660, 0.05, 'square', 0.06], [990, 0.1, 'triangle', 0.12]],
  upgrade: [[660, 0, 'triangle', 0.07], [880, 0.06, 'triangle', 0.1]],
  hero: [[300, 0, 'sawtooth', 0.15], [600, 0.08, 'triangle', 0.25]],
  kill: [[900, 0, 'sine', 0.03]],
  leak: [[180, 0, 'sawtooth', 0.18]],
  wave: [[392, 0, 'triangle', 0.1], [523, 0.1, 'triangle', 0.14]],
  boss: [[110, 0, 'sawtooth', 0.35], [98, 0.2, 'sawtooth', 0.4]],
  tick: [[700, 0, 'square', 0.05]],
  vs: [[262, 0, 'triangle', 0.1], [392, 0.1, 'triangle', 0.16]],
  victory: [[523, 0, 'triangle', 0.12], [659, 0.12, 'triangle', 0.12], [784, 0.24, 'triangle', 0.3]],
  defeat: [[392, 0, 'triangle', 0.18], [330, 0.18, 'triangle', 0.18], [262, 0.36, 'triangle', 0.35]],
  tap: [[600, 0, 'sine', 0.03]],
};

let lastKill = 0;
export function sfx(name: Sfx): void {
  const vol = profile().settings.sfx;
  if (vol <= 0) return;
  if (name === 'kill') {
    const now = performance.now();
    if (now - lastKill < 90) return;
    lastKill = now;
  }
  const a = ac();
  if (!a) return;
  for (const [f, off, type, dur] of NOTES[name]) {
    const o = a.createOscillator();
    const g = a.createGain();
    o.type = type;
    o.frequency.value = f;
    const t = a.currentTime + off;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.12 * vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(a.destination);
    o.start(t);
    o.stop(t + dur + 0.02);
  }
}

export function haptic(ms: number): void {
  if (profile().settings.vibration && 'vibrate' in navigator) navigator.vibrate(ms);
}
