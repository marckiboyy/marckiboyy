/** Intro cutscene (≤7s, skippable) and scripted solo tutorial (SCREENS.md §10). */
import type { ScreenCtx } from '../app/router';
import { profile, saveProfile } from '../app/profile';
import { GUARDIANS } from '../game/units';
import { battleScreen, type BattleApi } from './battle';
import { button, displayText } from '../ui/components';
import { sfx } from '../app/audio';

export function introScreen(ctx: ScreenCtx): () => void {
  const root = ctx.root;
  root.classList.add('intro');
  root.innerHTML = `
    <div class="intro-sky"></div>
    <div class="intro-portal"></div>
    <div class="intro-figs"></div>
    <div class="intro-crystal"></div>
    <div class="intro-title"><span class="display xl gold">ShardGuard</span><span class="display lg">TD</span></div>
    <p class="intro-line caption"></p>`;
  const figs = root.querySelector('.intro-figs')!;
  GUARDIANS.forEach((g, i) => {
    const im = document.createElement('img');
    im.src = `assets/guardians/${g.id}-figure@3x.webp`;
    im.alt = '';
    im.style.setProperty('--i', String(i));
    figs.append(im);
  });
  const line = root.querySelector('.intro-line')!;
  const lines = ['The Rift has opened…', 'Guardians, assemble!', 'Protect the crystal!'];
  const timers = lines.map((t, i) => setTimeout(() => (line.textContent = t), 400 + i * 1900));
  const skip = button('Skip', { variant: 'purple', size: 'sm' });
  skip.classList.add('skip-btn');
  root.append(skip);
  let done = false;
  const finish = () => {
    if (done) return;
    done = true;
    saveProfile((p) => (p.introSeen = true));
    ctx.go(profile().tutorialDone ? 'lobby' : 'tutorial');
  };
  skip.addEventListener('click', finish);
  const end = setTimeout(finish, 6800);
  sfx('vs');
  return () => {
    timers.forEach(clearTimeout);
    clearTimeout(end);
  };
}

interface Step {
  text: string;
  focus?: 'summon' | 'board' | 'cards' | 'hero' | 'twins' | null;
  enter?: (b: BattleApi) => void;
  done: (b: BattleApi, ev: string[]) => boolean;
}

