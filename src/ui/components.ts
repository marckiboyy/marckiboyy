import type { Rarity } from '../tokens';
import { icon, rankShapeSvg, icons } from './icons';

type Variant = 'gold' | 'green' | 'blue' | 'red' | 'purple';

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', html = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html) e.innerHTML = html;
  return e;
}

export function displayText(text: string, size: 'xl' | 'lg' | 'md' | 'sm' = 'md', gold = false): HTMLSpanElement {
  const s = el('span', `display ${size}${gold ? ' gold' : ''}`);
  s.textContent = text;
  return s;
}

export interface ButtonOpts {
  variant?: Variant;
  state?: 'normal' | 'disabled' | 'affordable' | 'unaffordable' | 'pressed';
  size?: 'lg' | 'md' | 'sm';
  onClick?: () => void;
}

export function button(label: string, opts: ButtonOpts = {}): HTMLButtonElement {
  const b = el('button', `btn btn--${opts.variant ?? 'gold'}`);
  b.type = 'button';
  b.append(displayText(label, opts.size ?? 'md'));
  applyState(b, opts.state);
  if (opts.onClick) b.addEventListener('click', opts.onClick);
  return b;
}

function applyState(b: HTMLElement, state: ButtonOpts['state']): void {
  if (!state || state === 'normal') return;
  b.classList.add(`is-${state}`);
  if (state === 'disabled') b.setAttribute('aria-disabled', 'true');
}

export function roundButton(name: 'pause' | 'close', variant: Variant = 'purple', label: string = name): HTMLButtonElement {
  const b = el('button', `btn btn-round btn--${variant}`);
  b.type = 'button';
  b.setAttribute('aria-label', label);
  b.append(icon(name));
  return b;
}

export function speedButton(speed: 1 | 2): HTMLButtonElement {
  const b = el('button', 'btn btn-round btn--purple');
  b.type = 'button';
  b.setAttribute('aria-label', `Speed ${speed}x`);
  b.append(displayText(`${speed}x`, 'sm'));
  return b;
}

/** SUMMON: green, cost with mana icon, affordable pulse / unaffordable / board-full states. */
export function summonButton(cost: number, state: 'affordable' | 'unaffordable' | 'full' = 'affordable'): HTMLButtonElement {
  const b = el('button', 'btn btn--green btn-summon');
  b.type = 'button';
  const label = displayText(state === 'full' ? 'MERGE FIRST' : 'SUMMON', 'lg');
  label.classList.add('label');
  if (state === 'full') label.style.fontSize = 'calc(var(--fs-displayMd) * var(--u))';
  const c = el('span', 'cost display sm');
  c.append(icon('mana'), document.createTextNode(String(cost)));
  b.append(label, c);
  applyState(b, state === 'full' ? 'disabled' : state);
  return b;
}

/** Update a SUMMON button in place so press feedback and loops are not reset. */
export function updateSummonButton(b: HTMLElement, cost: number, state: 'affordable' | 'unaffordable' | 'full'): void {
  const label = b.querySelector<HTMLElement>('.label')!;
  const text = state === 'full' ? 'MERGE FIRST' : 'SUMMON';
  if (label.textContent !== text) {
    label.textContent = text;
    label.style.fontSize = state === 'full' ? 'calc(var(--fs-displayMd) * var(--u))' : '';
  }
  const c = b.querySelector('.cost')!;
  c.lastChild!.textContent = String(cost);
  b.classList.toggle('is-affordable', state === 'affordable');
  b.classList.toggle('is-unaffordable', state === 'unaffordable');
  b.classList.toggle('is-disabled', state === 'full');
  b.toggleAttribute('aria-disabled', state === 'full');
}

/** Update a hero button in place; returns true when it just became ready. */
export function updateHeroButton(b: HTMLElement, charge: number): boolean {
  const c = Math.max(0, Math.min(1, charge));
  b.style.setProperty('--charge', String(c));
  const wasReady = b.classList.contains('is-ready');
  b.classList.toggle('is-ready', c >= 1);
  b.setAttribute('aria-label', c >= 1 ? 'Hero ready' : `Hero charging ${Math.round(c * 100)}%`);
  return c >= 1 && !wasReady;
}

export function panel(title: string | null, body: Node[], ribbonColor: '' | 'gold' | 'red' = ''): HTMLDivElement {
  const p = el('div', 'panel');
  for (let i = 0; i < 4; i++) p.append(el('span', 'stud'));
  if (title) p.append(ribbon(title, ribbonColor));
  p.append(...body);
  return p;
}

