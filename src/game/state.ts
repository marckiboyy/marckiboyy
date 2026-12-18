/**
 * Headless match simulation (no rendering). Implements gameplay/GAMEPLAY-SPEC.md:
 * dual arenas, summon/merge/upgrade, buff tiles, furthest-first targeting with no
 * range limit, unique projectiles, automatic waves that start only when BOTH
 * arenas are clear, boss every 5th wave with telegraphed Petrify, hearts,
 * kill-transfer (+30% HP, generation cap 2) and hero charge/arrow rain.
 *
 * The renderer reads state and the per-step `events` list; it never mutates state.
 */
import { Rng } from './rng';
import { NO_MODS, type TalentMods } from './talents';
import { GUARDIAN_BY_ID, MAX_RANK, type GuardianDef } from './units';
import { ENEMIES, PETRIFY } from './enemies';
import {
  BUFF_TILES, START_MANA, summonCost, upgradeCost, upgradeMultiplier, MAX_UPGRADE_LEVEL, type BuffKind,
} from './economy';
import { WAVE_BANNER_S, isBossWave, waveSchedule, type SpawnEvent } from './waves';

export const COLS = 5;
export const ROWS = 3;
export const TILES = COLS * ROWS;
export const START_HEARTS = 3;
export const TRANSFER_HP_BONUS = 0.3;
export const TRANSFER_GENERATION_CAP = 2;
export const COUNTDOWN_S = 3;

export const HERO = {
  chargePerSecond: 1 / 40,
  chargePerKill: 0.01,
  arrowRainDamagePerWave: 120, // scaled by hpScale-like growth via wave
  arrowRainHits: 3,
} as const;

export type SideId = 0 | 1; // 0 = player (bottom), 1 = rival (top)
export type Phase = 'countdown' | 'banner' | 'wave' | 'ended';

export interface Unit {
  uid: number;
  def: string;
  rank: number;
  cooldown: number;
  facing: number; // radians, for the rotating figure layer
  petrifiedFor: number;
  marked: boolean; // Petrify telegraph target
}

export interface Mob {
  uid: number;
  def: string;
  hp: number;
  maxHp: number;
  progress: number; // 0..1 along the U-path
  slowFor: number;
  slowFactor: number;
  generation: number; // 0 = spawned by the wave, 1..2 = transferred
}

export interface Projectile {
  uid: number;
  from: number; // tile index
  targetUid: number;
  kind: GuardianDef['projectile'];
  damage: number;
  crit: boolean;
  t: number; // seconds remaining in flight
  t0: number; // total flight time (for rendering)
  unitDef: string;
}

export interface Side {
  id: SideId;
  deck: string[];
  tiles: (Unit | null)[];
  buffTiles: { tile: number; kind: BuffKind; bonus: number; claimed: boolean }[];
  upgrades: Record<string, number>;
  mana: number;
  summons: number;
  hearts: number;
  mobs: Mob[];
  pending: SpawnEvent[]; // this wave's spawns not yet released
  projectiles: Projectile[];
  heroCharge: number;
  stats: { kills: number; merges: number; damageBy: Record<string, number> };
}

export type MatchEvent =
  | { type: 'summon'; side: SideId; tile: number; unit: Unit }
  | { type: 'merge'; side: SideId; from: number; to: number; unit: Unit }
  | { type: 'upgrade'; side: SideId; def: string; level: number }
  | { type: 'shoot'; side: SideId; projectile: Projectile }
  | { type: 'hit'; side: SideId; mobUid: number; damage: number; crit: boolean; kind: GuardianDef['projectile'] }
  | { type: 'kill'; side: SideId; mob: Mob; mana: number }
  | { type: 'transfer'; from: SideId; mob: Mob }
  | { type: 'leak'; side: SideId; mob: Mob; hearts: number }
  | { type: 'waveStart'; wave: number; boss: boolean }
  | { type: 'petrifyMark'; side: SideId; tiles: number[] }
  | { type: 'petrify'; side: SideId; tiles: number[] }
  | { type: 'hero'; side: SideId }
  | { type: 'buffClaim'; side: SideId; tile: number; kind: BuffKind }
  | { type: 'end'; winner: SideId };

export type ActionResult = { ok: true } | { ok: false; reason: 'notEnoughMana' | 'boardFull' | 'invalid' | 'maxLevel' | 'notReady' | 'ended' };

