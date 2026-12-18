/** Victory / defeat (SCREENS.md §4). */
import { countUp } from '../ui/feel';
import type { ScreenCtx } from '../app/router';
import { profile, saveProfile } from '../app/profile';
import { GUARDIAN_BY_ID } from '../game/units';
import { button, displayText, ribbon } from '../ui/components';
import { icon } from '../ui/icons';
import type { MatchSummary } from './battle';
import { cardArt, HERO_PORTRAIT } from './battle';
import { sfx } from '../app/audio';

export const REWARDS = { winGold: 60, lossGold: 15, winTrophies: 30, lossTrophies: -15, tutorialGold: 150, perfectGold: 20, coopGoldPerWave: 6, coopGoldCap: 150 } as const;

interface RewardLine { label: string; icon: 'gold' | 'trophy'; amount: number }

export function resultScreen(ctx: ScreenCtx): () => void {
  const won = !!ctx.params.won;
  const solo = !!ctx.params.solo;
  const coop = !!ctx.params.coop;
  const stats = ctx.params.stats as MatchSummary;
  const deck = (ctx.params.deck as string[]) ?? profile().deck;
  const rivalLevels = (ctx.params.rivalLevels as Record<string, number>) ?? {};
  const rivalName = String(ctx.params.rivalName ?? 'RIVAL');
  const me = stats.sides[0];
  const rv = stats.sides[1];
  const p0 = profile();
  const stars = coop ? Math.min(3, Math.floor(stats.waves / 5)) : won ? (solo ? 3 : Math.max(1, me.hearts)) : 0;

  const lines: RewardLine[] = [];
  if (solo) lines.push({ label: 'Training complete', icon: 'gold', amount: REWARDS.tutorialGold });
  else if (coop) {
    lines.push({ label: `Waves survived (${stats.waves})`, icon: 'gold', amount: Math.min(REWARDS.coopGoldCap, stats.waves * REWARDS.coopGoldPerWave) });
    if (stats.waves > p0.coopBest && p0.coopBest > 0) lines.push({ label: 'New best wave!', icon: 'gold', amount: 25 });
  } else {
    lines.push({ label: won ? 'Victory reward' : 'Participation', icon: 'gold', amount: won ? REWARDS.winGold : REWARDS.lossGold });
    if (won && me.hearts >= 3) lines.push({ label: 'Perfect defence', icon: 'gold', amount: REWARDS.perfectGold });
    lines.push({ label: 'Trophies', icon: 'trophy', amount: won ? REWARDS.winTrophies : REWARDS.lossTrophies });
  }
  const gold = lines.filter((l) => l.icon === 'gold').reduce((a, l) => a + l.amount, 0);
  const trophies = lines.filter((l) => l.icon === 'trophy').reduce((a, l) => a + l.amount, 0);
  if (!ctx.params.applied) {
    ctx.params.applied = true;
    saveProfile((p) => {
      p.gold += gold;
      p.trophies = Math.max(0, p.trophies + trophies);
      if (!solo && !coop) won ? p.wins++ : p.losses++;
      if (coop) p.coopBest = Math.max(p.coopBest, stats.waves);
      if (solo) p.tutorialDone = true;
    });
  }

  const root = ctx.root;
  root.classList.add(won || coop ? 'is-victory' : 'is-defeat');
  const wrap = document.createElement('div');
  wrap.className = `result-wrap${solo ? ' is-solo' : ''}`;
  root.append(wrap);

  const title = ribbon(coop ? `WAVE ${stats.waves}` : won ? 'VICTORY' : 'DEFEAT', won || coop ? 'gold' : 'red');
  title.classList.add('result-title');
  const starRow = document.createElement('div');
  starRow.className = 'stars';
  for (let i = 0; i < 3; i++) {
    const st = document.createElement('div');
    st.className = `star${i < stars ? ' on' : ''}`;
    st.style.animationDelay = `${300 + i * 250}ms`;
    starRow.append(st);
  }
  const steps = document.createElement('div');
  steps.className = 'result-steps';
  const page = document.createElement('div');
  page.className = 'result-page';
  const actions = document.createElement('div');
  actions.className = 'btn-row';
  wrap.append(title, starRow, steps, page, actions);

  const STEP_COUNT = 3;
  let step = 0;
  const again = () => (solo ? ctx.go('lobby') : ctx.go('matchmaking', { coop }));

  const sidePanel = (name: string, sub: string, levels: Record<string, number>, cls: string) => {
    const el = document.createElement('div');
    el.className = `vs-side ${cls}`;
    el.innerHTML = `<div class="vs-side-head"><span class="display sm">${name}</span><span class="caption tag">${sub}</span></div>`;
    const mini = document.createElement('div');
    mini.className = 'vs-mini';
    mini.innerHTML = `<div class="mini hero" style="background-image:url(${HERO_PORTRAIT})"></div>` +
      deck.map((d) => `<div class="mini" style="background-image:url(${cardArt(d)})" title="${GUARDIAN_BY_ID[d].name}"><span>${levels[d] ?? 1}</span></div>`).join('');
    el.append(mini);
    return el;
  };

  const draw = () => {
    page.replaceChildren();
    actions.replaceChildren();
    steps.innerHTML = Array.from({ length: STEP_COUNT }, (_, i) => `<i class="${i === step ? 'on' : ''}"></i>`).join('');
    page.style.animation = 'none';
    void page.offsetWidth;
    page.style.animation = '';
    if (step === 0) {
      const vs = document.createElement('div');
      vs.className = 'vs-decks';
      const meTag = solo ? `Crystal ${me.hearts}/10` : coop ? 'Team' : won ? 'Winner' : `${me.hearts} hearts`;
      if (solo) vs.append(sidePanel(p0.name, meTag, p0.cardLevels, 'win'));
      else {
        const rvTag = coop ? 'Ally' : won ? `${rv.hearts} hearts` : 'Winner';
        vs.append(
          sidePanel(rivalName, rvTag, coop ? p0.cardLevels : rivalLevels, coop ? 'win' : won ? 'lose' : 'win'),
          Object.assign(document.createElement('div'), { className: 'vs-mark', textContent: coop ? '&' : 'VS' }),
          sidePanel(p0.name, meTag, p0.cardLevels, coop ? 'win' : won ? 'win' : 'lose'),
        );
      }
      page.append(vs);
    } else if (step === 1) {
      const list = document.createElement('div');
      list.className = 'reward-list';
      lines.forEach((l, i) => {
        const r = document.createElement('div');
        r.className = 'rw-row';
        r.style.setProperty('--i', String(i));
        const num = displayText(l.amount > 0 ? '+0' : '0', 'md');
        r.append(l.icon === 'gold' ? icon('gold') : trophyIcon(), Object.assign(document.createElement('span'), { className: 'display sm rw-label', textContent: l.label }), num);
        setTimeout(() => countUp(num, 0, l.amount, 700, (n) => `${l.amount > 0 ? '+' : ''}${Math.round(n)}`), 250 + i * 140);
        list.append(r);
      });
      const tot = document.createElement('div');
      tot.className = 'rw-row total';
      tot.style.setProperty('--i', String(lines.length));
      const totNum = displayText('+0', 'md');
      tot.append(icon('gold'), Object.assign(document.createElement('span'), { className: 'display sm rw-label', textContent: 'Total gold' }), totNum);
      setTimeout(() => countUp(totNum, 0, gold, 900, (n) => `+${Math.round(n)}`), 450 + lines.length * 140);
      list.append(tot);
      page.append(list);
    } else {
      const ww = document.createElement('div');
      ww.className = 'waves-won';
      ww.append(displayText(String(stats.waves), 'lg', true), Object.assign(document.createElement('span'), { className: 'caption', textContent: coop ? 'Waves survived' : won ? 'Waves won' : 'Wave reached' }));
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
      head.innerHTML = `<span class="caption">YOU</span><span></span>${solo ? '<span></span>' : `<span class="caption">${rivalName}</span>`}`;
      rows.append(head);
      row('Kills', me.kills, solo ? undefined : rv.kills);
      row('Merges', me.merges, solo ? undefined : rv.merges);
      const dmg = document.createElement('div');
      dmg.className = 'dmg-bars';
      const maxD = Math.max(1, ...deck.map((d) => Math.max(me.damageBy[d] ?? 0, rv.damageBy[d] ?? 0)));
      deck.forEach((d, i) => {
        const r = document.createElement('div');
        r.className = 'dmg-row';
        r.style.setProperty('--i', String(i));
        const a = me.damageBy[d] ?? 0;
        const b = rv.damageBy[d] ?? 0;
        r.innerHTML = `<div class="dmg-card" style="background-image:url(${cardArt(d)})" title="${GUARDIAN_BY_ID[d].name}"></div>
          <div class="dmg-bar-wrap"><div class="dmg-bar you" style="width:${(a / maxD) * 100}%"></div><span class="caption">${fmt(a)}</span></div>
          ${solo ? '' : `<div class="dmg-bar-wrap"><div class="dmg-bar rival" style="width:${(b / maxD) * 100}%"></div><span class="caption">${fmt(b)}</span></div>`}`;
        dmg.append(r);
      });
      page.append(ww, rows, dmg);
    }
    if (step > 0) {
      const back = button('Back', { variant: 'blue' });
      back.addEventListener('click', () => { step--; draw(); });
      actions.append(back);
    }
    if (step < STEP_COUNT - 1) {
      const next = button('Next', { variant: 'green', size: 'lg' });
      next.classList.add('primary-cta');
      next.addEventListener('click', () => { step++; sfx('tap'); draw(); });
      actions.append(next);
    } else {
      if (!solo) {
        const lobby = button('Lobby', { variant: 'purple' });
        lobby.addEventListener('click', () => ctx.go('lobby'));
        actions.append(lobby);
      }
      const play = button(solo ? 'Continue' : 'Play Again', { variant: 'green', size: 'lg' });
      play.classList.add('primary-cta');
      play.addEventListener('click', again);
      actions.append(play);
    }
  };
  draw();
  if (won || (coop && stats.waves >= 5)) confetti(root);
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
