/**
 * Game feel shared by every screen: touch ripples, press haptics, 3D card tilt,
 * roll-up numbers and the reduced-motion switch. One delegated listener set,
 * installed once from main.ts.
 */
import { haptic } from '../app/audio';
import { profile, onProfile, uiTheme } from '../app/profile';

const PRESSABLE = '.btn, .deck-card, .hero-card, .nav-tab, .hero-btn, .tab, .filter, .slot, .seg, .toggle, .league-badge, .emote-btn';
const TILTABLE = '.meta .deck-card, .meta .hero-card, .detail .splash';

export function reducedMotion(): boolean {
  return profile().settings.reducedMotion || matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function applyReduced(): void {
  document.documentElement.classList.toggle('reduced', reducedMotion());
  document.documentElement.classList.toggle('theme-royal', uiTheme() === 'royal');
}

export function installFeel(): void {
  applyReduced();
  onProfile(applyReduced);

  let tilted: HTMLElement | null = null;
  document.addEventListener('pointerdown', (e) => {
    const t = (e.target as HTMLElement).closest<HTMLElement>(PRESSABLE);
    if (!t || t.classList.contains('is-disabled')) return;
    ripple(t, e.clientX, e.clientY);
    haptic(8);
    const tilt = (e.target as HTMLElement).closest<HTMLElement>(TILTABLE);
    if (tilt && !reducedMotion()) {
      tilted = tilt;
      tiltTo(tilt, e.clientX, e.clientY);
    }
  }, { passive: true });
  document.addEventListener('pointermove', (e) => tilted && tiltTo(tilted, e.clientX, e.clientY), { passive: true });
  const release = () => {
    if (!tilted) return;
    tilted.style.removeProperty('--tx');
    tilted.style.removeProperty('--ty');
    tilted.classList.remove('is-tilting');
    tilted = null;
  };
  document.addEventListener('pointerup', release);
  document.addEventListener('pointercancel', release);
}

/** Expanding light ring from the touch point, clipped to the control. */
function ripple(host: HTMLElement, x: number, y: number): void {
  const r = host.getBoundingClientRect();
  const size = Math.max(r.width, r.height) * 1.6;
  const s = document.createElement('span');
  s.className = 'ripple';
  s.style.cssText = `left:${x - r.left - size / 2}px;top:${y - r.top - size / 2}px;width:${size}px;height:${size}px`;
  let clip = host.querySelector<HTMLElement>(':scope > .ripple-clip');
  if (!clip) {
    clip = document.createElement('span');
    clip.className = 'ripple-clip';
    host.append(clip);
  }
  clip.append(s);
  s.addEventListener('animationend', () => s.remove());
}

/** Card leans toward the finger (max ~8°) and its sheen follows. */
function tiltTo(el: HTMLElement, x: number, y: number): void {
  const r = el.getBoundingClientRect();
  const nx = Math.max(-1, Math.min(1, ((x - r.left) / r.width) * 2 - 1));
  const ny = Math.max(-1, Math.min(1, ((y - r.top) / r.height) * 2 - 1));
  el.classList.add('is-tilting');
  el.style.setProperty('--tx', nx.toFixed(3));
  el.style.setProperty('--ty', ny.toFixed(3));
}

/** Roll a number from `from` to `to` (ease-out), then pop the element. */
export function countUp(el: HTMLElement, from: number, to: number, ms = 700, format = (n: number) => Math.round(n).toLocaleString('en-US')): void {
  if (reducedMotion() || from === to) {
    el.textContent = format(to);
    return;
  }
  const t0 = performance.now();
  const tick = (now: number) => {
    const k = Math.min(1, (now - t0) / ms);
    const e = 1 - Math.pow(1 - k, 3);
    el.textContent = format(from + (to - from) * e);
    if (k < 1) requestAnimationFrame(tick);
    else popOnce(el);
  };
  requestAnimationFrame(tick);
}

/** Restart a one-shot CSS class animation. */
export function popOnce(el: Element, cls = 'pop-once'): void {
  el.classList.remove(cls);
  void (el as HTMLElement).offsetWidth;
  el.classList.add(cls);
}

/** Floating light motes for menu backgrounds (pure CSS animation). */
export function motes(n = 14): HTMLElement {
  const box = document.createElement('div');
  box.className = 'motes';
  box.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < n; i++) {
    const m = document.createElement('i');
    m.style.cssText = `--x:${(Math.random() * 100).toFixed(1)}%;--d:${(9 + Math.random() * 10).toFixed(1)}s;--delay:${(-Math.random() * 18).toFixed(1)}s;--s:${(3 + Math.random() * 5).toFixed(1)}px;--drift:${((Math.random() - 0.5) * 60).toFixed(0)}px`;
    box.append(m);
  }
  return box;
}
