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

// ---------------------------------------------------------------- biomes (one per league)
export type BiomeId = 'meadow' | 'crystal' | 'ember' | 'frost' | 'storm';
export const BIOME_BY_LEAGUE: BiomeId[] = ['meadow', 'crystal', 'ember', 'frost', 'storm'];
type RGB = number[];
interface Biome {
  grass: [string, string, string];
  blobDark: string; blobLight: string;
  bladeLight: [RGB, RGB]; bladeDark: [RGB, RGB];
  tuftLight: RGB; tuftDark: RGB;
  flowers: string[];
  water: [string, string, string];
  key: string; vig: string;
  canopy: [string, string][]; fleck: [string, string];
  detail: 'none' | 'crystals' | 'leaves' | 'snow' | 'puddles';
  gem: [string, string]; // pillar crystal light/dark
  glow: string; // r,g,b for pillar glows
  moss: string;
  path: [string, string, string]; // edge, main, light streak
}
const BIOMES: Record<BiomeId, Biome> = {
  meadow: {
    grass: ['#79c94f', '#6dbd47', '#5fae3f'], blobDark: 'rgba(40,110,40,A)', blobLight: 'rgba(170,225,110,A)',
    bladeLight: [[150, 215, 95], [200, 240, 130]], bladeDark: [[45, 110, 40], [70, 140, 50]], tuftLight: [170, 230, 110], tuftDark: [50, 120, 45],
    flowers: ['#fff6e0', '#ffe27a', '#ffb3c7', '#cfe8ff'], water: ['#5fd3c4', '#2bb0b8', '#16808f'],
    key: 'rgba(255,240,200,0.55)', vig: 'rgba(10,20,40,0.32)',
    canopy: [['#2f6e2c', '#1f4d22'], ['#4a9a3a', '#2f6e2c'], ['#7cc456', '#4a9a3a']], fleck: ['rgba(190,240,140,0.6)', 'rgba(20,60,25,0.35)'],
    detail: 'none', gem: ['#bff3ff', '#35B6FF'], glow: '120,220,255', moss: 'rgba(90,150,60,A)', path: ['#7f5a33', '#c2925a', 'rgba(235,200,140,0.55)'],
  },
  crystal: {
    grass: ['#6fcf8f', '#5cbf86', '#4aa98a'], blobDark: 'rgba(30,100,90,A)', blobLight: 'rgba(170,240,200,A)',
    bladeLight: [[140, 225, 170], [190, 250, 210]], bladeDark: [[40, 110, 90], [60, 135, 110]], tuftLight: [160, 240, 190], tuftDark: [40, 115, 95],
    flowers: ['#e8d4ff', '#c9a7ff', '#a6f0ff', '#ffffff'], water: ['#8ff0f0', '#3cc8e0', '#1e7fb3'],
    key: 'rgba(230,220,255,0.55)', vig: 'rgba(40,10,70,0.34)',
    canopy: [['#1f6b66', '#134a4a'], ['#33978c', '#1f6b66'], ['#6fd4b8', '#33978c']], fleck: ['rgba(210,180,255,0.7)', 'rgba(15,50,60,0.35)'],
    detail: 'crystals', gem: ['#f2dcff', '#9B4DFF'], glow: '190,130,255', moss: 'rgba(80,170,150,A)', path: ['#6d5a8a', '#b9a3d6', 'rgba(235,220,255,0.6)'],
  },
  ember: {
    grass: ['#b8c24e', '#a3ad40', '#8f9a35'], blobDark: 'rgba(110,90,30,A)', blobLight: 'rgba(240,210,110,A)',
    bladeLight: [[215, 200, 95], [240, 225, 130]], bladeDark: [[120, 110, 40], [150, 130, 50]], tuftLight: [230, 210, 110], tuftDark: [120, 105, 40],
    flowers: ['#ffd27a', '#ff9a4a', '#ff6b4a', '#fff0c8'], water: ['#7fd6c4', '#3aa6a8', '#1e7080'],
    key: 'rgba(255,200,140,0.6)', vig: 'rgba(60,20,10,0.32)',
    canopy: [['#a8461c', '#6e2a10'], ['#de7a26', '#a8461c'], ['#ffb547', '#de7a26']], fleck: ['rgba(255,220,120,0.7)', 'rgba(90,30,10,0.35)'],
    detail: 'leaves', gem: ['#ffe2a8', '#ff7a2a'], glow: '255,170,80', moss: 'rgba(170,140,50,A)', path: ['#7a3a1e', '#c4703c', 'rgba(255,190,120,0.55)'],
  },
  frost: {
    grass: ['#e9f3fb', '#d8e8f5', '#c4d9ec'], blobDark: 'rgba(120,150,190,A)', blobLight: 'rgba(255,255,255,A)',
    bladeLight: [[150, 200, 140], [190, 225, 170]], bladeDark: [[80, 130, 100], [100, 150, 120]], tuftLight: [160, 205, 150], tuftDark: [70, 120, 95],
    flowers: ['#ffffff', '#cfe8ff', '#a6d8ff'], water: ['#c9f2ff', '#7fd0f0', '#3a90c8'],
    key: 'rgba(235,245,255,0.5)', vig: 'rgba(20,40,80,0.3)',
    canopy: [['#1f5a48', '#123a30'], ['#2f7a60', '#1f5a48'], ['#f4fbff', '#bcd8ea']], fleck: ['rgba(255,255,255,0.85)', 'rgba(20,50,60,0.3)'],
    detail: 'snow', gem: ['#ffffff', '#7fd0ff'], glow: '200,235,255', moss: 'rgba(250,252,255,A)', path: ['#7c93ad', '#dfeaf5', 'rgba(255,255,255,0.8)'],
  },
  storm: {
    grass: ['#5aa457', '#4b9150', '#3d7d49'], blobDark: 'rgba(20,60,40,A)', blobLight: 'rgba(130,200,120,A)',
    bladeLight: [[120, 190, 110], [160, 215, 140]], bladeDark: [[30, 80, 45], [50, 100, 60]], tuftLight: [140, 205, 120], tuftDark: [30, 85, 50],
    flowers: ['#fff9b0', '#d6f0ff', '#b8b0ff'], water: ['#6cc0c8', '#2f8a9c', '#1a5670'],
    key: 'rgba(210,220,255,0.4)', vig: 'rgba(10,15,40,0.45)',
    canopy: [['#1f4a34', '#123224'], ['#2f6a48', '#1f4a34'], ['#56a06a', '#2f6a48']], fleck: ['rgba(200,240,170,0.5)', 'rgba(10,30,20,0.4)'],
    detail: 'puddles', gem: ['#fffbd0', '#f0d030'], glow: '255,240,140', moss: 'rgba(60,120,70,A)', path: ['#4a3a2a', '#8a7050', 'rgba(190,170,140,0.45)'],
  },
};
let B: Biome = BIOMES.meadow;
export let currentBiome: BiomeId = 'meadow';
export function setBiome(id: BiomeId): void {
  B = BIOMES[id] ?? BIOMES.meadow;
  currentBiome = BIOMES[id] ? id : 'meadow';
}
export const biomeGlow = () => B.glow;
/** 'royal' = cool slate board with a gold inlay; 'classic' = warm sandstone. */
let ROYAL = true;
export function setBoardStyle(style: 'royal' | 'classic'): void { ROYAL = style === 'royal'; }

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
  g0.addColorStop(0, B.grass[0]);
  g0.addColorStop(0.5, B.grass[1]);
  g0.addColorStop(1, B.grass[2]);
  ctx.fillStyle = g0;
  ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 70; i++) {
    const r = (40 + rng.next() * 120) * s;
    const dark = rng.chance(0.5);
    blob(ctx, rng.next() * W, rng.next() * H, r, dark ? B.blobDark : B.blobLight, dark ? 0.22 : 0.18);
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
    const c2 = light ? mix(B.bladeLight[0], B.bladeLight[1], rng.next()) : mix(B.bladeDark[0], B.bladeDark[1], rng.next());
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
    grassTuft(ctx, rng, x, y, (5 + rng.next() * 5) * s, B.tuftLight, B.tuftDark);
  }
  // little flowers
  for (let i = 0; i < (W * H / (s * s)) / 3800; i++) {
    const x = rng.next() * W, y = rng.next() * H;
    const col = rng.pick(B.flowers);
    for (let k = 0; k < 3 + rng.int(4); k++) {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(x + (rng.next() - 0.5) * 10 * s, y + (rng.next() - 0.5) * 6 * s, (0.9 + rng.next()) * s, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  paintBiomeDetail(ctx, rng, W, H, s);
  ctx.restore();
}

/** Biome ground dressing: crystal clusters, fallen leaves, snow drifts or puddles. */
function paintBiomeDetail(ctx: Ctx, rng: Rng, W: number, H: number, s: number): void {
  const area = (W * H) / (s * s);
  if (B.detail === 'crystals') {
    for (let i = 0; i < area / 9000; i++) crystalCluster(ctx, rng, rng.next() * W, rng.next() * H, (5 + rng.next() * 6) * s);
  } else if (B.detail === 'leaves') {
    for (let i = 0; i < area / 90; i++) {
      ctx.fillStyle = rng.pick(['rgba(230,120,40,0.8)', 'rgba(200,70,30,0.75)', 'rgba(250,190,70,0.8)', 'rgba(160,80,30,0.7)']);
      ctx.beginPath();
      ctx.ellipse(rng.next() * W, rng.next() * H, (1.6 + rng.next() * 1.6) * s, (0.9 + rng.next()) * s, rng.next() * 3.14, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (B.detail === 'snow') {
    for (let i = 0; i < area / 1600; i++) blob(ctx, rng.next() * W, rng.next() * H, (8 + rng.next() * 26) * s, 'rgba(255,255,255,A)', 0.55);
    for (let i = 0; i < area / 40; i++) {
      ctx.fillStyle = rng.chance(0.5) ? 'rgba(255,255,255,0.8)' : 'rgba(150,180,215,0.35)';
      ctx.fillRect(rng.next() * W, rng.next() * H, 1.2 * s, 1.2 * s);
    }
  } else if (B.detail === 'puddles') {
    for (let i = 0; i < area / 14000; i++) {
      const x = rng.next() * W, y = rng.next() * H, rw = (10 + rng.next() * 16) * s, rh = rw * 0.45;
      ctx.fillStyle = 'rgba(30,50,40,0.35)';
      ctx.beginPath(); ctx.ellipse(x, y + 1.5 * s, rw, rh, 0, 0, Math.PI * 2); ctx.fill();
      const g = ctx.createLinearGradient(x, y - rh, x, y + rh);
      g.addColorStop(0, 'rgba(170,200,230,0.85)');
      g.addColorStop(1, 'rgba(60,90,120,0.85)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.ellipse(x, y, rw * 0.92, rh * 0.85, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 1 * s;
      ctx.beginPath(); ctx.ellipse(x - rw * 0.2, y - rh * 0.3, rw * 0.35, rh * 0.2, 0, Math.PI, Math.PI * 1.8); ctx.stroke();
    }
  }
}

function crystalCluster(ctx: Ctx, rng: Rng, x: number, y: number, h: number): void {
  ctx.fillStyle = 'rgba(30,10,50,0.3)';
  ctx.beginPath(); ctx.ellipse(x + h * 0.3, y + h * 0.1, h * 0.7, h * 0.22, 0, 0, Math.PI * 2); ctx.fill();
  const n = 2 + rng.int(3);
  for (let k = 0; k < n; k++) {
    const cx = x + (k - n / 2) * h * 0.35, ch = h * (0.6 + rng.next() * 0.6), cw = h * 0.22, lean = (rng.next() - 0.5) * h * 0.3;
    const g = ctx.createLinearGradient(cx - cw, 0, cx + cw, 0);
    g.addColorStop(0, B.gem[0]);
    g.addColorStop(1, B.gem[1]);
    ctx.fillStyle = g;
    ctx.strokeStyle = 'rgba(42,20,64,0.85)';
    ctx.lineWidth = Math.max(1, h * 0.08);
    ctx.beginPath();
    ctx.moveTo(cx - cw, y); ctx.lineTo(cx - cw * 0.8 + lean, y - ch * 0.75); ctx.lineTo(cx + lean, y - ch); ctx.lineTo(cx + cw * 0.8 + lean, y - ch * 0.75); ctx.lineTo(cx + cw, y);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.beginPath(); ctx.moveTo(cx - cw * 0.45, y - ch * 0.2); ctx.lineTo(cx - cw * 0.35 + lean * 0.8, y - ch * 0.7); ctx.stroke();
  }
}

/** Stone corner pillar with a biome crystal on top (static part; glow is live in Pixi). */
function pillar(ctx: Ctx, x: number, y: number, r: number, s: number): void {
  ctx.save();
  ctx.shadowColor = 'rgba(10,20,10,0.45)';
  ctx.shadowBlur = 6 * s; ctx.shadowOffsetX = 3 * s; ctx.shadowOffsetY = 5 * s;
  ctx.fillStyle = '#6f6759';
  ctx.beginPath(); ctx.ellipse(x, y + r * 0.35, r * 1.05, r * 0.55, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // shaft
  const sg = ctx.createLinearGradient(x - r * 0.7, 0, x + r * 0.7, 0);
  sg.addColorStop(0, '#e4ddcc'); sg.addColorStop(0.55, '#b5ab97'); sg.addColorStop(1, '#7d7464');
  ctx.fillStyle = sg;
  ctx.strokeStyle = 'rgba(42,20,64,0.9)';
  ctx.lineWidth = 2 * s;
  roundRect(ctx, x - r * 0.62, y - r * 1.1, r * 1.24, r * 1.45, r * 0.2);
  ctx.fill(); ctx.stroke();
  // bands
  ctx.strokeStyle = 'rgba(80,70,55,0.45)';
  ctx.lineWidth = 1.2 * s;
  for (const f of [-0.75, -0.2]) { ctx.beginPath(); ctx.moveTo(x - r * 0.6, y + r * f); ctx.lineTo(x + r * 0.6, y + r * f); ctx.stroke(); }
  // cap
  const cg = ctx.createLinearGradient(0, y - r * 1.35, 0, y - r * 0.95);
  cg.addColorStop(0, '#f1ece0'); cg.addColorStop(1, '#a89e8a');
  ctx.fillStyle = cg;
  ctx.strokeStyle = 'rgba(42,20,64,0.9)';
  ctx.lineWidth = 2 * s;
  roundRect(ctx, x - r * 0.82, y - r * 1.36, r * 1.64, r * 0.42, r * 0.14);
  ctx.fill(); ctx.stroke();
  // crystal
  const top = y - r * 1.36, ch = r * 1.25, cw = r * 0.48;
  const gg = ctx.createLinearGradient(x - cw, 0, x + cw, 0);
  gg.addColorStop(0, B.gem[0]); gg.addColorStop(1, B.gem[1]);
  ctx.fillStyle = gg;
  ctx.beginPath();
  ctx.moveTo(x, top - ch); ctx.lineTo(x + cw, top - ch * 0.45); ctx.lineTo(x + cw * 0.6, top); ctx.lineTo(x - cw * 0.6, top); ctx.lineTo(x - cw, top - ch * 0.45);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.beginPath(); ctx.moveTo(x, top - ch); ctx.lineTo(x - cw, top - ch * 0.45); ctx.lineTo(x - cw * 0.3, top - ch * 0.4); ctx.closePath(); ctx.fill();
}

/** Short wooden fence run between (x0,y0) and (x1,y1). */
function fence(ctx: Ctx, x0: number, y0: number, x1: number, y1: number, s: number): void {
  const len = Math.hypot(x1 - x0, y1 - y0);
  const n = Math.max(2, Math.round(len / (14 * s)));
  const vertical = Math.abs(x1 - x0) < Math.abs(y1 - y0);
  ctx.lineCap = 'round';
  // rails
  for (const off of vertical ? [[-2.5, 0], [2.5, 0]] : [[0, -5], [0, -1.5]]) {
    ctx.strokeStyle = 'rgba(42,20,64,0.9)'; ctx.lineWidth = 3.6 * s;
    ctx.beginPath(); ctx.moveTo(x0 + off[0] * s, y0 + off[1] * s); ctx.lineTo(x1 + off[0] * s, y1 + off[1] * s); ctx.stroke();
    ctx.strokeStyle = '#a0703f'; ctx.lineWidth = 2 * s;
    ctx.beginPath(); ctx.moveTo(x0 + off[0] * s, y0 + off[1] * s); ctx.lineTo(x1 + off[0] * s, y1 + off[1] * s); ctx.stroke();
  }
  for (let i = 0; i <= n; i++) {
    const x = x0 + ((x1 - x0) * i) / n, y = y0 + ((y1 - y0) * i) / n;
    ctx.fillStyle = 'rgba(20,30,10,0.3)';
    ctx.beginPath(); ctx.ellipse(x + 2 * s, y + 2 * s, 3 * s, 1.5 * s, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#8a5a33';
    ctx.strokeStyle = 'rgba(42,20,64,0.9)';
    ctx.lineWidth = 1.4 * s;
    roundRect(ctx, x - 2 * s, y - 9 * s, 4 * s, 10 * s, 1.2 * s);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,230,190,0.5)';
    ctx.fillRect(x - 1.4 * s, y - 8.4 * s, 1 * s, 7 * s);
  }
}

/** Broken ruin column and rubble. */
function ruin(ctx: Ctx, rng: Rng, x: number, y: number, r: number, s: number): void {
  ctx.fillStyle = 'rgba(20,30,10,0.3)';
  ctx.beginPath(); ctx.ellipse(x + r * 0.4, y + r * 0.2, r * 1.1, r * 0.4, 0, 0, Math.PI * 2); ctx.fill();
  const h = r * (1.1 + rng.next() * 0.8);
  const sg = ctx.createLinearGradient(x - r * 0.55, 0, x + r * 0.55, 0);
  sg.addColorStop(0, '#ded6c4'); sg.addColorStop(1, '#8b8270');
  ctx.fillStyle = sg;
  ctx.strokeStyle = 'rgba(42,20,64,0.85)';
  ctx.lineWidth = 1.6 * s;
  ctx.beginPath();
  ctx.moveTo(x - r * 0.5, y); ctx.lineTo(x - r * 0.5, y - h * 0.8); ctx.lineTo(x - r * 0.1, y - h); ctx.lineTo(x + r * 0.15, y - h * 0.82); ctx.lineTo(x + r * 0.5, y - h * 0.9); ctx.lineTo(x + r * 0.5, y);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = 'rgba(80,70,55,0.4)';
  ctx.lineWidth = 1 * s;
  for (const f of [-0.25, 0, 0.25]) { ctx.beginPath(); ctx.moveTo(x + r * f, y - 2 * s); ctx.lineTo(x + r * f, y - h * 0.75); ctx.stroke(); }
  for (let k = 0; k < 3; k++) rock(ctx, rng, x + (rng.next() - 0.2) * r * 2.2, y + (rng.next() - 0.3) * r * 0.6, r * (0.18 + rng.next() * 0.18), [185, 178, 162]);
  for (let k = 0; k < 4; k++) blob(ctx, x + (rng.next() - 0.5) * r * 1.2, y - rng.next() * h * 0.5, r * 0.18, B.moss, 0.7);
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
  wg.addColorStop(0, B.water[0]);
  wg.addColorStop(0.18, B.water[1]);
  wg.addColorStop(0.5, B.water[2]);
  wg.addColorStop(0.82, B.water[1]);
  wg.addColorStop(1, B.water[0]);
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
  key.addColorStop(0, B.key);
  key.addColorStop(1, 'rgba(20,30,60,0.35)');
  ctx.fillStyle = key;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
  const vig = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75);
  vig.addColorStop(0, 'rgba(10,20,40,0)');
  vig.addColorStop(1, B.vig);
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
  p.strokeStyle = B.path[0];
  p.lineWidth = pw + 7 * s;
  tracePath(p, ag, s);
  p.stroke();
  p.strokeStyle = B.path[1];
  p.lineWidth = pw;
  tracePath(p, ag, s);
  p.stroke();
  // centre is lighter (packed by feet), edges darker
  p.strokeStyle = B.path[2];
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
  ctx.fillStyle = ROYAL ? '#3c4660' : '#6f6759';
  roundRect(ctx, tx, ty + 6 * s, tw, th, tr);
  ctx.fill();
  ctx.restore();
  // plinth side (visible thickness)
  const side = ctx.createLinearGradient(0, ty + th - 4 * s, 0, ty + th + 7 * s);
  side.addColorStop(0, ROYAL ? '#59647e' : '#857c6c');
  side.addColorStop(1, ROYAL ? '#2e3750' : '#5c5447');
  ctx.fillStyle = side;
  roundRect(ctx, tx, ty + 6 * s, tw, th, tr);
  ctx.fill();
  const top = ctx.createLinearGradient(tx, ty, tx + tw * 0.4, ty + th);
  top.addColorStop(0, ROYAL ? '#a9b3c6' : '#d6cfbf');
  top.addColorStop(1, ROYAL ? '#6e7891' : '#a69d8b');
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
  ctx.strokeStyle = ROYAL ? 'rgba(8,16,41,0.95)' : 'rgba(42,20,64,0.9)';
  ctx.lineWidth = 2.5 * s;
  roundRect(ctx, tx, ty, tw, th + 6 * s, tr);
  ctx.stroke();
  if (ROYAL) {
    // gold inlay just inside the rim
    const gi = ctx.createLinearGradient(tx, ty, tx, ty + th);
    gi.addColorStop(0, '#fff0b8'); gi.addColorStop(0.3, '#f2c14e'); gi.addColorStop(0.6, '#a86f1a'); gi.addColorStop(1, '#f2c14e');
    ctx.strokeStyle = gi;
    ctx.lineWidth = 2 * s;
    roundRect(ctx, tx + 4 * s, ty + 4 * s, tw - 8 * s, th - 8 * s, tr * 0.7);
    ctx.stroke();
  }
  // moss on two corners
  for (const [mx, my] of [[tx + 6 * s, ty + th - 2 * s], [tx + tw - 8 * s, ty + 4 * s]]) {
    for (let k = 0; k < 9; k++) blob(ctx, mx + (rng.next() - 0.5) * 16 * s, my + (rng.next() - 0.5) * 8 * s, (3 + rng.next() * 4) * s, B.moss, 0.7);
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
      const base = ROYAL ? (light ? [214, 220, 230] : [186, 194, 208]) : light ? [234, 229, 217] : [206, 198, 182];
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

  paintEdgeProps(ctx, rng, ag, s);
}

/** Tray corner pillar centres + radius (CSS px), shared with the renderer's glows. */
export function pillarSpots(ag: ArenaGeom): { x: number; y: number; r: number; gemY: number }[] {
  const t = ag.tray;
  const r = Math.max(7, ag.tile * 0.15);
  return [[t.x, t.y], [t.x + t.w, t.y], [t.x, t.y + t.h], [t.x + t.w, t.y + t.h]].map(([x, y]) => ({ x, y, r, gemY: y - r * 1.36 - r * 0.6 }));
}

function paintEdgeProps(ctx: Ctx, rng: Rng, ag: ArenaGeom, s: number): void {
  const r = ag.rect;
  const legTop = Math.min(ag.path[0].y, ag.path[1].y), legBot = Math.max(ag.path[0].y, ag.path[1].y);
  const legH = legBot - legTop;
  const marginL = ag.path[0].x - ag.pathW / 2 - r.x;
  const marginR = r.x + r.w - (ag.gate.x + ag.pathW / 2);
  const near = ag.side === 0 ? (f: number) => legTop + legH * f : (f: number) => legBot - legH * f; // f=0 at the river side
  if (marginL >= 12) fence(ctx, (r.x + marginL - 6) * s, near(0.18) * s, (r.x + marginL - 6) * s, near(0.48) * s, s);
  if (marginR >= 12) fence(ctx, (r.x + r.w - marginR + 6) * s, near(0.12) * s, (r.x + r.w - marginR + 6) * s, near(0.4) * s, s);
  if (marginL >= 20) ruin(ctx, rng, (r.x + marginL * 0.45) * s, near(0.72) * s, Math.min(10, marginL * 0.3) * s, s);
  if (marginR >= 20) ruin(ctx, rng, (r.x + r.w - marginR * 0.45) * s, near(0.62) * s, Math.min(9, marginR * 0.28) * s, s);
  for (const p of pillarSpots(ag)) pillar(ctx, p.x * s, p.y * s, p.r * s, s);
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
    [B.canopy[0][0], B.canopy[0][1], 0.0, 1.0],
    [B.canopy[1][0], B.canopy[1][1], -0.05, 0.85],
    [B.canopy[2][0], B.canopy[2][1], -0.12, 0.6],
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
    ctx.fillStyle = rng.chance(0.6) ? B.fleck[0] : B.fleck[1];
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