export interface MatchOptions {
  seed: number;
  decks: [string[], string[]];
  /** Meta card levels (collection), +10% damage per level above 1. */
  cardLevels?: [Record<string, number>, Record<string, number>];
  /** Solo (tutorial): only side 0 fights, crystal with 10 HP, no kill-transfer. */
  solo?: boolean;
  /** Co-Op: both sides defend together with shared team hearts, no kill-transfer, endless waves. */
  coop?: boolean;
  /** Talent multipliers per side and guardian id (see talents.ts). */
  talents?: [Record<string, TalentMods>, Record<string, TalentMods>];
}

export const SOLO_CRYSTAL_HP = 10;
export const COOP_TEAM_HEARTS = 5;
export const CARD_LEVEL_STEP = 0.1;

export class Match {
  readonly rng: Rng;
  sides: [Side, Side];
  phase: Phase = 'countdown';
  phaseTimer = COUNTDOWN_S;
  wave = 0;
  waveClock = 0;
  bossCastClock = 0;
  nextMarkAt: number = PETRIFY.firstCastS;
  bossTelegraph: { castAt: number } | null = null;
  time = 0;
  winner: SideId | null = null;
  events: MatchEvent[] = [];
  private nextUid = 1;
  readonly solo: boolean;
  readonly coop: boolean;
  readonly cardLevels: [Record<string, number>, Record<string, number>];
  readonly talents: [Record<string, TalentMods>, Record<string, TalentMods>];

  constructor(opts: MatchOptions) {
    this.rng = new Rng(opts.seed);
    this.solo = !!opts.solo;
    this.coop = !!opts.coop && !this.solo;
    this.cardLevels = opts.cardLevels ?? [{}, {}];
    this.talents = opts.talents ?? [{}, {}];
    this.sides = [this.makeSide(0, opts.decks[0]), this.makeSide(1, opts.decks[1])];
    if (this.solo) this.sides[0].hearts = SOLO_CRYSTAL_HP;
    if (this.coop) for (const sd of this.sides) sd.hearts = COOP_TEAM_HEARTS;
  }

  /** Hold the countdown (tutorial steps) until released. */
  holdCountdown = false;

  private makeSide(id: SideId, deck: string[]): Side {
    if (deck.length !== 5 || deck.some((d) => !GUARDIAN_BY_ID[d])) throw new Error('Deck must be 5 known guardians');
    const free = [...Array(TILES).keys()];
    const buffTiles = BUFF_TILES.kinds.slice(0, BUFF_TILES.count).map((k) => {
      const tile = free.splice(this.rng.int(free.length), 1)[0];
      return { tile, kind: k.kind as BuffKind, bonus: k.bonus, claimed: false };
    });
    return {
      id, deck: [...deck], tiles: Array(TILES).fill(null), buffTiles,
      upgrades: Object.fromEntries(deck.map((d) => [d, 1])), mana: START_MANA, summons: 0,
      hearts: START_HEARTS, mobs: [], pending: [], projectiles: [], heroCharge: 0,
      stats: { kills: 0, merges: 0, damageBy: Object.fromEntries(deck.map((d) => [d, 0])) },
    };
  }

  private uid(): number {
    return this.nextUid++;
  }

  // ---------- Player/AI actions ----------

  summonCost(side: SideId): number {
    return summonCost(this.sides[side].summons);
  }

  canAct(): boolean {
    return this.phase !== 'ended';
  }

  /** Summon a random deck guardian onto a random free tile. Allowed during countdown. */
  summon(sideId: SideId): ActionResult {
    if (!this.canAct()) return { ok: false, reason: 'ended' };
    const s = this.sides[sideId];
    const free = s.tiles.flatMap((t, i) => (t ? [] : [i]));
    if (!free.length) return { ok: false, reason: 'boardFull' };
    const cost = summonCost(s.summons);
    if (s.mana < cost) return { ok: false, reason: 'notEnoughMana' };
    s.mana -= cost;
    s.summons++;
    const tile = this.rng.pick(free);
    const unit = this.newUnit(this.rng.pick(s.deck), 1);
    s.tiles[tile] = unit;
    this.events.push({ type: 'summon', side: sideId, tile, unit });
    this.claimBuff(s, tile);
    return { ok: true };
  }

  canMerge(sideId: SideId, from: number, to: number): boolean {
    const s = this.sides[sideId];
    const a = s.tiles[from];
    const b = s.tiles[to];
    return !!a && !!b && from !== to && a.def === b.def && a.rank === b.rank && a.rank < MAX_RANK
      && a.petrifiedFor <= 0 && b.petrifiedFor <= 0;
  }

  /** Valid partner tiles for a lifted unit (for the outline pulse). */
  mergePartners(sideId: SideId, from: number): number[] {
    return [...Array(TILES).keys()].filter((t) => this.canMerge(sideId, from, t));
  }

