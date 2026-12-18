/**
 * Procedural, painted-look terrain for the battlefield. Everything static is
 * painted once per layout into one canvas (grass, banks, river bed, dirt paths,
 * stone trays and slabs, light and vignette). Animated pieces (water ripples,
 * trees, clouds, portal swirl) get their own small textures from here and are
 * moved by the renderer.
 *
 * Light comes from the top-left; every raised object casts a soft shadow to the
 * bottom-right and has a lit top-left edge.
 */
import { Rng } from '../game/rng';
import { COLS, ROWS } from '../game/state';
import type { ArenaGeom, Rect } from './geometry';

type Ctx = CanvasRenderingContext2D;

const LIGHT = { x: -0.55, y: -0.85 }; // direction light comes FROM
const SHADOW = { x: 0.35, y: 0.55 }; // shadow offset direction (unit-ish)

function canvas(w: number, h: number): [HTMLCanvasElement, Ctx] {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return [c, c.getContext('2d')!];
}

const rgba = (r: number, g: number, b: number, a = 1) => `rgba(${r | 0},${g | 0},${b | 0},${a})`;
const mix = (a: number[], b: number[], t: number) => a.map((v, i) => v + (b[i] - v) * t);

/** Soft blob (radial gradient) used for colour variation, AO and light. */
function blob(ctx: Ctx, x: number, y: number, r: number, color: string, alpha: number): void {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color.replace('A', String(alpha)));
  g.addColorStop(1, color.replace('A', '0'));
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

function tracePath(ctx: Ctx, ag: ArenaGeom, s: number): void {
  ctx.beginPath();
  ag.path.forEach((p, i) => (i ? ctx.lineTo(p.x * s, p.y * s) : ctx.moveTo(p.x * s, p.y * s)));
}

function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

