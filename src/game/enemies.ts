/**
 * Mob and boss definitions (data-driven). Leak damage per spec: normal −1,
 * tank/boss −2. HP/speed/mana values are provisional tuning (see units.ts note).
 */
export interface EnemyDef {
  id: string;
  name: string;
  hp: number;
  speed: number; // path fraction per second (path length = 1)
  leak: 1 | 2;
  tank: boolean;
  boss: boolean;
  manaOnKill: number;
}

export const ENEMIES: Record<string, EnemyDef> = {
  slime: { id: 'slime', name: 'Slime', hp: 60, speed: 0.07, leak: 1, tank: false, boss: false, manaOnKill: 10 },
  imp: { id: 'imp', name: 'Imp Runner', hp: 40, speed: 0.12, leak: 1, tank: false, boss: false, manaOnKill: 10 },
  brute: { id: 'brute', name: 'Brute', hp: 260, speed: 0.05, leak: 2, tank: true, boss: false, manaOnKill: 25 },
  gloomhorn: { id: 'gloomhorn', name: 'Gloomhorn', hp: 2600, speed: 0.025, leak: 2, tank: true, boss: true, manaOnKill: 100 },
};

/** Gloomhorn's telegraphed Petrify: marks guardians, petrifies those not merged away before the cast. */
export const PETRIFY = {
  firstCastS: 6,
  intervalS: 14,
  telegraphS: 4,
  targets: 3,
  durationS: 6,
} as const;
