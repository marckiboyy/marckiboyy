import raw from '../design-workspace/design-system/tokens.json';

export const tokens = raw;
export type RankShape = 'circle' | 'triangle' | 'square' | 'diamond' | 'pentagon' | 'hexagon' | 'shield';
export type Rarity = keyof typeof raw.rarity;

/** Flatten nested token groups into CSS custom properties, e.g. --color-gold-main. */
function flatten(prefix: string, value: unknown, out: Record<string, string>): void {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    for (const [k, v] of Object.entries(value)) flatten(`${prefix}-${k}`, v, out);
  } else if (typeof value === 'string' || typeof value === 'number') {
    out[prefix] = String(value);
  }
}

/** Writes every token to :root so CSS never retypes hex codes. */
export function applyTokens(root: HTMLElement = document.documentElement): void {
  const vars: Record<string, string> = {};
  flatten('--color', raw.color, vars);
  flatten('--radius', raw.radius, vars);
  flatten('--ms', raw.animationMs, vars);
  flatten('--fs', raw.font.scaleAt390, vars);
  for (const [r, v] of Object.entries(raw.rarity)) vars[`--rarity-${r}`] = v.color;
  raw.rank.forEach((r) => (vars[`--rank-${r.level}`] = r.color));
  raw.spacing.forEach((v, i) => (vars[`--sp-${i + 1}`] = String(v)));
  vars['--touch-min'] = String(raw.touch.minTargetPx);
  vars['--btn-lip'] = String(raw.button.lipPx);
  vars['--btn-outline'] = String(raw.button.outlinePx);
  vars['--btn-sink'] = String(raw.button.pressSinkPx);
  vars['--btn-gloss'] = String(raw.button.glossOpacity);
  vars['--stroke-ratio'] = String(raw.font.strokeRatio);
  for (const [k, v] of Object.entries(vars)) root.style.setProperty(k, v);
}
