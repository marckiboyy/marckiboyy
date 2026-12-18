/**
 * Matchmaking: animated search, rotating tips, cancel. v1 pairs you with an AI
 * rival (PvP) or an AI ally (Co-Op) after a short search; the same screen will
 * front the real online queue later.
 */
import type { ScreenCtx } from '../app/router';
import { league, profile } from '../app/profile';
import { button, displayText, ribbon } from '../ui/components';
import { sfx, haptic } from '../app/audio';
import { richText } from '../game/lore';
import { reducedMotion } from '../ui/feel';
import { trophyIcon } from './result';

const TIPS = [
  'Merging two identical guardians of the same rank gives a {random} guardian one rank higher.',
  'Summon cost rises by {10} mana each time. Merge to make room instead of filling every slot.',
  'Every {5th} wave a Gloomhorn appears. Watch for its Petrify glow and spread your strongest units.',
  'Monsters you defeat cross the river to your rival with {+30%} HP.',
  'Hold a guardian or a card to see its ability and live stats.',
  'In-match upgrades boost every copy of that guardian on your board.',
  'Pick talents in the card detail at card level {4}, {6} and {8}.',
  'Your hero charges over time and with every kill. Save Arrow Rain for the boss!',
];

const CRYSTAL = `<svg viewBox="0 0 100 140"><defs><linearGradient id="mmc" x1="0" x2="1"><stop offset="0" stop-color="#d9b8ff"/><stop offset=".5" stop-color="#9B4DFF"/><stop offset="1" stop-color="#5a1fc0"/></linearGradient></defs>
<path d="M50 4 88 46 50 136 12 46z" fill="url(#mmc)" stroke="#2A1440" stroke-width="5" stroke-linejoin="round"/>
<path d="M50 4 32 46 50 136 12 46z" fill="#fff" opacity=".22"/><path d="M12 46h76" stroke="#2A1440" stroke-width="4"/>
<path d="M50 4 68 46 50 136" fill="none" stroke="#2A1440" stroke-width="2.5" opacity=".5"/>
<path d="M36 18 26 38" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".85"/></svg>`;

const TIP_ICON = `<svg viewBox="0 0 24 24"><path d="M12 2a7 7 0 0 0-4 12.7V18h8v-3.3A7 7 0 0 0 12 2z" fill="#F7BA4C" stroke="#2A1440" stroke-width="1.6"/><rect x="8.5" y="18.5" width="7" height="3" rx="1" fill="#CFC8B8" stroke="#2A1440" stroke-width="1.4"/><path d="M9.5 6.5a3.5 3.5 0 0 1 2.5-1.3" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/></svg>`;

export function matchmakingScreen(ctx: ScreenCtx): () => void {
  const coop = !!ctx.params.coop;
  const p = profile();
  const lg = league(p.trophies);
  const root = ctx.root;
  root.innerHTML = `<div class="mm-rays"></div>`;

  const title = document.createElement('div');
  title.className = 'mm-title';
  title.append(ribbon(coop ? 'CO-OP' : 'BATTLE', coop ? '' : 'gold'));
  const lgPill = document.createElement('div');
  lgPill.className = 'mm-league';
  lgPill.append(trophyIcon(), displayText(`${lg.name} · ${p.trophies}`, 'sm'));
  title.append(lgPill);

  const emblem = document.createElement('div');
  emblem.className = 'mm-emblem';
  emblem.innerHTML = `<div class="mm-ring r3"></div><div class="mm-ring"></div><div class="mm-ring r2"></div><div class="mm-crystal">${CRYSTAL}</div>`;
  for (let i = 0; i < 6; i++) {
    const sp = document.createElement('i');
    sp.className = 'mm-spark';
    sp.style.animationDelay = `${-i * 0.5}s`;
    sp.style.animationDuration = `${2.6 + (i % 3) * 0.6}s`;
    emblem.append(sp);
  }

  const status = document.createElement('div');
  status.className = 'mm-status';
  const label = displayText(coop ? 'Finding a partner' : 'Searching for opponent', 'md');
  label.classList.add('mm-dots');
  const timer = Object.assign(document.createElement('span'), { className: 'caption mm-timer', textContent: '0:00' });
  status.append(label, timer);

  const tip = document.createElement('div');
  tip.className = 'mm-tip';
  const dots = document.createElement('div');
  dots.className = 'mm-tip-dots';
  let tipIdx = Math.floor(Math.random() * TIPS.length);
  const drawTip = () => {
    tip.innerHTML = `<span class="tip-ic">${TIP_ICON}</span><span class="display sm gold">Tip</span><p>${richText(TIPS[tipIdx])}</p>`;
    dots.innerHTML = TIPS.map((_, i) => `<i class="${i === tipIdx ? 'on' : ''}"></i>`).join('');
  };
  drawTip();
  tip.addEventListener('click', () => { tipIdx = (tipIdx + 1) % TIPS.length; drawTip(); });

  const cancel = button('Cancel', { variant: 'red' });
  const bottom = document.createElement('div');
  bottom.className = 'mm-bottom';
  const tipWrap = document.createElement('div');
  tipWrap.style.width = '100%';
  tipWrap.style.display = 'flex';
  tipWrap.style.flexDirection = 'column';
  tipWrap.style.alignItems = 'center';
  tipWrap.append(tip, dots);
  bottom.append(tipWrap, cancel);

  root.append(title, emblem, status, bottom);

  const t0 = performance.now();
  const findAfter = (ctx.params.instant ? 400 : 2600 + Math.random() * 2200) * (reducedMotion() ? 0.6 : 1);
  let done = false;
  const clock = setInterval(() => {
    const s = Math.floor((performance.now() - t0) / 1000);
    timer.textContent = `0:${String(s).padStart(2, '0')}`;
  }, 250);
  const tipClock = setInterval(() => { tipIdx = (tipIdx + 1) % TIPS.length; drawTip(); }, 3800);
  const found = setTimeout(() => {
    if (done) return;
    done = true;
    root.classList.add('found');
    label.classList.remove('mm-dots');
    label.textContent = coop ? 'Partner found!' : 'Opponent found!';
    cancel.disabled = true;
    const fl = document.createElement('div');
    fl.className = 'mm-flash';
    root.append(fl);
    sfx('vs');
    haptic(30);
    setTimeout(() => ctx.go('battle', { coop }), 900);
  }, findAfter);
  cancel.addEventListener('click', () => {
    if (done) return;
    done = true;
    ctx.go('lobby');
  });

  return () => {
    done = true;
    clearInterval(clock);
    clearInterval(tipClock);
    clearTimeout(found);
  };
}
