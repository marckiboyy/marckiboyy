import { talentMods } from '../src/game/talents';
import { describe, expect, it } from 'vitest';
import { Match, TILES, COUNTDOWN_S, type Unit } from '../src/game/state';
import { RivalAi } from '../src/game/ai';
import { summonCost, upgradeCost, START_MANA, MAX_UPGRADE_LEVEL } from '../src/game/economy';
import { isBossWave, waveSchedule } from '../src/game/waves';
import { ENEMIES, PETRIFY } from '../src/game/enemies';
import { GUARDIANS } from '../src/game/units';

const DECK = GUARDIANS.map((g) => g.id);
const newMatch = (seed = 1) => new Match({ seed, decks: [DECK, DECK] });
const unit = (_m: Match, def: string, rank: number): Unit => ({
  uid: 9000 + Math.floor(Math.random() * 1e6), def, rank, cooldown: 0, facing: 0, petrifiedFor: 0, marked: false,
});
function run(m: Match, seconds: number, dt = 1 / 30) {
  for (let t = 0; t < seconds && m.phase !== 'ended'; t += dt) m.step(dt);
}

describe('economy', () => {
  it('starts at 100 mana; first summon 10, then +10 each', () => {
    expect(START_MANA).toBe(100);
    expect([0, 1, 2, 3].map(summonCost)).toEqual([10, 20, 30, 40]);
  });
  it('upgrades cost 100/200/400/800 and stop at MAX', () => {
    expect([1, 2, 3, 4].map(upgradeCost)).toEqual([100, 200, 400, 800]);
    expect(upgradeCost(MAX_UPGRADE_LEVEL)).toBeNull();
  });
});

describe('summon', () => {
  it('spends mana on the ladder and places a deck guardian at rank 1', () => {
    const m = newMatch();
    expect(m.summon(0)).toEqual({ ok: true });
    expect(m.summon(0)).toEqual({ ok: true });
    const s = m.sides[0];
    expect(s.mana).toBe(100 - 10 - 20);
    const units = s.tiles.filter(Boolean) as Unit[];
    expect(units).toHaveLength(2);
    expect(units.every((u) => u.rank === 1 && DECK.includes(u.def))).toBe(true);
  });
  it('is allowed during the countdown', () => {
    const m = newMatch();
    expect(m.phase).toBe('countdown');
    expect(m.summon(0).ok).toBe(true);
  });
  it('refuses when unaffordable or the board is full', () => {
    const m = newMatch();
    m.sides[0].mana = 5;
    expect(m.summon(0)).toEqual({ ok: false, reason: 'notEnoughMana' });
    m.sides[0].mana = 1e9;
    for (let i = 0; i < TILES; i++) m.summon(0);
    expect(m.summon(0)).toEqual({ ok: false, reason: 'boardFull' });
  });
});

describe('merge', () => {
  it('merges identical same-rank guardians into a deck guardian one rank higher', () => {
    const m = newMatch();
    const s = m.sides[0];
    s.tiles[0] = unit(m, 'archer', 2);
    s.tiles[1] = unit(m, 'archer', 2);
    expect(m.mergePartners(0, 0)).toEqual([1]);
    expect(m.merge(0, 0, 1).ok).toBe(true);
    expect(s.tiles[0]).toBeNull();
    expect(s.tiles[1]!.rank).toBe(3);
    expect(DECK).toContain(s.tiles[1]!.def);
  });
  it('rejects different types, different ranks and rank 7', () => {
    const m = newMatch();
    const s = m.sides[0];
    s.tiles[0] = unit(m, 'archer', 1);
    s.tiles[1] = unit(m, 'ember-mage', 1);
    s.tiles[2] = unit(m, 'archer', 2);
    s.tiles[3] = unit(m, 'frost-sprite', 7);
    s.tiles[4] = unit(m, 'frost-sprite', 7);
    expect(m.merge(0, 0, 1).ok).toBe(false);
    expect(m.merge(0, 0, 2).ok).toBe(false);
    expect(m.merge(0, 3, 4).ok).toBe(false);
  });
});

