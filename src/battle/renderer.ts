/**
 * PixiJS battlefield renderer. Reads Match state + events; never mutates gameplay.
 * Layers per arena: path → tray/tiles → buff marks → rank shapes → figures → mobs
 * → projectiles → effects → numbers.
 */
import { Application, Assets, Container, Graphics, Sprite, Text, Texture } from 'pixi.js';
import { tokens } from '../tokens';
import { ENEMIES } from '../game/enemies';
import { GUARDIAN_BY_ID } from '../game/units';
import type { Match, MatchEvent, Mob, Projectile, SideId, Unit } from '../game/state';
import { arenaGeom, pointOnPath, tileCenter, type ArenaGeom, type Rect, type Pt } from './geometry';

const C = tokens.color;
const hex = (s: string) => parseInt(s.slice(1), 16);
const MS = tokens.animationMs;

const ENEMY_TEX: Record<string, string> = {
  slime: 'assets/enemies/slime-idle@3x.webp',
  imp: 'assets/enemies/imp-runner-idle@3x.webp',
  brute: 'assets/enemies/brute-idle@3x.webp',
  gloomhorn: 'assets/enemies/gloomhorn-boss-idle@3x.webp',
};
const figTex = (id: string) => `assets/guardians/${id}-figure@3x.webp`;

export async function loadBattleAssets(defs: string[]): Promise<void> {
  const urls = [...new Set([...defs.map(figTex), ...Object.values(ENEMY_TEX)])];
  await Assets.load(urls);
}

