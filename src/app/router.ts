/** Minimal screen router with the 300ms design-system transition. */
export type ScreenName = 'intro' | 'tutorial' | 'lobby' | 'collection' | 'shop' | 'events' | 'clan' | 'vs' | 'matchmaking' | 'battle' | 'result';

export interface ScreenCtx {
  root: HTMLElement;
  go: (name: ScreenName, params?: Record<string, unknown>) => void;
  params: Record<string, unknown>;
}

export type Screen = (ctx: ScreenCtx) => void | (() => void);

const registry = new Map<ScreenName, Screen>();
let host: HTMLElement;
let cleanup: (() => void) | void;
let currentEl: HTMLElement | null = null;
export let currentScreen: ScreenName | null = null;

export function register(name: ScreenName, screen: Screen): void {
  registry.set(name, screen);
}

export function mount(el: HTMLElement): void {
  host = el;
}

export function go(name: ScreenName, params: Record<string, unknown> = {}): void {
  const screen = registry.get(name);
  if (!screen) throw new Error(`Unknown screen ${name}`);
  const old = currentEl;
  if (cleanup) cleanup();
  const el = document.createElement('div');
  el.className = `screen screen-${name}`;
  host.append(el);
  currentEl = el;
  currentScreen = name;
  history.replaceState(null, '', `#${name}`);
  cleanup = screen({ root: el, go, params });
  if (old) {
    old.classList.add('screen-leave');
    setTimeout(() => old.remove(), 300);
  }
  el.classList.add('screen-enter');
}