describe('combat', () => {
  it('rank divides the attack interval (DPS ≈ ×rank)', () => {
    const m = newMatch();
    const s = m.sides[0];
    const r1 = m.unitInterval(s, unit(m, 'archer', 1));
    const r4 = m.unitInterval(s, unit(m, 'archer', 4));
    expect(r1 / r4).toBeCloseTo(4);
  });
  it('targets the furthest-progressed mob', () => {
    const m = newMatch();
    const s = m.sides[0];
    s.mobs.push({ uid: 1, def: 'slime', hp: 10, maxHp: 10, progress: 0.2, slowFor: 0, slowFactor: 1, generation: 0 });
    s.mobs.push({ uid: 2, def: 'slime', hp: 10, maxHp: 10, progress: 0.7, slowFor: 0, slowFactor: 1, generation: 0 });
    expect(m.target(s)!.uid).toBe(2);
  });
  it('upgrade adds +15% damage per level', () => {
    const m = newMatch();
    const s = m.sides[0];
    s.buffTiles = [];
    const u = unit(m, 'archer', 1);
    const before = m.unitDamage(s, u);
    expect(m.upgrade(0, 'archer').ok).toBe(true);
    expect(m.unitDamage(s, u) / before).toBeCloseTo(1.15);
  });
});

describe('waves, hearts, transfer', () => {
  it('starts wave 1 automatically after the countdown', () => {
    const m = newMatch();
    run(m, COUNTDOWN_S + 0.1);
    expect(m.wave).toBe(1);
    expect(m.phase).toBe('wave');
  });
  it('boss every 5th wave', () => {
    expect([1, 4, 5, 10].map(isBossWave)).toEqual([false, false, true, true]);
    expect(waveSchedule(5).some((e) => ENEMIES[e.enemy].boss)).toBe(true);
  });
  it('waits for BOTH arenas to be clear before the next wave', () => {
    const m = newMatch();
    run(m, COUNTDOWN_S + 0.05);
    m.sides[0].pending = [];
    m.sides[0].mobs = [];
    m.sides[1].pending = [];
    m.sides[1].mobs = [{ uid: 77, def: 'slime', hp: 1e9, maxHp: 1e9, progress: 0, slowFor: 0, slowFactor: 1, generation: 0 }];
    m.step(0.05);
    expect(m.phase).toBe('wave');
    m.sides[1].mobs = [];
    m.step(0.05);
    expect(m.phase).toBe('banner');
  });
  it('leaks cost 1 heart (normal) and 2 (tank/boss)', () => {
    const m = newMatch();
    run(m, COUNTDOWN_S + 0.05);
    const s = m.sides[0];
    s.mobs = [
      { uid: 1, def: 'slime', hp: 1e9, maxHp: 1e9, progress: 0.999, slowFor: 0, slowFactor: 1, generation: 0 },
      { uid: 2, def: 'brute', hp: 1e9, maxHp: 1e9, progress: 0.999, slowFor: 0, slowFactor: 1, generation: 0 },
    ];
    m.step(0.1);
    expect(s.hearts).toBe(0);
    expect(m.phase).toBe('ended');
    expect(m.winner).toBe(1);
  });
  it('kills transfer to the opponent at +30% HP, generation cap 2', () => {
    const m = newMatch(3);
    run(m, COUNTDOWN_S + 0.05);
    for (const s of m.sides) { s.pending = []; s.mobs = []; }
    const [a, b] = m.sides;
    a.tiles[0] = unit(m, 'stone-golem', 7);
    a.mobs.push({ uid: 5, def: 'slime', hp: 10, maxHp: 100, progress: 0.5, slowFor: 0, slowFactor: 1, generation: 0 });
    run(m, 1);
    const t = b.mobs.find((x) => x.generation === 1)!;
    expect(t).toBeTruthy();
    expect(t.maxHp).toBe(130);
    // a generation-2 kill must not transfer again
    b.mobs = [];
    a.mobs = [{ uid: 6, def: 'slime', hp: 1, maxHp: 100, progress: 0.5, slowFor: 0, slowFactor: 1, generation: 2 }];
    run(m, 1);
    expect(b.mobs).toHaveLength(0);
  });
});

describe('boss petrify', () => {
  it('petrifies marked guardians unless merged away before the cast', () => {
    const m = newMatch(11);
    m.wave = 4;
    m.phase = 'banner';
    m.phaseTimer = 0.01;
    m.step(0.02); // starts wave 5 (boss)
    expect(m.wave).toBe(5);
    const s = m.sides[0];
    m.sides[1].tiles.fill(null);
    s.tiles.fill(null);
    for (let i = 0; i < 6; i++) s.tiles[i] = unit(m, 'archer', 1);
    // release the boss immediately so the timer runs
    for (const side of m.sides) side.mobs.push({ uid: 999 + side.id, def: 'gloomhorn', hp: 1e12, maxHp: 1e12, progress: 0, slowFor: 0, slowFactor: 1, generation: 0 });
    run(m, PETRIFY.firstCastS + 0.05);
    const marked = s.tiles.flatMap((u, i) => (u?.marked ? [i] : []));
    expect(marked.length).toBe(PETRIFY.targets);
    // merge one marked unit away (into a non-marked partner)
    const partner = s.tiles.findIndex((u) => u && !u.marked);
    expect(m.merge(0, marked[0], partner).ok).toBe(true);
    run(m, PETRIFY.telegraphS + 0.05);
    const petrified = s.tiles.filter((u) => u && u.petrifiedFor > 0).length;
    expect(petrified).toBe(PETRIFY.targets - 1);
  });
});

