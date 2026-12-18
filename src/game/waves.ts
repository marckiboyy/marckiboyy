import { ENEMIES } from './enemies';

/** Wave table (data-driven). Boss (Gloomhorn) every 5th wave. */
export const BOSS_EVERY = 5;
export const WAVE_BANNER_S = 1.5;

export interface SpawnGroup {
  enemy: string;
  count: number;
  gapS: number;
}

export function isBossWave(wave: number): boolean {
  return wave % BOSS_EVERY === 0;
}

/** HP scaling per wave (provisional tuning). */
export function hpScale(wave: number): number {
  return Math.pow(1.32, wave - 1);
}

export function waveGroups(wave: number): SpawnGroup[] {
  if (isBossWave(wave)) {
    return [
      { enemy: 'slime', count: 4 + wave, gapS: 0.7 },
      { enemy: 'gloomhorn', count: 1, gapS: 0 },
    ];
  }
  const groups: SpawnGroup[] = [{ enemy: 'slime', count: 6 + wave * 2, gapS: 0.8 }];
  if (wave >= 2) groups.push({ enemy: 'imp', count: 2 + wave, gapS: 0.6 });
  if (wave >= 3) groups.push({ enemy: 'brute', count: Math.floor(wave / 3), gapS: 1.6 });
  return groups;
}

export interface SpawnEvent {
  atS: number;
  enemy: string;
  hp: number;
}

export function waveSchedule(wave: number): SpawnEvent[] {
  const out: SpawnEvent[] = [];
  let t = 0;
  for (const g of waveGroups(wave)) {
    for (let i = 0; i < g.count; i++) {
      out.push({ atS: t, enemy: g.enemy, hp: Math.round(ENEMIES[g.enemy].hp * hpScale(wave)) });
      t += g.gapS;
    }
  }
  return out;
}