  /** Drag/tap-tap merge: two identical same-rank guardians → random deck guardian one rank higher on `to`. */
  merge(sideId: SideId, from: number, to: number): ActionResult {
    if (!this.canAct()) return { ok: false, reason: 'ended' };
    if (!this.canMerge(sideId, from, to)) return { ok: false, reason: 'invalid' };
    const s = this.sides[sideId];
    const rank = s.tiles[to]!.rank + 1;
    s.tiles[from] = null;
    const unit = this.newUnit(this.rng.pick(s.deck), rank);
    s.tiles[to] = unit;
    s.stats.merges++;
    this.events.push({ type: 'merge', side: sideId, from, to, unit });
    this.claimBuff(s, to);
    return { ok: true };
  }

  upgrade(sideId: SideId, def: string): ActionResult {
    if (!this.canAct()) return { ok: false, reason: 'ended' };
    const s = this.sides[sideId];
    if (!(def in s.upgrades)) return { ok: false, reason: 'invalid' };
    const cost = upgradeCost(s.upgrades[def]);
    if (cost === null) return { ok: false, reason: 'maxLevel' };
    if (s.mana < cost) return { ok: false, reason: 'notEnoughMana' };
    s.mana -= cost;
    s.upgrades[def]++;
    this.events.push({ type: 'upgrade', side: sideId, def, level: s.upgrades[def] });
    return { ok: true };
  }

  /** Hero: when fully charged, arrow rain on your own arena's mobs. */
  useHero(sideId: SideId): ActionResult {
    if (!this.canAct()) return { ok: false, reason: 'ended' };
    const s = this.sides[sideId];
    if (s.heroCharge < 1) return { ok: false, reason: 'notReady' };
    s.heroCharge = 0;
    const dmg = HERO.arrowRainDamagePerWave * Math.max(1, this.wave);
    for (let i = 0; i < HERO.arrowRainHits; i++) {
      for (const m of [...s.mobs]) this.damageMob(s, m, dmg, false, 'arrow', null);
    }
    this.events.push({ type: 'hero', side: sideId });
    return { ok: true };
  }

  private newUnit(def: string, rank: number): Unit {
    return { uid: this.uid(), def, rank, cooldown: 0.3, facing: -Math.PI / 2, petrifiedFor: 0, marked: false };
  }

  private claimBuff(s: Side, tile: number): void {
    const b = s.buffTiles.find((x) => x.tile === tile && !x.claimed);
    if (!b) return;
    b.claimed = true;
    this.events.push({ type: 'buffClaim', side: s.id, tile, kind: b.kind });
  }

  private buffBonus(s: Side, kind: BuffKind): number {
    return s.buffTiles.filter((b) => b.claimed && b.kind === kind).reduce((a, b) => a + b.bonus, 0);
  }

  // ---------- Simulation ----------

  /** Advance the match by dt seconds (caller applies 1×/2× speed by scaling dt). */
  step(dt: number): MatchEvent[] {
    // events queued by player actions since the last step are delivered with this tick
    if (this.phase === 'ended') return this.flush();
    this.time += dt;

    if (this.phase === 'countdown' || this.phase === 'banner') {
      if (!(this.phase === 'countdown' && this.holdCountdown)) this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) this.startWave(this.wave + 1);
    } else if (this.phase === 'wave') {
      this.waveClock += dt;
      for (const s of this.sides) this.releaseSpawns(s);
      if (isBossWave(this.wave)) this.tickBoss(dt);
    }

    for (const s of this.sides) {
      s.heroCharge = Math.min(1, s.heroCharge + HERO.chargePerSecond * dt);
      this.tickMobs(s, dt);
      this.tickUnits(s, dt);
      this.tickProjectiles(s, dt);
    }

