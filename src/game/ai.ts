/**
 * Rival AI: summons, merges and upgrades in real time with human-like hesitation,
 * using the same economy and actions as the player (symmetric). `skill` tunes
 * reaction time and choice quality toward the ~50% win-rate target.
 */
import { Rng } from './rng';
import { upgradeCost } from './economy';
import { MAX_RANK } from './units';
import { Match, TILES, type SideId } from './state';

export interface AiOptions {
  side: SideId;
  seed: number;
  /** 0..1 — 0.5 ≈ average player. */
  skill?: number;
}

export class RivalAi {
  private rng: Rng;
  private wait = 1.2;
  readonly side: SideId;
  readonly skill: number;

  constructor(opts: AiOptions) {
    this.side = opts.side;
    this.rng = new Rng(opts.seed);
    this.skill = opts.skill ?? 0.5;
  }

  /** Call every frame with the same dt passed to Match.step. */
  update(match: Match, dt: number): void {
    if (match.phase === 'ended') return;
    this.wait -= dt;
    if (this.wait > 0) return;
    // Hesitation: slower, more variable reactions at low skill
    const base = 1.4 - this.skill * 0.9;
    this.wait = base * (0.6 + this.rng.next() * 0.8);
    this.act(match);
  }

  private act(m: Match): void {
    const s = m.sides[this.side];
    if (s.heroCharge >= 1 && s.mobs.length >= 4) {
      m.useHero(this.side);
      return;
    }
    const pair = this.findMerge(m);
    const boardFull = s.tiles.every(Boolean);
    const cost = m.summonCost(this.side);

    // Occasional sub-optimal choices at low skill
    const sloppy = this.rng.chance(0.35 * (1 - this.skill));

    if (!boardFull && s.mana >= cost && (!pair || sloppy || this.rng.chance(0.45))) {
      m.summon(this.side);
      return;
    }
    if (pair) {
      m.merge(this.side, pair[0], pair[1]);
      return;
    }
    // Upgrade the most common type on the board if we have mana to spare
    const counts: Record<string, number> = {};
    for (const u of s.tiles) if (u) counts[u.def] = (counts[u.def] ?? 0) + u.rank;
    const best = Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0];
    if (best) {
      const c = upgradeCost(s.upgrades[best]);
      if (c !== null && s.mana >= c + (boardFull ? 0 : cost)) m.upgrade(this.side, best);
    }
  }

  /** Lowest-rank mergeable pair, so boards climb steadily. */
  private findMerge(m: Match): [number, number] | null {
    const s = m.sides[this.side];
    let best: [number, number] | null = null;
    let bestRank = MAX_RANK + 1;
    for (let a = 0; a < TILES; a++) {
      const ua = s.tiles[a];
      if (!ua || ua.rank >= bestRank) continue;
      for (let b = a + 1; b < TILES; b++) {
        if (m.canMerge(this.side, a, b)) {
          best = [a, b];
          bestRank = ua.rank;
          break;
        }
      }
    }
    return best;
  }
}