const ease = {
  out: (t: number) => 1 - Math.pow(1 - t, 3),
  inOut: (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
};

interface Anim { t: number; dur: number; fn: (k: number) => void; done?: () => void }

interface UnitView {
  uid: number;
  root: Container;
  shape: Graphics;
  fig: Sprite;
  mark: Graphics;
  pips: Graphics;
  base: Pt;
  facing: number;
  lifted: boolean;
  tile: number;
  def: string;
}

interface MobView { root: Container; spr: Sprite; hp: Graphics; flash: number; baseScale: number; lastX: number }

interface Particle { g: Graphics; vx: number; vy: number; life: number; max: number }

interface DmgNum { text: Text; life: number; vy: number }

export class BattleRenderer {
  app!: Application;
  geoms!: [ArenaGeom, ArenaGeom];
  private world = new Container();
  private bg = new Graphics();
  private arenaLayers: { base: Container; shapes: Container; figs: Container; mobs: Container; proj: Container }[] = [];
  private fx = new Container();
  private nums = new Container();
  private units = new Map<number, UnitView>();
  private mobs = new Map<number, MobView>();
  private projs = new Map<number, Graphics>();
  private anims: Anim[] = [];
  private particles: Particle[] = [];
  private dmgNums: DmgNum[] = [];
  private aggregate = new Map<number, { dmg: number; t: number; pos: Pt }>();
  private partnerTiles = new Set<number>();
  private selectedTile: number | null = null;
  private highlight = new Graphics();
  private time = 0;
  manaTarget: () => Pt = () => ({ x: 40, y: 600 });
  readonly maxParticles = tokens.particles.maxAlive;

  async init(host: HTMLElement): Promise<void> {
    this.app = new Application();
    await this.app.init({
      resizeTo: host,
      backgroundAlpha: 0,
      antialias: true,
      resolution: Math.min(window.devicePixelRatio || 1, 2),
      autoDensity: true,
    });
    host.append(this.app.canvas);
    this.app.canvas.style.touchAction = 'none';
    this.app.stage.addChild(this.world);
    this.world.addChild(this.bg);
    for (let i = 0; i < 2; i++) {
      const l = { base: new Container(), shapes: new Container(), figs: new Container(), mobs: new Container(), proj: new Container() };
      this.world.addChild(l.base, l.shapes);
      this.arenaLayers.push(l);
    }
    this.world.addChild(this.highlight);
    for (const l of this.arenaLayers) this.world.addChild(l.figs);
    for (const l of this.arenaLayers) this.world.addChild(l.mobs, l.proj);
    this.world.addChild(this.fx, this.nums);
  }

  /** Recompute geometry from the two arena rectangles and the river strip. */
  layout(rival: Rect, player: Rect, river: Rect, full: { w: number; h: number }): void {
    this.geoms = [arenaGeom(0, player), arenaGeom(1, rival)];
    this.drawBackground(full, river);
    this.geoms.forEach((g, i) => this.drawArena(this.arenaLayers[i].base, g));
    for (const v of this.units.values()) v.root.destroy({ children: true });
    this.units.clear();
  }

  private drawBackground(full: { w: number; h: number }, river: Rect): void {
    const g = this.bg.clear();
    g.rect(0, 0, full.w, full.h).fill(hex(C.grass));
    // soft lighter patches for depth
    for (let i = 0; i < 14; i++) {
      const x = ((i * 97) % 100) / 100 * full.w;
      const y = ((i * 53) % 100) / 100 * full.h;
      g.ellipse(x, y, 60, 26).fill({ color: 0xffffff, alpha: 0.06 });
    }
    // river with banks
    const rh = Math.max(river.h + 18, 30);
    const ry = river.y + river.h / 2 - rh / 2;
    g.rect(0, ry - 5, full.w, rh + 10).fill(0x5a9c3c);
    g.rect(0, ry, full.w, rh).fill(hex(C.river));
    g.rect(0, ry, full.w, 4).fill({ color: 0xffffff, alpha: 0.35 });
    for (let x = 10; x < full.w; x += 46) g.roundRect(x, ry + rh * 0.55, 18, 3, 2).fill({ color: 0xffffff, alpha: 0.4 });
  }

  private drawArena(layer: Container, ag: ArenaGeom): void {
    layer.removeChildren().forEach((c) => c.destroy());
    const g = new Graphics();
    layer.addChild(g);
    const trim = ag.side === 0 ? hex(C.blue.mana) : hex(C.red.danger);
    // dressing: rocks + trees at the arena edges (environment, not character art)
    const r = ag.rect;
    const dress = (x: number, y: number, s: number, tree: boolean) => {
      if (tree) {
        g.ellipse(x, y + s * 0.55, s * 0.55, s * 0.18).fill({ color: 0x000000, alpha: 0.18 });
        g.poly([x, y - s * 0.9, x - s * 0.5, y + s * 0.3, x + s * 0.5, y + s * 0.3]).fill(0x2f8f4e).stroke({ width: 2, color: hex(C.ink) });
        g.poly([x, y - s * 1.2, x - s * 0.38, y - s * 0.2, x + s * 0.38, y - s * 0.2]).fill(0x3fae5e).stroke({ width: 2, color: hex(C.ink) });
      } else {
        g.ellipse(x, y, s * 0.5, s * 0.34).fill(0x9aa0ad).stroke({ width: 2, color: hex(C.ink) });
        g.ellipse(x - s * 0.12, y - s * 0.1, s * 0.18, s * 0.1).fill({ color: 0xffffff, alpha: 0.5 });
      }
    };
    const edgeL = ag.path[0].x - ag.pathW;
    const edgeR = ag.gate.x + ag.pathW;
    if (edgeL - r.x > 14) { dress(r.x + (edgeL - r.x) / 2, r.y + r.h * 0.35, Math.min(26, edgeL - r.x), true); dress(r.x + (edgeL - r.x) / 2, r.y + r.h * 0.8, 16, false); }
    if (r.x + r.w - edgeR > 14) { dress(edgeR + (r.x + r.w - edgeR) / 2, r.y + r.h * 0.6, Math.min(26, r.x + r.w - edgeR), true); }
    // sandy U-path with depth
    const pts = ag.path.flatMap((p) => [p.x, p.y]);
    g.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
    g.stroke({ width: ag.pathW + 6, color: 0xa86f3a, join: 'round', cap: 'round' });
    g.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
    g.stroke({ width: ag.pathW, color: hex(C.sand.path), join: 'round', cap: 'round' });
    // path pebbles
    for (let d = 0.04; d < 1; d += 0.06) {
      const p = pointOnPath(ag, d);
      g.circle(p.x + ((d * 37) % 1 - 0.5) * ag.pathW * 0.5, p.y + ((d * 53) % 1 - 0.5) * ag.pathW * 0.5, 1.6).fill({ color: 0xffffff, alpha: 0.35 });
    }
    // spawn portal + crystal gate
    const sp = ag.spawn;
    g.ellipse(sp.x, sp.y, ag.pathW * 0.75, ag.pathW * 0.45).fill(0x5b2a8c).stroke({ width: 3, color: hex(C.ink) });
    g.ellipse(sp.x, sp.y, ag.pathW * 0.5, ag.pathW * 0.28).fill(hex(C.purple.bright));
    const gt = ag.gate;
    g.roundRect(gt.x - ag.pathW * 0.6, gt.y - ag.pathW * 0.4, ag.pathW * 1.2, ag.pathW * 0.8, 6).fill(0x8a8f9c).stroke({ width: 3, color: hex(C.ink) });
    g.poly([gt.x, gt.y - ag.pathW * 0.55, gt.x - ag.pathW * 0.22, gt.y, gt.x, gt.y + ag.pathW * 0.3, gt.x + ag.pathW * 0.22, gt.y]).fill(trim).stroke({ width: 2, color: hex(C.ink) });
    // stone tray: contact shadow, lip, rim, trim
    const t = ag.tray;
    g.roundRect(t.x + 2, t.y + 8, t.w, t.h, 14).fill({ color: 0x000000, alpha: 0.22 });
    g.roundRect(t.x, t.y + 5, t.w, t.h, 14).fill(0x8f8778);
    g.roundRect(t.x, t.y, t.w, t.h, 14).fill(0xb9b1a0).stroke({ width: 3, color: hex(C.ink) });
    g.roundRect(t.x + 3, t.y + 3, t.w - 6, 5, 3).fill({ color: 0xffffff, alpha: 0.35 });
    // trim banner on the river side
    const ty = ag.side === 0 ? t.y - 4 : t.y + t.h - 4;
    g.roundRect(t.x + t.w / 2 - ag.tile * 0.6, ty, ag.tile * 1.2, 8, 3).fill(trim).stroke({ width: 2, color: hex(C.ink) });
    // checker tiles
    const b = ag.board;
    for (let r2 = 0; r2 < 3; r2++) {
      for (let c = 0; c < 5; c++) {
        const light = (r2 + c) % 2 === 0;
        const x = b.x + c * ag.tile + 2;
        const y = b.y + r2 * ag.tile + 2;
        const s = ag.tile - 4;
        g.roundRect(x, y, s, s, tokens.radius.tile).fill(light ? hex(C.stone.light) : hex(C.stone.mid));
        g.roundRect(x, y + s - 3, s, 3, 2).fill({ color: 0x000000, alpha: 0.08 });
      }
    }
  }

  /** Subtle buff-tile icons (+DMG sword / +SPD chevrons), hidden once claimed. */
  drawBuffs(match: Match): void {
    match.sides.forEach((s, i) => {
      const layer = this.arenaLayers[i].base;
      const old = layer.getChildByLabel('buffs');
      old?.destroy();
      const g = new Graphics();
      g.label = 'buffs';
      for (const b of s.buffTiles) {
        if (b.claimed) continue;
        const p = tileCenter(this.geoms[i], b.tile);
        const r = this.geoms[i].tile * 0.16;
        const color = b.kind === 'damage' ? hex(C.red.danger) : hex(C.blue.mana);
        g.roundRect(p.x - this.geoms[i].tile / 2 + 4, p.y - this.geoms[i].tile / 2 + 4, this.geoms[i].tile - 8, this.geoms[i].tile - 8, 8)
          .stroke({ width: 2, color, alpha: 0.6 });
        if (b.kind === 'damage') {
          g.poly([p.x, p.y - r * 1.4, p.x + r * 0.35, p.y + r * 0.6, p.x - r * 0.35, p.y + r * 0.6]).fill({ color, alpha: 0.55 });
          g.rect(p.x - r * 0.7, p.y + r * 0.55, r * 1.4, r * 0.3).fill({ color, alpha: 0.55 });
        } else {
          for (let k = 0; k < 2; k++) {
            const y = p.y - r * 0.2 + k * r * 0.8;
            g.moveTo(p.x - r, y + r * 0.5).lineTo(p.x, y - r * 0.3).lineTo(p.x + r, y + r * 0.5).stroke({ width: 3, color, alpha: 0.6 });
          }
        }
      }
      layer.addChild(g);
    });
  }

  private drawRankShape(g: Graphics, rank: number, size: number): void {
    const def = tokens.rank[rank - 1];
    const col = hex(def.color);
    const r = size / 2 * 0.86;
    g.clear();
    if (def.glow) g.circle(0, 0, r * 1.05).fill({ color: col, alpha: 0.35 });
    const style = { width: Math.max(2, size * 0.06), color: col };
    const fill = { color: col, alpha: 0.5 };
    switch (def.shape) {
      case 'circle': g.circle(0, 0, r).fill(fill).stroke(style); break;
      case 'triangle': g.poly([0, -r, r * 0.95, r * 0.8, -r * 0.95, r * 0.8]).fill(fill).stroke(style); break;
      case 'square': g.roundRect(-r * 0.85, -r * 0.85, r * 1.7, r * 1.7, 6).fill(fill).stroke(style); break;
      case 'diamond': g.poly([0, -r, r, 0, 0, r, -r, 0]).fill(fill).stroke(style); break;
      case 'pentagon': g.regularPoly(0, 0, r, 5).fill(fill).stroke(style); break;
      case 'hexagon': g.regularPoly(0, 0, r, 6, Math.PI / 6).fill(fill).stroke(style); break;
      default: g.poly([0, -r, r * 0.88, -r * 0.7, r * 0.8, r * 0.2, 0, r, -r * 0.8, r * 0.2, -r * 0.88, -r * 0.7]).fill(fill).stroke(style);
    }
  }

  private makeUnitView(side: SideId, tile: number, u: Unit): UnitView {
    const ag = this.geoms[side];
    const base = tileCenter(ag, tile);
    const root = new Container();
    root.position.set(base.x, base.y);
    const shape = new Graphics();
    this.drawRankShape(shape, u.rank, ag.tile);
    shape.position.set(base.x, base.y);
    this.arenaLayers[side].shapes.addChild(shape);
    const pips = new Graphics();
    const pr = Math.max(2.2, ag.tile * 0.045);
    for (let i = 0; i < u.rank; i++) pips.circle((i - (u.rank - 1) / 2) * pr * 2.4, ag.tile * 0.4, pr).fill(hex(C.gold.light)).stroke({ width: 1, color: hex(C.ink) });
    shape.addChild(pips);
    const fig = new Sprite(Texture.from(figTex(u.def)));
    fig.anchor.set(0.5, 0.55);
    const w = ag.tile * 1.0; // figure 92–110% of tile width
    fig.scale.set(w / fig.texture.width);
    const mark = new Graphics();
    root.addChild(mark, fig);
    this.arenaLayers[side].figs.addChild(root);
    const facing = side === 0 ? -Math.PI / 2 : Math.PI / 2;
    return { uid: u.uid, root, shape, fig, mark, pips, base, facing, lifted: false, tile, def: u.def };
  }

  private removeUnitView(v: UnitView): void {
    v.shape.destroy({ children: true });
    v.root.destroy({ children: true });
    this.units.delete(v.uid);
  }

  // ---------- events ----------
  handleEvents(match: Match, events: MatchEvent[]): void {
    for (const e of events) {
      switch (e.type) {
        case 'summon': {
          this.syncUnits(match);
          const v = this.units.get(e.unit.uid);
          if (v) this.summonAnim(v);
          break;
        }
        case 'merge': {
          const from = [...this.units.values()].find((v) => v.tile === e.from && this.arenaOf(v) === e.side);
          const toPt = tileCenter(this.geoms[e.side], e.to);
          if (from) {
            // glide the consumed unit into its partner, then pop the new one
            const start = { x: from.root.x, y: from.root.y };
            this.units.delete(from.uid);
            this.anim(MS.mergeGlide / 1000, (k) => {
              const t = ease.inOut(k);
              from.root.position.set(start.x + (toPt.x - start.x) * t, start.y + (toPt.y - start.y) * t);
              from.root.alpha = 1 - k * 0.5;
            }, () => { from.shape.destroy({ children: true }); from.root.destroy({ children: true }); });
            from.shape.visible = false;
          }
          this.syncUnits(match);
          const v = this.units.get(e.unit.uid);
          if (v) setTimeout(() => this.mergePop(v), MS.mergeGlide);
          if (v) v.root.scale.set(0.01);
          break;
        }
        case 'hit': this.onHit(e.side, e.mobUid, e.damage, e.crit); break;
        case 'kill': this.onKill(e.side, e.mob); break;
        case 'transfer': this.onTransfer(e.from); break;
        case 'buffClaim': this.drawBuffs(match); this.burst(e.side, tileCenter(this.geoms[e.side], e.tile), e.kind === 'damage' ? hex(C.red.danger) : hex(C.blue.mana), 12); break;
        case 'hero': this.arrowRain(e.side); break;
        case 'petrify': for (const t of e.tiles) this.burst(e.side, tileCenter(this.geoms[e.side], t), 0x9aa0ad, 10); break;
        default:
      }
    }
  }

  private arenaOf(v: UnitView): SideId {
    return this.arenaLayers[0].figs.children.includes(v.root) ? 0 : 1;
  }

  /** Reconcile unit views with board state. */
  syncUnits(match: Match): void {
    const alive = new Set<number>();
    match.sides.forEach((s, side) => {
      s.tiles.forEach((u, tile) => {
        if (!u) return;
        alive.add(u.uid);
        const v = this.units.get(u.uid);
        if (!v) this.units.set(u.uid, this.makeUnitView(side as SideId, tile, u));
        else if (v.def !== u.def) {
          // scripted swaps (tutorial) change a unit's type in place
          v.def = u.def;
          v.fig.texture = Texture.from(figTex(u.def));
        }
      });
    });
    for (const v of [...this.units.values()]) if (!alive.has(v.uid)) this.removeUnitView(v);
  }

  private summonAnim(v: UnitView): void {
    // squash 1.38/0.62 → bounce → settle
    const dur = MS.summonDrop / 1000;
    v.root.y = v.base.y - 30;
    this.anim(dur, (k) => {
      const t = ease.out(k);
      v.root.y = v.base.y - 30 * (1 - t);
      const sq = k < 0.6 ? 1 : 1 + Math.sin(((k - 0.6) / 0.4) * Math.PI) * 0.38;
      v.root.scale.set(sq < 1.01 ? 1 : 1 + (sq - 1), sq < 1.01 ? 1 : 1 - (sq - 1) * 1.0);
    }, () => { v.root.scale.set(1); v.root.y = v.base.y; });
    this.dust(this.arenaOf(v), v.base);
  }

  private mergePop(v: UnitView): void {
    // scale 0.3 → 1.28 → 0.95 → 1.0 + shockwave ring
    const dur = MS.mergePop / 1000;
    this.anim(dur, (k) => {
      const s = k < 0.45 ? 0.3 + (1.28 - 0.3) * ease.out(k / 0.45) : k < 0.75 ? 1.28 - 0.33 * ((k - 0.45) / 0.3) : 0.95 + 0.05 * ((k - 0.75) / 0.25);
      if (!v.root.destroyed) v.root.scale.set(s);
    });
    const ring = new Graphics();
    ring.position.set(v.base.x, v.base.y);
    this.fx.addChild(ring);
    const col = hex(tokens.rank[Math.min(6, v.pips.children.length)]?.color ?? C.gold.light);
    this.anim(0.35, (k) => {
      ring.clear().circle(0, 0, 10 + k * 40).stroke({ width: 4 * (1 - k), color: col || 0xffffff, alpha: 1 - k });
    }, () => ring.destroy());
    this.burst(this.arenaOf(v), v.base, hex(C.gold.light), 10);
  }

  private mobPos(side: SideId, m: Mob): Pt & { dir: number } {
    return pointOnPath(this.geoms[side], m.progress);
  }

  private onHit(side: SideId, mobUid: number, dmg: number, crit: boolean): void {
    const v = this.mobs.get(mobUid);
    if (v) v.flash = MS.hitFlash / 1000;
    const pos = v ? { x: v.root.x, y: v.root.y - v.spr.height * 0.6 } : null;
    if (!pos) return;
    if (crit) {
      this.number(`${dmg}`, pos, true);
      this.star(pos);
    } else {
      const a = this.aggregate.get(mobUid) ?? { dmg: 0, t: 0.38, pos };
      a.dmg += dmg;
      a.pos = pos;
      this.aggregate.set(mobUid, a);
    }
    void side;
  }

  private onKill(side: SideId, m: Mob): void {
    const v = this.mobs.get(m.uid);
    if (!v) return;
    this.mobs.delete(m.uid);
    const start = { x: v.root.x, y: v.root.y };
    // death pop: scale up + fade
    const s0 = v.root.scale.x;
    this.anim(MS.deathPop / 1000, (k) => { v.root.scale.set(s0 * (1 + k * 0.4)); v.root.alpha = 1 - k; }, () => v.root.destroy({ children: true }));
    if (side === 0) this.manaOrbs(start);
  }

  private manaOrbs(from: Pt): void {
    const to = this.manaTarget();
    for (let i = 0; i < 2; i++) {
      const g = new Graphics().circle(0, 0, 4).fill(hex(C.blue.mana)).stroke({ width: 1.5, color: 0xffffff });
      this.fx.addChild(g);
      const ctrl = { x: from.x + (i ? 40 : -40), y: from.y - 60 };
      this.anim(0.5 + i * 0.08, (k) => {
        const t = ease.inOut(k);
        const x = (1 - t) * (1 - t) * from.x + 2 * (1 - t) * t * ctrl.x + t * t * to.x;
        const y = (1 - t) * (1 - t) * from.y + 2 * (1 - t) * t * ctrl.y + t * t * to.y;
        g.position.set(x, y);
      }, () => g.destroy());
    }
  }

  private onTransfer(from: SideId): void {
    const src = this.geoms[from].gate;
    const dst = this.geoms[from === 0 ? 1 : 0].spawn;
    const g = new Graphics().circle(0, 0, 6).fill(hex(C.purple.bright)).stroke({ width: 2, color: hex(C.ink) });
    this.fx.addChild(g);
    const mid = { x: (src.x + dst.x) / 2, y: (src.y + dst.y) / 2 };
    this.anim(0.6, (k) => {
      const t = ease.inOut(k);
      g.position.set(src.x + (dst.x - src.x) * t + Math.sin(t * Math.PI) * 30, src.y + (dst.y - src.y) * t);
      g.scale.set(1 + Math.sin(t * Math.PI) * 0.6);
    }, () => g.destroy());
    void mid;
  }

  private arrowRain(side: SideId): void {
    const ag = this.geoms[side];
    for (let i = 0; i < 18; i++) {
      const p = pointOnPath(ag, i / 18);
      const g = new Graphics().moveTo(0, -16).lineTo(0, 6).stroke({ width: 3, color: hex(C.gold.light) }).poly([-4, 2, 4, 2, 0, 9]).fill(hex(C.gold.main));
      g.rotation = 0.15;
      this.fx.addChild(g);
      const delay = i * 0.02;
      this.anim(0.35 + delay, (k) => {
        const t = Math.max(0, (k * (0.35 + delay) - delay) / 0.35);
        g.position.set(p.x - 30 * (1 - t), p.y - 120 * (1 - t));
        g.alpha = t > 0 ? 1 : 0;
      }, () => { g.destroy(); this.burst(side, p, hex(C.gold.light), 3); });
    }
  }

  // ---------- effects ----------
  private anim(dur: number, fn: (k: number) => void, done?: () => void): void {
    this.anims.push({ t: 0, dur: Math.max(0.001, dur), fn, done });
  }

  private spawnParticle(p: Pt, color: number, speed: number, size: number): void {
    if (this.particles.length >= this.maxParticles) return;
    const g = new Graphics().circle(0, 0, Math.min(size, tokens.particles.maxSizePx / 2)).fill(color);
    g.position.set(p.x, p.y);
    this.fx.addChild(g);
    const a = Math.random() * Math.PI * 2;
    const life = Math.min(tokens.particles.maxLifetimeMs / 1000, 0.35 + Math.random() * 0.25);
    this.particles.push({ g, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed - 20, life, max: life });
  }

  burst(_side: SideId, p: Pt, color: number, n: number): void {
    for (let i = 0; i < n; i++) this.spawnParticle(p, color, 60 + Math.random() * 60, 2 + Math.random() * 3);
  }

  private dust(_side: SideId, p: Pt): void {
    for (let i = 0; i < 6; i++) this.spawnParticle({ x: p.x, y: p.y + 14 }, 0xe8dcc0, 40, 3);
  }

  private star(p: Pt): void {
    const g = new Graphics().star(0, 0, 8, 14, 6).fill(hex(C.gold.light)).stroke({ width: 2, color: hex(C.ink) });
    g.position.set(p.x, p.y);
    this.fx.addChild(g);
    this.anim(0.3, (k) => { g.scale.set(0.5 + k); g.alpha = 1 - k; g.rotation = k; }, () => g.destroy());
  }

  private number(text: string, p: Pt, crit: boolean): void {
    if (this.dmgNums.length > 40) return;
    const fontSize = crit ? 22 : 14;
    const t = new Text({
      text,
      style: { fontFamily: 'Lilita One', fontSize, fill: crit ? hex(C.gold.light) : 0xffffff, stroke: { color: hex(C.ink), width: fontSize * 0.24 } },
    });
    t.anchor.set(0.5);
    t.position.set(p.x + (Math.random() - 0.5) * 10, p.y);
    if (crit) t.scale.set(1.0);
    this.nums.addChild(t);
    this.dmgNums.push({ text: t, life: MS.damageNumber / 1000, vy: -40 });
  }

  // ---------- input helpers ----------
  setPartners(tiles: number[], selected: number | null): void {
    this.partnerTiles = new Set(tiles);
    this.selectedTile = selected;
  }

  liftUnit(tile: number, lifted: boolean): void {
    for (const v of this.units.values()) if (v.tile === tile && this.arenaOf(v) === 0) v.lifted = lifted;
  }

  dragUnitTo(tile: number, p: Pt | null): void {
    for (const v of this.units.values()) {
      if (v.tile !== tile || this.arenaOf(v) !== 0) continue;
      if (p) v.root.position.set(p.x, p.y);
      else v.root.position.set(v.base.x, v.base.y);
    }
  }

  // ---------- per-frame ----------
  update(match: Match, dt: number, realDt: number): void {
    this.time += realDt;
    this.syncUnits(match);
    // animations
    for (const a of [...this.anims]) {
      a.t += realDt;
      const k = Math.min(1, a.t / a.dur);
      a.fn(k);
      if (k >= 1) {
        this.anims.splice(this.anims.indexOf(a), 1);
        a.done?.();
      }
    }
    // units: face target (~10 rad/s shortest arc), lift, petrify marks
    match.sides.forEach((s, side) => {
      const ag = this.geoms[side];
      const target = match.target(s);
      s.tiles.forEach((u, tile) => {
        if (!u) return;
        const v = this.units.get(u.uid);
        if (!v) return;
        v.tile = tile;
        if (target && u.petrifiedFor <= 0) {
          const mp = pointOnPath(ag, target.progress);
          const want = Math.atan2(mp.y - v.base.y, mp.x - v.base.x);
          let d = want - v.facing;
          while (d > Math.PI) d -= Math.PI * 2;
          while (d < -Math.PI) d += Math.PI * 2;
          const step = 10 * realDt;
          v.facing += Math.max(-step, Math.min(step, d));
        }
        const baseFacing = side === 0 ? -Math.PI / 2 : Math.PI / 2;
        v.fig.rotation = v.facing - baseFacing;
        const ls = v.lifted ? 1.18 : 1;
        v.fig.scale.set((ag.tile / v.fig.texture.width) * ls);
        v.fig.tint = u.petrifiedFor > 0 ? 0x8a8a8a : 0xffffff;
        v.mark.clear();
        if (u.marked) {
          const pulse = 0.5 + 0.5 * Math.sin(this.time * 12);
          v.mark.circle(0, 0, ag.tile * 0.46).stroke({ width: 3, color: hex(C.red.danger), alpha: 0.5 + pulse * 0.5 });
        }
        if (u.petrifiedFor > 0) v.mark.roundRect(-ag.tile * 0.42, -ag.tile * 0.42, ag.tile * 0.84, ag.tile * 0.84, 8).fill({ color: 0x6b6f7a, alpha: 0.45 });
        if (side === 0 && (this.partnerTiles.has(tile) || this.selectedTile === tile)) {
          const pulse = 0.5 + 0.5 * Math.sin(this.time * 9);
          v.mark.roundRect(-ag.tile / 2 + 3, -ag.tile / 2 + 3, ag.tile - 6, ag.tile - 6, 8)
            .stroke({ width: 3, color: this.selectedTile === tile ? hex(C.gold.light) : 0xffffff, alpha: 0.5 + pulse * 0.5 });
        }
      });
    });
    // mobs
    const alive = new Set<number>();
    match.sides.forEach((s, side) => {
      const ag = this.geoms[side];
      for (const m of s.mobs) {
        alive.add(m.uid);
        let v = this.mobs.get(m.uid);
        if (!v) {
          const def = ENEMIES[m.def];
          const spr = new Sprite(Texture.from(ENEMY_TEX[m.def]));
          spr.anchor.set(0.5, 0.85);
          const widthFrac = def.boss ? 1.1 : def.tank ? 0.8 : 0.62;
          const baseScale = (ag.pathW * widthFrac * (def.boss ? 1.6 : 1.25)) / spr.texture.width;
          spr.scale.set(baseScale);
          const root = new Container();
          const shadow = new Graphics().ellipse(0, 0, ag.pathW * widthFrac * 0.5, ag.pathW * 0.14).fill({ color: 0x000000, alpha: 0.2 });
          const hp = new Graphics();
          root.addChild(shadow, spr, hp);
          this.arenaLayers[side].mobs.addChild(root);
          v = { root, spr, hp, flash: 0, baseScale, lastX: 0 };
          this.mobs.set(m.uid, v);
          root.alpha = 0;
          const vv = v;
          this.anim(0.2, (k) => (vv.root.alpha = k));
        }
        const p = this.mobPos(side as SideId, m);
        const bob = Math.abs(Math.sin(this.time * 8 + m.uid)) * 2;
        v.root.position.set(p.x, p.y - bob);
        const facingLeft = Math.cos(p.dir) < -0.1;
        v.spr.scale.x = (facingLeft ? -1 : 1) * Math.abs(v.baseScale);
        v.spr.tint = v.flash > 0 ? 0xffd0d0 : m.slowFor > 0 ? 0xa8e6ff : 0xffffff;
        if (v.flash > 0) v.flash -= realDt;
        const w = Math.max(18, v.spr.width * 0.8);
        const hy = -v.spr.height * 0.95 - 4;
        const frac = Math.max(0, m.hp / m.maxHp);
        v.hp.clear().roundRect(-w / 2, hy, w, 5, 2).fill(hex(C.ink)).roundRect(-w / 2 + 1, hy + 1, (w - 2) * frac, 3, 1)
          .fill(m.generation > 0 ? hex(C.purple.bright) : ENEMIES[m.def].boss ? hex(C.red.danger) : 0x7ed957);
      }
    });
    for (const [uid, v] of [...this.mobs]) {
      if (!alive.has(uid)) {
        v.root.destroy({ children: true });
        this.mobs.delete(uid);
      }
    }
    // projectiles
    const live = new Set<number>();
    match.sides.forEach((s, side) => {
      const ag = this.geoms[side];
      for (const p of s.projectiles) {
        live.add(p.uid);
        let g = this.projs.get(p.uid);
        if (!g) {
          g = this.projectileGfx(p);
          this.arenaLayers[side].proj.addChild(g);
          this.projs.set(p.uid, g);
        }
        const from = tileCenter(ag, p.from);
        const target = s.mobs.find((m) => m.uid === p.targetUid);
        const to = target ? pointOnPath(ag, target.progress) : g.position;
        const k = 1 - Math.max(0, p.t) / p.t0;
        const x = from.x + (to.x - from.x) * k;
        const y = from.y + (to.y - 10 - from.y) * k - Math.sin(k * Math.PI) * (p.kind === 'stone' ? 24 : 6);
        if (p.kind === 'lightning') {
          g.clear();
          let lx = from.x, ly = from.y;
          g.moveTo(lx, ly);
          for (let i = 1; i <= 5; i++) {
            const t = i / 5;
            lx = from.x + (to.x - from.x) * t + (i < 5 ? (Math.random() - 0.5) * 12 : 0);
            ly = from.y + (to.y - 10 - from.y) * t + (i < 5 ? (Math.random() - 0.5) * 12 : 0);
            g.lineTo(lx, ly);
          }
          g.stroke({ width: 3, color: 0xfff27a }).stroke({ width: 1.2, color: 0xffffff });
          g.position.set(0, 0);
        } else {
          g.rotation = Math.atan2(to.y - from.y, to.x - from.x);
          g.position.set(x, y);
        }
      }
    });
    for (const [uid, g] of [...this.projs]) {
      if (!live.has(uid)) {
        g.destroy();
        this.projs.delete(uid);
      }
    }
    // particles
    for (const p of [...this.particles]) {
      p.life -= realDt;
      p.vy += 120 * realDt;
      p.g.x += p.vx * realDt;
      p.g.y += p.vy * realDt;
      p.g.alpha = Math.max(0, p.life / p.max);
      if (p.life <= 0) {
        p.g.destroy();
        this.particles.splice(this.particles.indexOf(p), 1);
      }
    }
    // aggregated damage numbers
    for (const [uid, a] of [...this.aggregate]) {
      a.t -= realDt;
      if (a.t <= 0) {
        this.number(String(Math.round(a.dmg)), a.pos, false);
        this.aggregate.delete(uid);
      }
    }
    for (const n of [...this.dmgNums]) {
      n.life -= realDt;
      n.text.y += n.vy * realDt;
      n.text.alpha = Math.min(1, n.life / 0.25);
      if (n.life <= 0) {
        n.text.destroy();
        this.dmgNums.splice(this.dmgNums.indexOf(n), 1);
      }
    }
    void dt;
  }

  private projectileGfx(p: Projectile): Graphics {
    const g = new Graphics();
    const def = GUARDIAN_BY_ID[p.unitDef];
    switch (def.projectile) {
      case 'arrow':
        g.moveTo(-9, 0).lineTo(6, 0).stroke({ width: 2.5, color: 0x8a5a33 }).poly([6, -4, 12, 0, 6, 4]).fill(hex(C.blue.mana)).stroke({ width: 1, color: hex(C.ink) });
        g.moveTo(-14, 0).lineTo(-9, 0).stroke({ width: 4, color: 0xffffff, alpha: 0.35 });
        break;
      case 'fireball':
        g.circle(-6, 0, 4).fill({ color: 0xff8a00, alpha: 0.4 }).circle(0, 0, 6).fill(0xff6a00).circle(1, -1, 3).fill(0xffe27a);
        break;
      case 'iceShard':
        g.poly([-6, 0, 0, -4, 9, 0, 0, 4]).fill(0xbff3ff).stroke({ width: 1.5, color: 0x3aa7d8 });
        break;
      case 'stone':
        g.circle(0, 0, 6).fill(0x8d8f99).stroke({ width: 2, color: hex(C.ink) }).circle(-2, -2, 2).fill({ color: 0xffffff, alpha: 0.4 });
        break;
      default:
        break;
    }
    return g;
  }

  destroy(): void {
    this.app.destroy(true, { children: true });
  }
}