    this.checkEnd();
    if (this.phase === 'wave' && this.bothClear()) {
      this.phase = 'banner';
      this.phaseTimer = WAVE_BANNER_S;
      this.bossTelegraph = null;
      for (const s of this.sides) for (const u of s.tiles) if (u) u.marked = false;
    }
    return this.flush();
  }

  private flush(): MatchEvent[] {
    const out = this.events;
    this.events = [];
    return out;
  }

  /** Next wave only starts when both arenas are clear (including transferred mobs). */
  bothClear(): boolean {
    return this.sides.every((s) => s.mobs.length === 0 && s.pending.length === 0);
  }

  private startWave(n: number): void {
    this.wave = n;
    this.phase = 'wave';
    this.waveClock = 0;
    this.bossCastClock = 0;
    this.nextMarkAt = PETRIFY.firstCastS;
    for (const s of this.sides) s.pending = this.solo && s.id === 1 ? [] : waveSchedule(n).map((e) => ({ ...e }));
    this.events.push({ type: 'waveStart', wave: n, boss: isBossWave(n) });
  }

  private releaseSpawns(s: Side): void {
    while (s.pending.length && s.pending[0].atS <= this.waveClock) {
      const e = s.pending.shift()!;
      s.mobs.push({ uid: this.uid(), def: e.enemy, hp: e.hp, maxHp: e.hp, progress: 0, slowFor: 0, slowFactor: 1, generation: 0 });
    }
  }

  private tickBoss(dt: number): void {
    const bossAlive = this.sides.some((s) => s.mobs.some((m) => ENEMIES[m.def].boss));
    if (!bossAlive) return;
    this.bossCastClock += dt;
    if (!this.bossTelegraph && this.bossCastClock >= this.nextMarkAt) {
      this.bossTelegraph = { castAt: this.bossCastClock + PETRIFY.telegraphS };
      for (const s of this.sides) {
        const occupied = s.tiles.flatMap((u, i) => (u && u.petrifiedFor <= 0 ? [i] : []));
        const marked: number[] = [];
        while (marked.length < PETRIFY.targets && occupied.length) marked.push(occupied.splice(this.rng.int(occupied.length), 1)[0]);
        for (const i of marked) s.tiles[i]!.marked = true;
        this.events.push({ type: 'petrifyMark', side: s.id, tiles: marked });
      }
    } else if (this.bossTelegraph && this.bossCastClock >= this.bossTelegraph.castAt) {
      for (const s of this.sides) {
        // Marks travel with the unit object: merging a marked unit away replaces it with an unmarked one.
        const hit = s.tiles.flatMap((u, i) => (u && u.marked ? [i] : []));
        for (const i of hit) {
          s.tiles[i]!.marked = false;
          s.tiles[i]!.petrifiedFor = PETRIFY.durationS;
        }
        this.events.push({ type: 'petrify', side: s.id, tiles: hit });
      }
      this.bossTelegraph = null;
      this.nextMarkAt = this.bossCastClock + PETRIFY.intervalS - PETRIFY.telegraphS;
    }
  }

  private tickMobs(s: Side, dt: number): void {
    for (const m of [...s.mobs]) {
      const def = ENEMIES[m.def];
      if (m.slowFor > 0) m.slowFor -= dt;
      const factor = m.slowFor > 0 ? m.slowFactor : 1;
      m.progress += def.speed * factor * dt;
      if (m.progress >= 1) {
        s.mobs.splice(s.mobs.indexOf(m), 1);
        s.hearts = Math.max(0, s.hearts - def.leak);
        if (this.coop) for (const o of this.sides) o.hearts = s.hearts;
        this.events.push({ type: 'leak', side: s.id, mob: m, hearts: s.hearts });
      }
    }
  }

  /** Furthest-progressed mob first. No maximum range. */
  target(s: Side): Mob | null {
    let best: Mob | null = null;
    for (const m of s.mobs) if (!best || m.progress > best.progress) best = m;
    return best;
  }

  unitDamage(s: Side, u: Unit): number {
    const def = GUARDIAN_BY_ID[u.def];
    const meta = 1 + CARD_LEVEL_STEP * ((this.cardLevels[s.id][u.def] ?? 1) - 1);
    return def.damage * meta * this.mods(s, u.def).damage * upgradeMultiplier(s.upgrades[u.def]) * (1 + this.buffBonus(s, 'damage'));
  }

  unitInterval(s: Side, u: Unit): number {
    const def = GUARDIAN_BY_ID[u.def];
    return def.attackIntervalS / u.rank / this.mods(s, u.def).speed / (1 + this.buffBonus(s, 'attackSpeed'));
  }

  mods(s: Side, def: string): TalentMods {
    return this.talents[s.id][def] ?? NO_MODS;
  }

  private tickUnits(s: Side, dt: number): void {
    const target = this.target(s);
    s.tiles.forEach((u, tile) => {
      if (!u) return;
      if (u.petrifiedFor > 0) {
        u.petrifiedFor -= dt;
        return;
      }
      u.cooldown -= dt;
      if (!target || u.cooldown > 0) return;
      const def = GUARDIAN_BY_ID[u.def];
      u.cooldown = this.unitInterval(s, u);
      let dmg = this.unitDamage(s, u);
      let crit = false;
      if (def.ability.kind === 'crit' && this.rng.chance(def.ability.chance * this.mods(s, u.def).ability)) {
        dmg *= def.ability.multiplier;
        crit = true;
      }
      const p: Projectile = {
        uid: this.uid(), from: tile, targetUid: target.uid, kind: def.projectile, damage: dmg, crit,
        t: 0.35 / def.projectileSpeed, t0: 0.35 / def.projectileSpeed, unitDef: u.def,
      };
      s.projectiles.push(p);
      this.events.push({ type: 'shoot', side: s.id, projectile: p });
    });
  }

  private tickProjectiles(s: Side, dt: number): void {
    for (const p of [...s.projectiles]) {
      p.t -= dt;
      if (p.t > 0) continue;
      s.projectiles.splice(s.projectiles.indexOf(p), 1);
      const target = s.mobs.find((m) => m.uid === p.targetUid) ?? this.target(s);
      if (!target) continue;
      const def = GUARDIAN_BY_ID[p.unitDef];
      const ab = def.ability;
      const ap = this.mods(s, p.unitDef).ability;
      let dmg = p.damage;
      if (ab.kind === 'heavy' && ENEMIES[target.def].tank) dmg *= 1 + ab.bonusVsTank * ap;
      this.damageMob(s, target, dmg, p.crit, p.kind, p.unitDef);
      if (ab.kind === 'slow') {
        target.slowFor = ab.durationS * ap;
        target.slowFactor = ab.factor;
      } else if (ab.kind === 'splash') {
        for (const m of [...s.mobs]) {
          if (m !== target && Math.abs(m.progress - target.progress) <= ab.radius) this.damageMob(s, m, dmg * Math.min(1, ab.fraction * ap), false, p.kind, p.unitDef);
        }
      } else if (ab.kind === 'chain') {
        let d = dmg;
        const hitSet = new Set([target.uid]);
        let last = target;
        const jumps = ab.jumps + (ap >= 1.5 ? 1 : 0);
        const falloff = Math.min(0.95, ab.falloff * (ap >= 1.5 ? 1 : ap));
        for (let j = 0; j < jumps; j++) {
          const next = s.mobs.filter((m) => !hitSet.has(m.uid)).sort((a, b) => Math.abs(a.progress - last.progress) - Math.abs(b.progress - last.progress))[0];
          if (!next) break;
          d *= falloff;
          hitSet.add(next.uid);
          this.damageMob(s, next, d, false, p.kind, p.unitDef);
          last = next;
        }
      }
    }
  }

  private damageMob(s: Side, m: Mob, dmg: number, crit: boolean, kind: GuardianDef['projectile'], by: string | null): void {
    if (!s.mobs.includes(m)) return;
    const dealt = Math.min(m.hp, dmg);
    m.hp -= dmg;
    if (by) s.stats.damageBy[by] = (s.stats.damageBy[by] ?? 0) + dealt;
    this.events.push({ type: 'hit', side: s.id, mobUid: m.uid, damage: Math.round(dmg), crit, kind });
    if (m.hp > 0) return;
    s.mobs.splice(s.mobs.indexOf(m), 1);
    const def = ENEMIES[m.def];
    s.mana += def.manaOnKill;
    s.stats.kills++;
    s.heroCharge = Math.min(1, s.heroCharge + HERO.chargePerKill);
    this.events.push({ type: 'kill', side: s.id, mob: m, mana: def.manaOnKill });
    // Kill-transfer: flies across the river, +30% HP, generation cap 2, bosses never transfer.
    if (!this.solo && !this.coop && !def.boss && m.generation < TRANSFER_GENERATION_CAP) {
      const other = this.sides[s.id === 0 ? 1 : 0];
      const hp = Math.round(m.maxHp * (1 + TRANSFER_HP_BONUS));
      const t: Mob = { uid: this.uid(), def: m.def, hp, maxHp: hp, progress: 0, slowFor: 0, slowFactor: 1, generation: m.generation + 1 };
      other.mobs.push(t);
      this.events.push({ type: 'transfer', from: s.id, mob: t });
    }
  }

  private checkEnd(): void {
    const [a, b] = this.sides;
    if (this.solo || this.coop) {
      if (a.hearts > 0) return;
      this.winner = 1;
      this.phase = 'ended';
      this.events.push({ type: 'end', winner: 1 });
      return;
    }
    if (a.hearts > 0 && b.hearts > 0) return;
    // OPEN QUESTION (not in spec): both reach 0 in the same step. Provisional: the player wins the tie.
    this.winner = a.hearts > 0 ? 0 : b.hearts > 0 ? 1 : 0;
    this.phase = 'ended';
    this.events.push({ type: 'end', winner: this.winner });
  }
}

export { MAX_UPGRADE_LEVEL };