export function tutorialScreen(ctx: ScreenCtx): () => void {
  const root = ctx.root;
  let stepIdx = 0;
  let entered = -1;
  const layer = document.createElement('div');
  layer.className = 'tut-layer';
  const hole = document.createElement('div');
  hole.className = 'tut-hole';
  const bubble = document.createElement('div');
  bubble.className = 'tut-bubble';
  const arrow = document.createElement('div');
  arrow.className = 'tut-arrow';
  const dots = document.createElement('div');
  dots.className = 'tut-dots';
  const skip = button('Skip', { variant: 'purple', size: 'sm' });
  skip.classList.add('skip-btn');
  layer.append(hole, arrow, bubble, dots, skip);

  const steps: Step[] = [
    { text: 'Tap SUMMON to call a guardian to your board.', focus: 'summon', enter: (b) => { b.match.holdCountdown = true; }, done: (_b, ev) => ev.includes('summon') },
    {
      text: 'Summon one more guardian.', focus: 'summon',
      done: (b, ev) => {
        if (!ev.includes('summon')) return false;
        // Scripted: make sure the two guardians are twins so the merge step works
        const units = b.match.sides[0].tiles.filter(Boolean);
        if (units.length >= 2) units[1]!.def = units[0]!.def;
        return true;
      },
    },
    { text: 'Drag a guardian onto its twin to merge them into a stronger one. (Or tap one, then the other.)', focus: 'twins', done: (_b, ev) => ev.includes('merge') },
    { text: 'Tap a card to upgrade that guardian type for this battle.', focus: 'cards', enter: (b) => { b.match.sides[0].mana = Math.max(b.match.sides[0].mana, 120); }, done: (_b, ev) => ev.includes('upgrade') },
    { text: 'Monsters are coming! Guardians shoot on their own. Keep summoning and merging.', focus: null, enter: (b) => { b.match.holdCountdown = false; }, done: (b) => b.match.wave >= 1 && b.match.sides[0].stats.kills >= 4 },
    { text: 'Your hero is charged! Tap the hero to rain arrows.', focus: 'hero', enter: (b) => { b.match.sides[0].heroCharge = 1; }, done: (_b, ev) => ev.includes('hero') },
    { text: 'Great! Clear wave 2 to finish training.', focus: null, done: (b) => b.match.wave >= 3 },
  ];

  const place = (b: BattleApi) => {
    const s = steps[stepIdx];
    if (!s) return;
    const r = root.getBoundingClientRect();
    let t: { left: number; top: number; width: number; height: number; bottom: number } | null = null;
    if (s.focus === 'twins') {
      // frame the two matching guardians so the merge gesture is obvious
      const tiles = b.match.sides[0].tiles.map((u, i) => (u ? i : -1)).filter((i) => i >= 0).slice(0, 2);
      if (tiles.length === 2) {
        const pts = tiles.map((i) => b.tilePoint(i));
        const half = pts[0].size / 2;
        const left = Math.min(pts[0].x, pts[1].x) - half + r.left, top = Math.min(pts[0].y, pts[1].y) - half + r.top;
        const right = Math.max(pts[0].x, pts[1].x) + half + r.left, bottom = Math.max(pts[0].y, pts[1].y) + half + r.top;
        t = { left, top, width: right - left, height: bottom - top, bottom };
      }
    } else if (s.focus) t = b.el(s.focus).getBoundingClientRect();
    layer.classList.toggle('no-focus', !t);
    if (t) {
      const pad = 8;
      Object.assign(hole.style, { left: `${t.left - r.left - pad}px`, top: `${t.top - r.top - pad}px`, width: `${t.width + pad * 2}px`, height: `${t.height + pad * 2}px` });
      const above = t.top - r.top > r.height * 0.45;
      arrow.style.left = `${t.left - r.left + t.width / 2 - 16}px`;
      arrow.style.top = above ? `${t.top - r.top - 48}px` : `${t.bottom - r.top + 12}px`;
      arrow.classList.toggle('up', !above);
      bubble.style.top = above ? `${Math.max(8, t.top - r.top - 160)}px` : `${t.bottom - r.top + 64}px`;
    } else {
      bubble.style.top = `${r.height * 0.38}px`;
    }
  };

  const enterStep = (b: BattleApi) => {
    if (entered === stepIdx) return;
    entered = stepIdx;
    const s = steps[stepIdx];
    bubble.replaceChildren(displayText(s.text, 'sm'));
    dots.innerHTML = steps.map((_, i) => `<i class="${i < stepIdx ? 'done' : i === stepIdx ? 'now' : ''}"></i>`).join('');
    s.enter?.(b);
    layer.classList.toggle('passive', !s.focus);
  };

  const cleanup = battleScreen(ctx, {
    onFrame: (b) => {
      if (!layer.isConnected) root.append(layer);
      if (stepIdx < steps.length) {
        enterStep(b);
        place(b);
        if (steps[stepIdx].done(b, [])) advance(b);
      }
      // the crystal never breaks in training
      if (b.match.sides[0].hearts < 3) b.match.sides[0].hearts = Math.max(b.match.sides[0].hearts, 3);
    },
    onEvents: (b, ev) => {
      if (stepIdx >= steps.length) return;
      if (steps[stepIdx].done(b, ev.map((e) => e.type))) advance(b);
    },
  }, { solo: true, skipVs: true });

  function advance(b: BattleApi): void {
    stepIdx++;
    sfx('upgrade');
    if (stepIdx >= steps.length) {
      layer.remove();
      b.match.phase = 'ended';
      b.match.winner = 0;
      b.end();
    }
  }
  skip.addEventListener('click', () => {
    saveProfile((p) => (p.tutorialDone = true));
    ctx.go('lobby');
  });
  return cleanup;
}
