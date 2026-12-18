/** Victory / defeat (SCREENS.md §4). */
import { countUp } from '../ui/feel';
import type { ScreenCtx } from '../app/router';
import { profile, saveProfile } from '../app/profile';
import { GUARDIAN_BY_ID } from '../game/units';
import { button, displayText, ribbon } from '../ui/components';
import { icon } from '../ui/icons';
import type { MatchSummary } from './battle';
import { cardArt } from './battle';

export const REWARDS = { winGold: 60, lossGold: 15, winTrophies: 30, lossTrophies: -15, tutorialGold: 150 } as const;

export function resultScreen(ctx: ScreenCtx): () => void {
  const won = !!ctx.params.won;
  const solo = !!ctx.params.solo;
  const stats = ctx.params.stats as MatchSummary;
  const deck = (ctx.params.deck as string[]) ?? profile().deck;
  const me = stats.sides[0];
  const rv = stats.sides[1];
  const stars = won ? (solo ? 3 : Math.max(1, me.hearts)) : 0;
  const gold = solo ? REWARDS.tutorialGold : won ? REWARDS.winGold : REWARDS.lossGold;
  const trophies = solo ? 0 : won ? REWARDS.winTrophies : REWARDS.lossTrophies;
  if (!ctx.params.applied) {
    ctx.params.applied = true;
    saveProfile((p) => {
      p.gold += gold;
      p.trophies = Math.max(0, p.trophies + trophies);
      if (!solo) won ? p.wins++ : p.losses++;
      if (solo) p.tutorialDone = true;
    });
  }

  const root = ctx.root;
  root.classList.add(won ? 'is-victory' : 'is-defeat');
  const wrap = document.createElement('div');
  wrap.className = `result-wrap${solo ? ' is-solo' : ''}`;
  root.append(wrap);

  const title = ribbon(won ? 'VICTORY' : 'DEFEAT', won ? 'gold' : 'red');
  title.classList.add('result-title');
  const starRow = document.createElement('div');
  starRow.className = 'stars';
  for (let i = 0; i < 3; i++) {
    const s = document.createElement('div');
    s.className = `star${i < stars ? ' on' : ''}`;
    s.style.animationDelay = `${300 + i * 250}ms`;
    starRow.append(s);
  }

  const rewards = document.createElement('div');
  rewards.className = 'reward-panel';
  const goldPill = document.createElement('div');
  goldPill.className = 'reward';
  const goldNum = displayText('+0', 'md', true);
  goldPill.append(icon('gold'), goldNum);
  rewards.append(goldPill);
  setTimeout(() => countUp(goldNum, 0, gold, 900, (n) => `+${Math.round(n)}`), 1000);
  if (!solo) {
    const tr = document.createElement('div');
    tr.className = 'reward';
    const trNum = displayText('0', 'md', trophies > 0);
    tr.append(trophyIcon(), trNum);
    setTimeout(() => countUp(trNum, 0, trophies, 900, (n) => `${trophies > 0 ? '+' : ''}${Math.round(n)}`), 1200);
    rewards.append(tr);
  }

  const rows = document.createElement('div');
  rows.className = 'stat-rows';
  const row = (label: string, a: string | number, b?: string | number) => {
    const r = document.createElement('div');
    r.className = 'stat-row';
    r.innerHTML = `<span class="display sm a">${a}</span><span class="caption">${label}</span>${b === undefined ? '<span></span>' : `<span class="display sm b">${b}</span>`}`;
    rows.append(r);
  };
  const head = document.createElement('div');
  head.className = 'stat-row head';
  head.innerHTML = `<span class="caption">YOU</span><span></span>${solo ? '<span></span>' : `<span class="caption">${ctx.params.rivalName ?? 'RIVAL'}</span>`}`;
  rows.append(head);
  row('Waves', stats.waves, solo ? undefined : stats.waves);
  row('Kills', me.kills, solo ? undefined : rv.kills);
  row('Merges', me.merges, solo ? undefined : rv.merges);
  row(solo ? 'Crystal HP' : 'Hearts left', me.hearts, solo ? undefined : rv.hearts);

  const dmg = document.createElement('div');
  dmg.className = 'dmg-bars';
  const maxD = Math.max(1, ...deck.map((d) => Math.max(me.damageBy[d] ?? 0, rv.damageBy[d] ?? 0)));
  for (const d of deck) {
    const r = document.createElement('div');
    r.className = 'dmg-row';
    const a = me.damageBy[d] ?? 0;
    const b = rv.damageBy[d] ?? 0;
    r.innerHTML = `<div class="dmg-card" style="background-image:url(${cardArt(d)})" title="${GUARDIAN_BY_ID[d].name}"></div>
      <div class="dmg-bar-wrap"><div class="dmg-bar you" style="width:${(a / maxD) * 100}%"></div><span class="caption">${fmt(a)}</span></div>
      ${solo ? '' : `<div class="dmg-bar-wrap"><div class="dmg-bar rival" style="width:${(b / maxD) * 100}%"></div><span class="caption">${fmt(b)}</span></div>`}`;
    dmg.append(r);
  }

  const play = button(solo ? 'Continue' : 'Play Again', { variant: 'green', size: 'lg' });
  play.classList.add('primary-cta');
  play.addEventListener('click', () => ctx.go(solo ? 'lobby' : 'battle'));
  const lobby = button('Lobby', { variant: 'blue' });
  lobby.addEventListener('click', () => ctx.go('lobby'));
  const actions = document.createElement('div');
  actions.className = 'btn-row';
  actions.append(...(solo ? [play] : [lobby, play]));

  wrap.append(title, starRow, rewards, rows, dmg, actions);
  if (won) confetti(root);
  return () => {};
}

function fmt(n: number): string {
  return n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${(n / 1e3).toFixed(1)}K` : String(Math.round(n));
}

export function trophyIcon(): HTMLElement {
  const s = document.createElement('span');
  s.className = 'icon';
  s.innerHTML = `<svg viewBox="0 0 24 24"><path d="M7 3h10v4a5 5 0 0 1-10 0z" fill="#F7BA4C" stroke="#2A1440" stroke-width="1.6"/><path d="M7 5H4a3 3 0 0 0 3 4M17 5h3a3 3 0 0 1-3 4" fill="none" stroke="#2A1440" stroke-width="1.6"/><path d="M10 12h4v4h-4zM7.5 19h9v2.5h-9z" fill="#C47F17" stroke="#2A1440" stroke-width="1.4"/><path d="M9 5v2" stroke="#fff" stroke-width="1.4" stroke-linecap="round"/></svg>`;
  return s;
}

function confetti(root: HTMLElement): void {
  const colors = ['#F7BA4C', '#3ECF4E', '#35B6FF', '#9B4DFF', '#FF4FA3'];
  const layer = document.createElement('div');
  layer.className = 'confetti';
  for (let i = 0; i < 40; i++) {
    const c = document.createElement('i');
    c.style.left = `${Math.random() * 100}%`;
    c.style.background = colors[i % colors.length];
    c.style.animationDelay = `${Math.random() * 0.8}s`;
    c.style.animationDuration = `${1.6 + Math.random()}s`;
    layer.append(c);
  }
  root.append(layer);
  setTimeout(() => layer.remove(), 3500);
}
