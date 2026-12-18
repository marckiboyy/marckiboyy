/** Economy rules from gameplay/GAMEPLAY-SPEC.md (locked numbers). */
export const START_MANA = 100;
export const FIRST_SUMMON_COST = 10;
export const SUMMON_COST_STEP = 10;
export const UPGRADE_COSTS = [100, 200, 400, 800] as const; // Lv.1→2→3→4→MAX
export const UPGRADE_DAMAGE_STEP = 0.15;
export const MAX_UPGRADE_LEVEL = UPGRADE_COSTS.length + 1; // 5 = MAX

export function summonCost(summonsDone: number): number {
  return FIRST_SUMMON_COST + SUMMON_COST_STEP * summonsDone;
}

/** Cost to go from `level` to `level + 1`, or null at MAX. */
export function upgradeCost(level: number): number | null {
  return level >= MAX_UPGRADE_LEVEL ? null : UPGRADE_COSTS[level - 1];
}

export function upgradeMultiplier(level: number): number {
  return 1 + UPGRADE_DAMAGE_STEP * (level - 1);
}

export const BUFF_TILES = {
  count: 2,
  kinds: [
    { kind: 'damage', bonus: 0.25 },
    { kind: 'attackSpeed', bonus: 0.2 },
  ],
} as const;
export type BuffKind = (typeof BUFF_TILES.kinds)[number]['kind'];