export function ribbon(title: string, color: '' | 'gold' | 'red' = ''): HTMLDivElement {
  const r = el('div', `ribbon ${color}`);
  r.append(displayText(title, 'lg'));
  return r;
}

export function currencyPill(kind: 'shard' | 'gold', amount: number): HTMLDivElement {
  const p = el('div', 'pill');
  p.append(icon(kind), displayText(amount.toLocaleString('en-US'), 'sm'));
  p.setAttribute('aria-label', `${amount} ${kind === 'shard' ? 'Shards' : 'Gold'}`);
  return p;
}

export function manaCounter(amount: number): HTMLDivElement {
  const m = el('div', 'mana');
  m.append(icon('mana'), displayText(String(amount), 'md'));
  return m;
}

export interface DeckCardOpts {
  name: string;
  art: string;
  level: number | 'MAX';
  cost?: number;
  rarity?: Rarity;
  state?: 'affordable' | 'unaffordable' | 'locked' | 'selected' | 'normal';
}

const ORNAMENTS: Record<Rarity, number> = { common: 0, uncommon: 1, rare: 2, epic: 4, legendary: 4 };

export function deckCard(o: DeckCardOpts): HTMLDivElement {
  const c = el('div', 'deck-card');
  c.dataset.rarity = o.rarity ?? 'common';
  c.setAttribute('role', 'button');
  c.setAttribute('aria-label', `${o.name}, level ${o.level}`);
  const art = el('div', 'art');
  art.style.backgroundImage = `url(${o.art})`;
  c.append(art);
  const lv = el('div', 'lv');
  lv.append(displayText(o.level === 'MAX' ? 'MAX' : `Lv.${o.level}`, 'sm'));
  c.append(lv);
  const gem = el('div', 'gem');
  for (let i = 0; i < ORNAMENTS[o.rarity ?? 'common']; i++) gem.append(el('i'));
  c.append(gem);
  if (o.rarity === 'legendary') c.append(el('span', 'crown', icons.crown));
  const up = el('div', 'upgrade');
  if (o.state === 'locked') {
    up.append(icon('lock'));
  } else if (o.level === 'MAX') {
    c.classList.add('is-max');
    up.append(displayText('MAX', 'sm', true));
  } else {
    const arrow = icon('upgrade', 'arrow');
    const cost = displayText(String(o.cost ?? 100), 'sm');
    cost.classList.add('cost');
    up.append(arrow, cost);
  }
  c.append(up);
  if (o.state && o.state !== 'normal') c.classList.add(`is-${o.state}`);
  if (o.state === 'selected') c.append(el('span', 'check', '✓'));
  return c;
}

export function heroButton(portrait: string, charge: number): HTMLButtonElement {
  const b = el('button', 'hero-btn');
  b.type = 'button';
  b.style.setProperty('--charge', String(Math.max(0, Math.min(1, charge))));
  b.setAttribute('aria-label', charge >= 1 ? 'Hero ready' : `Hero charging ${Math.round(charge * 100)}%`);
  const p = el('div', 'portrait');
  p.style.backgroundImage = `url(${portrait})`;
  b.append(p);
  if (charge >= 1) b.classList.add('is-ready');
  return b;
}

export function hearts(left: number, total = 3): HTMLDivElement {
  const h = el('div', 'hearts');
  for (let i = 0; i < total; i++) h.append(icon('heart', i < left ? '' : 'is-lost'));
  h.setAttribute('aria-label', `${left} of ${total} hearts`);
  return h;
}

export function rankTile(rank: number, figure?: string, dark = false): HTMLDivElement {
  const t = el('div', `rank-tile${dark ? ' dark' : ''}`);
  t.append(el('div', 'shape', rankShapeSvg(rank)));
  if (figure) {
    const f = el('div', 'figure');
    f.style.backgroundImage = `url(${figure})`;
    t.append(f);
  }
  const pips = el('div', 'pips');
  for (let i = 0; i < rank; i++) pips.append(el('i'));
  t.append(pips);
  return t;
}

export function popup(title: string, body: Node[], onClose?: () => void): HTMLDivElement {
  const back = el('div', 'backdrop');
  const p = panel(title, body);
  p.classList.add('popup');
  const x = roundButton('close', 'red', 'Close');
  x.classList.add('close');
  x.addEventListener('click', () => {
    back.remove();
    onClose?.();
  });
  p.append(x);
  back.append(p);
  return back;
}

export function toast(text: string): HTMLDivElement {
  const t = el('div', 'toast');
  t.append(displayText(text, 'sm'));
  return t;
}