describe('AI', () => {
  it('plays full AI-vs-AI matches to a result within a sensible length', () => {
    const lengths: number[] = [];
    const winners = [0, 0];
    for (let seed = 1; seed <= 12; seed++) {
      const m = new Match({ seed, decks: [DECK, DECK] });
      const ais = [new RivalAi({ side: 0, seed: seed * 7 }), new RivalAi({ side: 1, seed: seed * 13 })];
      const dt = 1 / 20;
      while (m.phase !== 'ended' && m.time < 900) {
        for (const ai of ais) ai.update(m, dt);
        m.step(dt);
      }
      expect(m.phase).toBe('ended');
      lengths.push(m.time);
      winners[m.winner!]++;
    }
    const avg = lengths.reduce((a, b) => a + b, 0) / lengths.length;
    // Report for tuning; symmetric AIs should split results
    console.log(`AI vs AI: avg ${avg.toFixed(0)}s, min ${Math.min(...lengths).toFixed(0)}s, max ${Math.max(...lengths).toFixed(0)}s, wins ${winners}`);
    expect(winners[0]).toBeGreaterThan(0);
    expect(winners[1]).toBeGreaterThan(0);
  });
  it('is deterministic for the same seed', () => {
    const play = () => {
      const m = new Match({ seed: 42, decks: [DECK, DECK] });
      const ai = new RivalAi({ side: 1, seed: 5 });
      for (let i = 0; i < 600; i++) { ai.update(m, 0.05); m.step(0.05); }
      return JSON.stringify([m.sides[1].mana, m.sides[1].tiles.map((u) => u && [u.def, u.rank]), m.wave]);
    };
    expect(play()).toBe(play());
  });
});

describe('events', () => {
  it('delivers action events (summon, upgrade) with the next step', () => {
    const m = newMatch(3);
    m.summon(0);
    m.sides[0].mana += 500;
    m.upgrade(0, DECK[0]);
    const types = m.step(0.016).map((e) => e.type);
    expect(types).toContain('summon');
    expect(types).toContain('upgrade');
    expect(m.step(0.016).map((e) => e.type)).not.toContain('summon');
  });
});

describe('talents', () => {
  it('only applies tiers the card level has reached', () => {
    expect(talentMods('archer', [1], 3).speed).toBe(1);
    expect(talentMods('archer', [1], 4).speed).toBeCloseTo(1.1);
    expect(talentMods('archer', [0, 0, 0], 10).damage).toBeCloseTo(1.12 * 1.2);
  });

  it('scales unit damage and interval inside a match', () => {
    const base = new Match({ seed: 1, decks: [DECK, DECK] });
    const buffed = new Match({ seed: 1, decks: [DECK, DECK], talents: [{ archer: { damage: 1.2, speed: 1.1, ability: 1 } }, {}] });
    const u = { uid: 1, def: 'archer', rank: 1, cooldown: 0, petrifiedFor: 0 } as never;
    expect(buffed.unitDamage(buffed.sides[0], u)).toBeCloseTo(base.unitDamage(base.sides[0], u) * 1.2);
    expect(buffed.unitInterval(buffed.sides[0], u)).toBeCloseTo(base.unitInterval(base.sides[0], u) / 1.1);
  });
});

describe('co-op', () => {
  it('shares team hearts and never transfers kills', () => {
    const m = new Match({ seed: 4, decks: [DECK, DECK], coop: true });
    expect(m.sides[0].hearts).toBe(5);
    let transfers = 0;
    let t = 0;
    while (m.phase !== 'ended' && t < 600) {
      for (const e of m.step(0.1)) if (e.type === 'transfer') transfers++;
      expect(m.sides[0].hearts).toBe(m.sides[1].hearts);
      t += 0.1;
    }
    expect(transfers).toBe(0);
    expect(m.phase).toBe('ended');
    expect(m.winner).toBe(1);
  });
});
