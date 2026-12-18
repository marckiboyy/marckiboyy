/** Local player profile (v1 is offline; online accounts come with real PvP). */
import { GUARDIANS } from '../game/units';
import { talentMods, type TalentMods } from '../game/talents';

export type VariantChoice = 'A' | 'B';

export interface Settings {
  music: number;
  sfx: number;
  vibration: boolean;
  speed: 1 | 2;
  reducedMotion: boolean;
  /** UI theme: 'royal' (navy + gold, default) or 'classic' (original purple). */
  theme?: 'royal' | 'classic';
}

export interface Profile {
  version: 1;
  name: string;
  gold: number;
  shards: number;
  trophies: number;
  deck: string[];
  cardLevels: Record<string, number>;
  cardCopies: Record<string, number>;
  heroLevel: number;
  introSeen: boolean;
  tutorialDone: boolean;
  wins: number;
  losses: number;
  settings: Settings;
  variants: { battle: VariantChoice; lobby: VariantChoice };
  shop: { day: string; bought: string[] };
  /** Talent choice per guardian, per tier index (0 = left, 1 = right). */
  talents: Record<string, (0 | 1)[]>;
  /** Five saved deck slots; `deck` always mirrors decks[activeDeck]. */
  decks: string[][];
  activeDeck: number;
  /** Best wave reached in Co-Op. */
  coopBest: number;
}

const KEY = 'shardguard.profile.v1';

export function defaultProfile(): Profile {
  return {
    version: 1,
    name: 'Guardian',
    gold: 300,
    shards: 0,
    trophies: 0,
    deck: GUARDIANS.map((g) => g.id),
    cardLevels: Object.fromEntries(GUARDIANS.map((g) => [g.id, 1])),
    cardCopies: Object.fromEntries(GUARDIANS.map((g) => [g.id, 0])),
    heroLevel: 1,
    introSeen: false,
    tutorialDone: false,
    wins: 0,
    losses: 0,
    settings: { music: 0.7, sfx: 0.8, vibration: true, speed: 1, reducedMotion: false, theme: 'royal' },
    variants: { battle: 'A', lobby: 'A' },
    shop: { day: '', bought: [] },
    talents: {},
    decks: Array.from({ length: 5 }, () => GUARDIANS.map((g) => g.id)),
    activeDeck: 0,
    coopBest: 0,
  };
}

let current: Profile = load();

function load(): Profile {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const p: Profile = { ...defaultProfile(), ...JSON.parse(raw) };
      if (!Array.isArray(p.decks) || p.decks.length !== 5) p.decks = Array.from({ length: 5 }, () => [...p.deck]);
      p.deck = [...p.decks[p.activeDeck] ?? p.deck];
      return p;
    }
  } catch {
    /* corrupt or unavailable storage: start fresh */
  }
  return defaultProfile();
}

export function profile(): Profile {
  return current;
}

export function saveProfile(mut?: (p: Profile) => void): Profile {
  mut?.(current);
  try {
    localStorage.setItem(KEY, JSON.stringify(current));
  } catch {
    /* storage full/blocked: keep in memory */
  }
  listeners.forEach((l) => l(current));
  return current;
}

export function resetProfile(): void {
  current = defaultProfile();
  saveProfile();
}

const listeners = new Set<(p: Profile) => void>();
export function onProfile(fn: (p: Profile) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

// ---------- Card progression (collection, paid in gold + copies) ----------
export const CARD_MAX_LEVEL = 10;
const GOLD_COST = [0, 50, 120, 250, 500, 900, 1500, 2400, 3600, 5000];
const COPIES = [0, 2, 4, 8, 12, 20, 30, 45, 60, 80];

export function cardUpgradeCost(level: number): { gold: number; copies: number } | null {
  if (level >= CARD_MAX_LEVEL) return null;
  return { gold: GOLD_COST[level], copies: COPIES[level] };
}

// ---------- Leagues (original arena names) ----------
export const LEAGUES = [
  { min: 0, name: 'Mossy Glade' },
  { min: 300, name: 'Crystal Falls' },
  { min: 700, name: 'Ember Ridge' },
  { min: 1200, name: 'Frostpeak' },
  { min: 1800, name: 'Stormspire' },
] as const;

export function league(trophies: number) {
  let idx = 0;
  LEAGUES.forEach((l, i) => trophies >= l.min && (idx = i));
  const next = LEAGUES[idx + 1];
  return { index: idx, name: LEAGUES[idx].name, min: LEAGUES[idx].min, next: next?.min ?? null };
}

// ---------- Talents + deck slots ----------
export function matchTalents(p: Profile): Record<string, TalentMods> {
  return Object.fromEntries(GUARDIANS.map((g) => [g.id, talentMods(g.id, p.talents[g.id], p.cardLevels[g.id] ?? 1)]));
}

export function setActiveDeck(i: number): void {
  saveProfile((p) => {
    p.activeDeck = i;
    p.deck = [...p.decks[i]];
  });
}

/** Write the current deck back into its slot (call after editing `deck`). */
export function syncDeckSlot(p: Profile): void {
  p.decks[p.activeDeck] = [...p.deck];
}

export function uiTheme(p: Profile = profile()): 'royal' | 'classic' {
  return p.settings.theme === 'classic' ? 'classic' : 'royal';
}