/** Speckle noise clipped to whatever is already painted (source-atop). */
function speckle(ctx: Ctx, rng: Rng, x: number, y: number, w: number, h: number, density: number, light: string, dark: string, size: number): void {
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  const n = Math.floor(w * h * density);
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = rng.chance(0.5) ? light : dark;
    const r = size * (0.4 + rng.next());
    ctx.globalAlpha = 0.15 + rng.next() * 0.35;
    ctx.beginPath();
    ctx.ellipse(x + rng.next() * w, y + rng.next() * h, r, r * (0.6 + rng.next() * 0.5), rng.next() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** A shaded pebble/rock with contact shadow and a lit top-left. */
function rock(ctx: Ctx, rng: Rng, x: number, y: number, r: number, base = [150, 146, 138]): void {
  ctx.save();
  ctx.fillStyle = rgba(30, 25, 20, 0.28);
  ctx.beginPath();
  ctx.ellipse(x + r * SHADOW.x * 0.8, y + r * SHADOW.y * 0.6, r * 1.05, r * 0.7, 0, 0, Math.PI * 2);
  ctx.fill();
  const rx = r * (0.85 + rng.next() * 0.3), ry = r * (0.6 + rng.next() * 0.25);
  const g = ctx.createRadialGradient(x + LIGHT.x * r * 0.5, y + LIGHT.y * r * 0.5, r * 0.1, x, y, r * 1.2);
  const lit = mix(base, [255, 252, 240], 0.45), dark = mix(base, [40, 35, 45], 0.55);
  g.addColorStop(0, rgba(lit[0], lit[1], lit[2]));
  g.addColorStop(0.55, rgba(base[0], base[1], base[2]));
  g.addColorStop(1, rgba(dark[0], dark[1], dark[2]));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rng.next() * 0.8 - 0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function grassTuft(ctx: Ctx, rng: Rng, x: number, y: number, h: number, light: number[], dark: number[]): void {
  const blades = 3 + rng.int(4);
  for (let i = 0; i < blades; i++) {
    const c = mix(dark, light, rng.next());
    ctx.strokeStyle = rgba(c[0], c[1], c[2], 0.9);
    ctx.lineWidth = Math.max(0.8, h * 0.12);
    const bend = (rng.next() - 0.5) * h * 0.8;
    ctx.beginPath();
    ctx.moveTo(x + (rng.next() - 0.5) * h * 0.4, y);
    ctx.quadraticCurveTo(x + bend * 0.3, y - h * 0.6, x + bend, y - h * (0.7 + rng.next() * 0.5));
    ctx.stroke();
  }
}

/** Painted meadow: colour fields, mown stripes, blades, tufts, flowers. */
function paintGrass(ctx: Ctx, rng: Rng, X: number, Y: number, W: number, H: number, s: number): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(X, Y, W, H);
  ctx.clip();
  ctx.translate(X, Y);
  const g0 = ctx.createLinearGradient(0, 0, W * 0.3, H);
  g0.addColorStop(0, '#79c94f');
  g0.addColorStop(0.5, '#6dbd47');
  g0.addColorStop(1, '#5fae3f');
  ctx.fillStyle = g0;
  ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 70; i++) {
    const r = (40 + rng.next() * 120) * s;
    const dark = rng.chance(0.5);
    blob(ctx, rng.next() * W, rng.next() * H, r, dark ? 'rgba(40,110,40,A)' : 'rgba(170,225,110,A)', dark ? 0.22 : 0.18);
  }
  // mown stripes give the field scale
  ctx.save();
  ctx.globalAlpha = 0.05;
  ctx.fillStyle = '#ffffff';
  for (let x = -H; x < W; x += 44 * s) {
    ctx.beginPath();
    ctx.moveTo(x, 0); ctx.lineTo(x + 22 * s, 0); ctx.lineTo(x + 22 * s + H * 0.35, H); ctx.lineTo(x + H * 0.35, H);
    ctx.fill();
  }
  ctx.restore();
  const bladeN = Math.floor((W * H / (s * s)) / 26);
  for (let i = 0; i < bladeN; i++) {
    const x = rng.next() * W, y = rng.next() * H;
    const light = rng.chance(0.55);
    const c2 = light ? mix([150, 215, 95], [200, 240, 130], rng.next()) : mix([45, 110, 40], [70, 140, 50], rng.next());
    ctx.strokeStyle = rgba(c2[0], c2[1], c2[2], 0.35 + rng.next() * 0.4);
    ctx.lineWidth = (0.6 + rng.next() * 0.7) * s;
    const len = (2 + rng.next() * 4) * s;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rng.next() - 0.5) * len * 0.8, y - len);
    ctx.stroke();
  }
  for (let i = 0; i < (W * H / (s * s)) / 2600; i++) {
    const x = rng.next() * W, y = rng.next() * H;
    grassTuft(ctx, rng, x, y, (5 + rng.next() * 5) * s, [170, 230, 110], [50, 120, 45]);
  }
  // little flowers
  for (let i = 0; i < (W * H / (s * s)) / 3800; i++) {
    const x = rng.next() * W, y = rng.next() * H;
    const col = rng.pick(['#fff6e0', '#ffe27a', '#ffb3c7', '#cfe8ff']);
    for (let k = 0; k < 3 + rng.int(4); k++) {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(x + (rng.next() - 0.5) * 10 * s, y + (rng.next() - 0.5) * 6 * s, (0.9 + rng.next()) * s, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

export interface TerrainOpts {
  w: number;
  h: number;
  res: number;
  river: Rect;
  geoms: ArenaGeom[];
  seed?: number;
}

/** The river band actually painted (banks included), in CSS px. */
export function riverBand(river: Rect): { y: number; h: number } {
  const h = Math.max(river.h + 18, 30);
  return { y: river.y + river.h / 2 - h / 2, h };
}

/** Paint the whole static ground. Returns a canvas at w*res × h*res. */
export function paintGround(o: TerrainOpts): HTMLCanvasElement {
  const s = o.res;
  const W = o.w * s, H = o.h * s;
  const [c, ctx] = canvas(W, H);
  const rng = new Rng(o.seed ?? 1337);

  paintGrass(ctx, rng, 0, 0, W, H, s);

  // ---- river bed and banks (water surface itself is animated in Pixi)
  const band = riverBand(o.river);
  const ry = band.y * s, rh = band.h * s;
  // wet mud banks with a soft edge into the grass
  ctx.save();
  ctx.filter = `blur(${3 * s}px)`;
  ctx.fillStyle = 'rgba(70,55,35,0.55)';
  ctx.fillRect(0, ry - 7 * s, W, rh + 14 * s);
  ctx.restore();
  const bank = ctx.createLinearGradient(0, ry - 6 * s, 0, ry + rh + 6 * s);
  bank.addColorStop(0, '#9b7a4c');
  bank.addColorStop(0.12, '#6f5634');
  bank.addColorStop(0.88, '#6f5634');
  bank.addColorStop(1, '#9b7a4c');
  ctx.fillStyle = bank;
  ctx.fillRect(0, ry - 4 * s, W, rh + 8 * s);
  // water body: deep centre, shallow sandy edges
  const wg = ctx.createLinearGradient(0, ry, 0, ry + rh);
  wg.addColorStop(0, '#5fd3c4');
  wg.addColorStop(0.18, '#2bb0b8');
  wg.addColorStop(0.5, '#16808f');
  wg.addColorStop(0.82, '#2bb0b8');
  wg.addColorStop(1, '#5fd3c4');
  ctx.fillStyle = wg;
  ctx.fillRect(0, ry, W, rh);
  // under-water stones
  ctx.save();
  ctx.globalAlpha = 0.35;
  for (let x = 0; x < W; x += (14 + rng.next() * 30) * s) rock(ctx, rng, x, ry + rh * (0.25 + rng.next() * 0.5), (2 + rng.next() * 4) * s, [70, 120, 120]);
  ctx.restore();
  // inner shadow under the near bank
  const ish = ctx.createLinearGradient(0, ry, 0, ry + 8 * s);
  ish.addColorStop(0, 'rgba(0,40,50,0.45)');
  ish.addColorStop(1, 'rgba(0,40,50,0)');
  ctx.fillStyle = ish;
  ctx.fillRect(0, ry, W, 8 * s);
  // bank stones + reeds
  for (const edge of [ry - 2 * s, ry + rh + 2 * s]) {
    for (let x = rng.next() * 20 * s; x < W; x += (10 + rng.next() * 26) * s) rock(ctx, rng, x, edge + (rng.next() - 0.5) * 4 * s, (2.5 + rng.next() * 4.5) * s);
    for (let x = rng.next() * 60 * s; x < W; x += (40 + rng.next() * 70) * s) grassTuft(ctx, rng, x, edge + (edge < ry ? -1 : 5) * s, (9 + rng.next() * 6) * s, [140, 190, 80], [60, 100, 40]);
  }

  for (const ag of o.geoms) paintArena(ctx, rng, ag, s);

  // ---- global light: warm key from the top-left, cool vignette
  ctx.save();
  ctx.globalCompositeOperation = 'soft-light';
  const key = ctx.createRadialGradient(W * 0.15, H * 0.05, 0, W * 0.15, H * 0.05, Math.max(W, H) * 0.95);
  key.addColorStop(0, 'rgba(255,240,200,0.55)');
  key.addColorStop(1, 'rgba(20,30,60,0.35)');
  ctx.fillStyle = key;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
  const vig = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75);
  vig.addColorStop(0, 'rgba(10,20,40,0)');
  vig.addColorStop(1, 'rgba(10,20,40,0.32)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);
  return c;
}

function paintArena(ctx: Ctx, rng: Rng, ag: ArenaGeom, s: number): void {
  const pw = ag.pathW * s;

  // ---- ambient occlusion: grass darkens near the path and the tray
  ctx.save();
  ctx.filter = `blur(${8 * s}px)`;
  ctx.strokeStyle = 'rgba(30,60,20,0.35)';
  ctx.lineWidth = pw + 22 * s;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  tracePath(ctx, ag, s);
  ctx.stroke();
  ctx.restore();

  // ---- dirt path: worn grass edge → packed dirt → texture → ruts → pebbles
  const [pc, p] = canvas(ctx.canvas.width, ctx.canvas.height);
  p.lineJoin = 'round';
  p.lineCap = 'round';
  p.strokeStyle = '#7f5a33';
  p.lineWidth = pw + 7 * s;
  tracePath(p, ag, s);
  p.stroke();
  p.strokeStyle = '#c2925a';
  p.lineWidth = pw;
  tracePath(p, ag, s);
  p.stroke();
  // centre is lighter (packed by feet), edges darker
  p.strokeStyle = 'rgba(235,200,140,0.55)';
  p.lineWidth = pw * 0.45;
  tracePath(p, ag, s);
  p.stroke();
  const xs = ag.path.map((q) => q.x * s), ys = ag.path.map((q) => q.y * s);
  const bx = Math.min(...xs) - pw, by = Math.min(...ys) - pw, bw = Math.max(...xs) - bx + pw, bh = Math.max(...ys) - by + pw;
  speckle(p, rng, bx, by, bw, bh, 0.012 / s, 'rgb(240,210,160)', 'rgb(110,75,40)', 1.4 * s);
  // two worn ruts
  p.save();
  p.globalCompositeOperation = 'source-atop';
  for (const off of [-0.22, 0.22]) {
    p.strokeStyle = 'rgba(120,80,40,0.22)';
    p.lineWidth = 2.2 * s;
    p.beginPath();
    ag.path.forEach((q, i) => {
      const nx = i < ag.path.length - 1 ? ag.path[i + 1] : ag.path[i - 1];
      const dx = nx.x - q.x, dy = nx.y - q.y, L = Math.hypot(dx, dy) || 1;
      const ox = (-dy / L) * off * pw, oy = (dx / L) * off * pw;
      const x = q.x * s + ox, y = q.y * s + oy;
      i ? p.lineTo(x, y) : p.moveTo(x, y);
    });
    p.stroke();
  }
  p.restore();
  ctx.drawImage(pc, 0, 0);
  // pebbles along the path
  for (let d = 0; d < ag.segLens.length; d++) {
    const a = ag.path[d], b = ag.path[d + 1];
    const n = Math.floor(ag.segLens[d] / 7);
    for (let i = 0; i < n; i++) {
      if (!rng.chance(0.55)) continue;
      const t = rng.next();
      const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1;
      const side = (rng.next() - 0.5) * 0.9 * ag.pathW;
      rock(ctx, rng, (a.x + dx * t - (dy / L) * side) * s, (a.y + dy * t + (dx / L) * side) * s, (0.8 + rng.next() * 1.6) * s, [170, 150, 120]);
    }
  }

  // ---- spawn: scorched ground with purple residue
  const sp = ag.spawn;
  blob(ctx, sp.x * s, sp.y * s, pw * 1.3, 'rgba(40,10,50,A)', 0.55);
  blob(ctx, sp.x * s, sp.y * s, pw * 0.9, 'rgba(155,77,255,A)', 0.25);
  // ---- gate: round stone pad
  const gt = ag.gate;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.35)';
  ctx.shadowBlur = 6 * s;
  ctx.shadowOffsetX = 2 * s;
  ctx.shadowOffsetY = 3 * s;
  const gp = ctx.createRadialGradient(gt.x * s - pw * 0.2, gt.y * s - pw * 0.25, 1, gt.x * s, gt.y * s, pw * 0.75);
  gp.addColorStop(0, '#d9d4c8');
  gp.addColorStop(1, '#8b857a');
  ctx.fillStyle = gp;
  ctx.beginPath();
  ctx.ellipse(gt.x * s, gt.y * s, pw * 0.72, pw * 0.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // ---- stone tray: cast shadow, plinth, bevelled rim, carved texture
  const t = ag.tray;
  const tx = t.x * s, ty = t.y * s, tw = t.w * s, th = t.h * s, tr = 16 * s;
  ctx.save();
  ctx.shadowColor = 'rgba(15,25,10,0.5)';
  ctx.shadowBlur = 14 * s;
  ctx.shadowOffsetX = 5 * s;
  ctx.shadowOffsetY = 9 * s;
  ctx.fillStyle = '#6f6759';
  roundRect(ctx, tx, ty + 6 * s, tw, th, tr);
  ctx.fill();
  ctx.restore();
  // plinth side (visible thickness)
  const side = ctx.createLinearGradient(0, ty + th - 4 * s, 0, ty + th + 7 * s);
  side.addColorStop(0, '#857c6c');
  side.addColorStop(1, '#5c5447');
  ctx.fillStyle = side;
  roundRect(ctx, tx, ty + 6 * s, tw, th, tr);
  ctx.fill();
  const top = ctx.createLinearGradient(tx, ty, tx + tw * 0.4, ty + th);
  top.addColorStop(0, '#d6cfbf');
  top.addColorStop(1, '#a69d8b');
  ctx.fillStyle = top;
  roundRect(ctx, tx, ty, tw, th, tr);
  ctx.fill();
  ctx.save();
  roundRect(ctx, tx, ty, tw, th, tr);
  ctx.clip();
  for (let k = 0; k < (tw * th) / (60 * s * s); k++) {
    ctx.fillStyle = rng.chance(0.5) ? 'rgba(255,250,235,0.3)' : 'rgba(80,72,60,0.22)';
    ctx.beginPath();
    ctx.arc(tx + rng.next() * tw, ty + rng.next() * th, (0.5 + rng.next() * 1.2) * s, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  // lit rim (top-left) and dark rim (bottom-right)
  ctx.lineWidth = 2 * s;
  ctx.strokeStyle = 'rgba(255,255,245,0.65)';
  roundRect(ctx, tx + 1.5 * s, ty + 1.5 * s, tw - 3 * s, th - 3 * s, tr);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(42,20,64,0.9)';
  ctx.lineWidth = 2.5 * s;
  roundRect(ctx, tx, ty, tw, th + 6 * s, tr);
  ctx.stroke();
  // moss on two corners
  for (const [mx, my] of [[tx + 6 * s, ty + th - 2 * s], [tx + tw - 8 * s, ty + 4 * s]]) {
    for (let k = 0; k < 9; k++) blob(ctx, mx + (rng.next() - 0.5) * 16 * s, my + (rng.next() - 0.5) * 8 * s, (3 + rng.next() * 4) * s, 'rgba(90,150,60,A)', 0.7);
  }

  // ---- slabs: recessed grout, bevel, per-slab tone, occasional crack
  const b = ag.board;
  const tile = ag.tile * s;
  ctx.fillStyle = 'rgba(60,52,42,0.55)';
  roundRect(ctx, b.x * s - 1 * s, b.y * s - 1 * s, b.w * s + 2 * s, b.h * s + 2 * s, 8 * s);
  ctx.fill();
  for (let r = 0; r < ROWS; r++) {
    for (let col = 0; col < COLS; col++) {
      const light = (r + col) % 2 === 0;
      const x = b.x * s + col * tile + 2 * s, y = b.y * s + r * tile + 2 * s, w = tile - 4 * s;
      const base = light ? [234, 229, 217] : [206, 198, 182];
      const tone = (rng.next() - 0.5) * 14;
      const lit = mix(base, [255, 255, 250], 0.35).map((v) => v + tone), dk = mix(base, [120, 110, 95], 0.35).map((v) => v + tone);
      const sg = ctx.createLinearGradient(x, y, x + w, y + w);
      sg.addColorStop(0, rgba(lit[0], lit[1], lit[2]));
      sg.addColorStop(1, rgba(dk[0], dk[1], dk[2]));
      ctx.fillStyle = sg;
      roundRect(ctx, x, y, w, w, 9 * s);
      ctx.fill();
      // bevel
      ctx.lineWidth = 1.5 * s;
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.beginPath();
      ctx.moveTo(x + 3 * s, y + w - 9 * s); ctx.lineTo(x + 3 * s, y + 9 * s);
      ctx.quadraticCurveTo(x + 3 * s, y + 3 * s, x + 9 * s, y + 3 * s); ctx.lineTo(x + w - 9 * s, y + 3 * s);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(70,60,45,0.35)';
      ctx.beginPath();
      ctx.moveTo(x + w - 2 * s, y + 9 * s); ctx.lineTo(x + w - 2 * s, y + w - 9 * s);
      ctx.quadraticCurveTo(x + w - 2 * s, y + w - 2 * s, x + w - 9 * s, y + w - 2 * s); ctx.lineTo(x + 9 * s, y + w - 2 * s);
      ctx.stroke();
      // grain
      ctx.save();
      roundRect(ctx, x, y, w, w, 9 * s);
      ctx.clip();
      for (let k = 0; k < 26; k++) {
        ctx.fillStyle = rng.chance(0.5) ? 'rgba(255,255,255,0.25)' : 'rgba(90,80,65,0.18)';
        ctx.beginPath();
        ctx.arc(x + rng.next() * w, y + rng.next() * w, (0.5 + rng.next() * 1.3) * s, 0, Math.PI * 2);
        ctx.fill();
      }
      if (rng.chance(0.22)) {
        ctx.strokeStyle = 'rgba(80,70,55,0.35)';
        ctx.lineWidth = 1 * s;
        let cx = x + rng.next() * w, cy = y + (rng.chance(0.5) ? 0 : w);
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        for (let k = 0; k < 4; k++) { cx += (rng.next() - 0.5) * w * 0.3; cy += (cy > y + w / 2 ? -1 : 1) * w * 0.12; ctx.lineTo(cx, cy); }
        ctx.stroke();
      }
      ctx.restore();
    }
  }
}

// ---------------------------------------------------------------- animated parts

/** Horizontally tileable water-surface highlights (ripples + glints). */
export function paintRipples(w: number, h: number, res: number, seed: number): HTMLCanvasElement {
  const s = res;
  const [c, ctx] = canvas(w * s, h * s);
  const rng = new Rng(seed);
  for (let i = 0; i < (w * h) / 90; i++) {
    const x = rng.next() * w * s, y = (0.12 + rng.next() * 0.76) * h * s;
    const len = (6 + rng.next() * 22) * s;
    ctx.strokeStyle = `rgba(255,255,255,${0.12 + rng.next() * 0.3})`;
    ctx.lineWidth = (0.8 + rng.next() * 1.4) * s;
    ctx.lineCap = 'round';
    for (const dx of [0, -w * s, w * s]) {
      ctx.beginPath();
      ctx.moveTo(x + dx - len / 2, y);
      ctx.quadraticCurveTo(x + dx, y - 2 * s, x + dx + len / 2, y);
      ctx.stroke();
    }
  }
  return c;
}

/** A painted round-canopy tree, anchored at the trunk base (0.5, 0.92). */
export function paintTree(size: number, res: number, seed: number): HTMLCanvasElement {
  const s = res;
  const W = size * 1.2 * s, H = size * 1.45 * s;
  const [c, ctx] = canvas(W, H);
  const rng = new Rng(seed);
  const cx = W / 2, baseY = H * 0.92;
  // trunk
  const tg = ctx.createLinearGradient(cx - size * 0.08 * s, 0, cx + size * 0.08 * s, 0);
  tg.addColorStop(0, '#8a5a33');
  tg.addColorStop(1, '#4e3119');
  ctx.fillStyle = tg;
  ctx.beginPath();
  ctx.moveTo(cx - size * 0.07 * s, baseY);
  ctx.lineTo(cx - size * 0.045 * s, baseY - size * 0.5 * s);
  ctx.lineTo(cx + size * 0.045 * s, baseY - size * 0.5 * s);
  ctx.lineTo(cx + size * 0.08 * s, baseY);
  ctx.fill();
  // canopy: dark back clusters → mid → lit front clusters
  const layers: [string, string, number, number][] = [
    ['#2f6e2c', '#1f4d22', 0.0, 1.0],
    ['#4a9a3a', '#2f6e2c', -0.05, 0.85],
    ['#7cc456', '#4a9a3a', -0.12, 0.6],
  ];
  const canopyY = baseY - size * 0.78 * s;
  for (const [lit, dark, off, scale] of layers) {
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * Math.PI * 2 + rng.next();
      const r = size * 0.22 * scale * s * (0.8 + rng.next() * 0.4);
      const x = cx + Math.cos(a) * size * 0.24 * scale * s + off * size * s;
      const y = canopyY + Math.sin(a) * size * 0.18 * scale * s + off * size * s;
      const g = ctx.createRadialGradient(x - r * 0.4, y - r * 0.5, r * 0.1, x, y, r);
      g.addColorStop(0, lit);
      g.addColorStop(1, dark);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // leaf flecks
  for (let k = 0; k < 40; k++) {
    ctx.fillStyle = rng.chance(0.6) ? 'rgba(190,240,140,0.6)' : 'rgba(20,60,25,0.35)';
    ctx.beginPath();
    ctx.ellipse(cx + (rng.next() - 0.5) * size * 0.75 * s, canopyY + (rng.next() - 0.55) * size * 0.6 * s, 1.6 * s, 1 * s, rng.next() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  return c;
}

/** Soft cloud shadow blob. */
export function paintCloudShadow(w: number, h: number, seed: number): HTMLCanvasElement {
  const [c, ctx] = canvas(w, h);
  const rng = new Rng(seed);
  for (let i = 0; i < 9; i++) {
    blob(ctx, w * (0.2 + rng.next() * 0.6), h * (0.3 + rng.next() * 0.4), Math.min(w, h) * (0.25 + rng.next() * 0.25), 'rgba(10,30,40,A)', 0.5);
  }
  return c;
}

/** Spiral swirl for the spawn portal (rotated by the renderer). */
export function paintSwirl(size: number, res: number): HTMLCanvasElement {
  const S = size * res;
  const [c, ctx] = canvas(S, S);
  const cx = S / 2;
  const g = ctx.createRadialGradient(cx, cx, 0, cx, cx, cx);
  g.addColorStop(0, 'rgba(255,240,255,1)');
  g.addColorStop(0.25, 'rgba(190,120,255,0.95)');
  g.addColorStop(0.7, 'rgba(90,30,150,0.9)');
  g.addColorStop(1, 'rgba(40,10,70,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cx, cx, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineCap = 'round';
  for (let arm = 0; arm < 3; arm++) {
    ctx.lineWidth = S * 0.035;
    ctx.beginPath();
    for (let t = 0; t < 1; t += 0.02) {
      const a = arm * ((Math.PI * 2) / 3) + t * 5;
      const r = t * cx * 0.85;
      const x = cx + Math.cos(a) * r, y = cx + Math.sin(a) * r;
      t ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    ctx.stroke();
  }
  return c;
}

/** Small soft dot used for motes, glints and glows. */
export function paintGlow(size: number, color = '255,255,255'): HTMLCanvasElement {
  const [c, ctx] = canvas(size, size);
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, `rgba(${color},1)`);
  g.addColorStop(0.35, `rgba(${color},0.6)`);
  g.addColorStop(1, `rgba(${color},0)`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return c;
}

/** Lobby landscape: sky, painted clouds, hazy mountains, forest edge, river, meadow. */
export function paintScenery(w: number, h: number, res: number, seed = 21): HTMLCanvasElement {
  const s = res;
  const W = w * s, H = h * s;
  const [c, ctx] = canvas(W, H);
  const rng = new Rng(seed);
  const horizon = H * 0.5;
  const sky = ctx.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, '#5aa9e6');
  sky.addColorStop(0.7, '#a8dcf5');
  sky.addColorStop(1, '#e6f6ff');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, horizon + 4 * s);
  // sun glow top-left
  blob(ctx, W * 0.15, H * 0.08, W * 0.5, 'rgba(255,246,210,A)', 0.7);
  // painted clouds
  for (let i = 0; i < 5; i++) {
    const cx = rng.next() * W, cy = horizon * (0.15 + rng.next() * 0.45), cw = W * (0.18 + rng.next() * 0.2);
    for (let k = 0; k < 7; k++) {
      const r = cw * (0.18 + rng.next() * 0.16);
      const x = cx + (k / 6 - 0.5) * cw, y = cy - Math.sin((k / 6) * Math.PI) * r * 0.7;
      const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.4, r * 0.1, x, y, r);
      g.addColorStop(0, 'rgba(255,255,255,0.95)');
      g.addColorStop(0.7, 'rgba(235,245,255,0.85)');
      g.addColorStop(1, 'rgba(200,220,240,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // two mountain ranges with atmospheric haze
  const range = (base: number, amp: number, col: string, step: number) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(0, horizon);
    let y = base;
    for (let x = 0; x <= W + step; x += step) {
      y = Math.max(base - amp, Math.min(base + amp * 0.3, y + (rng.next() - 0.5) * amp * 0.9));
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, horizon + 2 * s);
    ctx.lineTo(0, horizon + 2 * s);
    ctx.fill();
  };
  range(horizon * 0.72, horizon * 0.35, 'rgba(120,150,200,0.55)', 26 * s);
  range(horizon * 0.85, horizon * 0.22, 'rgba(90,125,150,0.75)', 18 * s);
  // forest edge
  for (let x = -10 * s; x < W + 10 * s; x += (7 + rng.next() * 7) * s) {
    const r = (8 + rng.next() * 8) * s, y = horizon - r * 0.3;
    const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.4, 1, x, y, r);
    g.addColorStop(0, '#5ea54a');
    g.addColorStop(1, '#245a2a');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // meadow
  paintGrass(ctx, rng, 0, horizon, W, H - horizon, s);
  // river crossing the meadow
  const ry = horizon + (H - horizon) * 0.07, rh = 14 * s;
  ctx.save();
  ctx.filter = `blur(${2 * s}px)`;
  ctx.fillStyle = 'rgba(70,55,35,0.5)';
  ctx.fillRect(0, ry - 4 * s, W, rh + 8 * s);
  ctx.restore();
  const wg = ctx.createLinearGradient(0, ry, 0, ry + rh);
  wg.addColorStop(0, '#7fe0d6');
  wg.addColorStop(0.5, '#1f98a6');
  wg.addColorStop(1, '#5fd3c4');
  ctx.fillStyle = wg;
  ctx.fillRect(0, ry, W, rh);
  for (let x = 0; x < W; x += (12 + rng.next() * 24) * s) {
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1.2 * s;
    ctx.beginPath();
    ctx.moveTo(x, ry + rh * (0.3 + rng.next() * 0.4));
    ctx.lineTo(x + 8 * s, ry + rh * 0.5);
    ctx.stroke();
  }
  // haze where land meets sky, light from the sun
  const haze = ctx.createLinearGradient(0, horizon - 30 * s, 0, horizon + 20 * s);
  haze.addColorStop(0, 'rgba(230,245,255,0)');
  haze.addColorStop(0.6, 'rgba(230,245,255,0.35)');
  haze.addColorStop(1, 'rgba(230,245,255,0)');
  ctx.fillStyle = haze;
  ctx.fillRect(0, horizon - 30 * s, W, 50 * s);
  const vig = ctx.createRadialGradient(W / 2, H * 0.45, Math.min(W, H) * 0.3, W / 2, H * 0.45, Math.max(W, H) * 0.8);
  vig.addColorStop(0, 'rgba(10,20,40,0)');
  vig.addColorStop(1, 'rgba(10,20,40,0.35)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);
  return c;
}
