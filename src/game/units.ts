import type { Rarity } from '../tokens';

/**
 * Guardian definitions (data-driven). Mechanics follow gameplay/GAMEPLAY-SPEC.md.
 *
 * TUNING NOTE: the spec fixes the mechanics but not the per-guardian numbers.
 * The values below are provisional until the current tuning is imported from
 * the existing ShardGuard TD build. Rarity is not yet decided per guardian, so
 * all five are Common for now.
 */
export type Projectile = 'arrow' | 'fireball' | 'iceShard' | 'stone' | 'lightning';

export type Ability =
  | { kind: 'crit'; chance: number; multiplier: number }
  | { kind: 'splash'; radius: number; fraction: number }
  | { kind: 'slow'; factor: number; durationS: number }
  | { kind: 'heavy'; bonusVsTank: number }
  | { kind: 'chain'; jumps: number; falloff: number };

export interface GuardianDef {
  id: string;
  name: string;
  rarity: Rarity;
  damage: number; // per hit at rank 1, upgrade level 1
  attackIntervalS: number; // at rank 1; effective interval = this / rank
  projectile: Projectile;
  projectileSpeed: number; // board units per second (path length = 1)
  ability: Ability;
}

export const GUARDIANS: readonly GuardianDef[] = [
  { id: 'archer', name: 'Archer', rarity: 'common', damage: 20, attackIntervalS: 0.9, projectile: 'arrow', projectileSpeed: 3.2,
    ability: { kind: 'crit', chance: 0.2, multiplier: 2.5 } },
  { id: 'ember-mage', name: 'Ember Mage', rarity: 'common', damage: 24, attackIntervalS: 1.3, projectile: 'fireball', projectileSpeed: 2.2,
    ability: { kind: 'splash', radius: 0.08, fraction: 0.5 } },
  { id: 'frost-sprite', name: 'Frost Sprite', rarity: 'common', damage: 12, attackIntervalS: 1.0, projectile: 'iceShard', projectileSpeed: 2.8,
    ability: { kind: 'slow', factor: 0.6, durationS: 1.5 } },
  { id: 'stone-golem', name: 'Stone Golem', rarity: 'common', damage: 55, attackIntervalS: 2.0, projectile: 'stone', projectileSpeed: 1.8,
    ability: { kind: 'heavy', bonusVsTank: 0.5 } },
  { id: 'storm-pixie', name: 'Storm Pixie', rarity: 'common', damage: 16, attackIntervalS: 1.1, projectile: 'lightning', projectileSpeed: 6,
    ability: { kind: 'chain', jumps: 2, falloff: 0.6 } },
];

export const GUARDIAN_BY_ID: Record<string, GuardianDef> = Object.fromEntries(GUARDIANS.map((g) => [g.id, g]));

export const MAX_RANK = 7;
