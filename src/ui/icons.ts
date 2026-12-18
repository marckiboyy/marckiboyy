import { tokens, type RankShape } from '../tokens';

const C = tokens.color;
const INK = C.ink;

/** Chunky filled glyphs, ink outline + one highlight, 24px grid. */
export const icons = {
  mana: `<svg viewBox="0 0 24 24"><path d="M9 2h6v3l-1 1v2.2a7 7 0 1 1-4 0V6L9 5z" fill="${C.blue.mana}" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/><path d="M7.5 14.5a4.5 4.5 0 0 0 9 0z" fill="${C.blue.deep}" opacity=".55"/><ellipse cx="9.6" cy="12.6" rx="1.4" ry="2" fill="#fff" opacity=".75"/><rect x="9" y="2" width="6" height="2" rx=".6" fill="${C.wood.main}" stroke="${INK}" stroke-width="1.2"/></svg>`,
  heart: `<svg viewBox="0 0 24 24"><path d="M12 22 3.3 13.4A5.3 5.3 0 0 1 12 6.2a5.3 5.3 0 0 1 8.7 7.2z" fill="${C.red.danger}" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/><ellipse cx="8" cy="10" rx="2" ry="1.4" fill="#fff" opacity=".7" transform="rotate(-30 8 10)"/></svg>`,
  shard: `<svg viewBox="0 0 24 24"><path d="M12 1.5 19 8l-7 14.5L5 8z" fill="${C.purple.bright}" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/><path d="M12 1.5 9 8l3 14.5L5 8z" fill="${C.purple.main}"/><path d="M5 8h14" stroke="${INK}" stroke-width="1.2"/><path d="M10.5 4.5 9.2 7" stroke="#fff" stroke-width="1.4" stroke-linecap="round" opacity=".8"/></svg>`,
  gold: `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.5" fill="${C.gold.main}" stroke="${INK}" stroke-width="1.6"/><circle cx="12" cy="12" r="6.2" fill="none" stroke="${C.gold.deep}" stroke-width="1.6"/><path d="M8 8.5a5 5 0 0 1 3-2" stroke="#fff" stroke-width="1.6" stroke-linecap="round" opacity=".8"/></svg>`,
  upgrade: `<svg viewBox="0 0 24 24"><path d="M12 2.5 21 12h-5v9.5H8V12H3z" fill="${C.green.summon}" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/><path d="M12 5.5 7.5 10.4" stroke="#fff" stroke-width="1.6" stroke-linecap="round" opacity=".7"/></svg>`,
  skull: `<svg viewBox="0 0 24 24"><path d="M12 2.5a8.5 8.5 0 0 0-5 15.4V21h10v-3.1A8.5 8.5 0 0 0 12 2.5z" fill="#F2EEE4" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/><circle cx="8.8" cy="11.5" r="2.2" fill="${INK}"/><circle cx="15.2" cy="11.5" r="2.2" fill="${INK}"/><path d="M10 18v2.4M14 18v2.4M12 18v2.4" stroke="${INK}" stroke-width="1.3"/></svg>`,
  pause: `<svg viewBox="0 0 24 24"><rect x="6" y="5" width="4.2" height="14" rx="1.4" fill="#fff" stroke="${INK}" stroke-width="1.5"/><rect x="13.8" y="5" width="4.2" height="14" rx="1.4" fill="#fff" stroke="${INK}" stroke-width="1.5"/></svg>`,
  close: `<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18" stroke="${INK}" stroke-width="6" stroke-linecap="round"/><path d="M6 6l12 12M18 6 6 18" stroke="#fff" stroke-width="3" stroke-linecap="round"/></svg>`,
  lock: `<svg viewBox="0 0 24 24"><path d="M7.5 10V7.5a4.5 4.5 0 0 1 9 0V10" fill="none" stroke="${INK}" stroke-width="2.6"/><rect x="5" y="10" width="14" height="11" rx="2.5" fill="${C.gold.main}" stroke="${INK}" stroke-width="1.6"/><circle cx="12" cy="15.2" r="1.7" fill="${INK}"/></svg>`,
  crown: `<svg viewBox="0 0 26 16"><path d="M2 14 3 4l5 5 5-8 5 8 5-5 1 10z" fill="${C.gold.main}" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/><circle cx="13" cy="9.5" r="1.8" fill="${C.red.danger}" stroke="${INK}" stroke-width="1"/></svg>`,
} as const;

export type IconName = keyof typeof icons;

export function icon(name: IconName, cls = ''): HTMLSpanElement {
  const el = document.createElement('span');
  el.className = `icon ${cls}`.trim();
  el.innerHTML = icons[name];
  return el;
}

function polygon(n: number, r: number, rot = -Math.PI / 2): string {
  const pts: string[] = [];
  for (let i = 0; i < n; i++) {
    const a = rot + (i * 2 * Math.PI) / n;
    pts.push(`${(50 + r * Math.cos(a)).toFixed(1)},${(50 + r * Math.sin(a)).toFixed(1)}`);
  }
  return `<polygon points="${pts.join(' ')}"/>`;
}

const SHAPES: Record<RankShape, string> = {
  circle: '<circle cx="50" cy="50" r="44"/>',
  triangle: '<polygon points="50,4 96,90 4,90"/>',
  square: '<rect x="8" y="8" width="84" height="84" rx="8"/>',
  diamond: '<polygon points="50,2 98,50 50,98 2,50"/>',
  pentagon: polygon(5, 48),
  hexagon: polygon(6, 47, 0),
  shield: '<path d="M50 3 92 14v30c0 26-18 42-42 53C26 86 8 70 8 44V14z"/>',
};

/** Rank shape (merge level 1–7): fixed, upright, never rotates. */
export function rankShapeSvg(rank: number): string {
  const r = tokens.rank[Math.max(1, Math.min(7, rank)) - 1];
  const shape = SHAPES[r.shape as RankShape];
  const glow = r.glow ? `<defs><filter id="g7" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="4"/></filter></defs><g fill="${r.color}" filter="url(#g7)" opacity=".9">${shape}</g>` : '';
  return `<svg viewBox="0 0 100 100">${glow}<g fill="${r.color}" fill-opacity=".55" stroke="${r.color}" stroke-width="6" stroke-linejoin="round">${shape}</g><g fill="none" stroke="${INK}" stroke-opacity=".35" stroke-width="2">${shape}</g></svg>`;
}
