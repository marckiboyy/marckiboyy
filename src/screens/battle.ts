/**
 * Battle screen (SCREENS.md §1–3): Pixi battlefield behind a DOM HUD.
 * Zones: opponent strip 7% · rival arena 26% · centre strip 6% · player arena 26% · command zone.
 * Variant A = spec command zone (mana · SUMMON · hero, then cards).
 * Variant B = thumb-first (cards on top, big SUMMON row at the bottom).
 */
import { Match, type MatchEvent, type SideId } from '../game/state';
import { RivalAi } from '../game/ai';
import { GUARDIAN_BY_ID } from '../game/units';
import { ENEMIES } from '../game/enemies';
import { upgradeCost } from '../game/economy';
import { isBossWave, waveGroups } from '../game/waves';
import { BattleRenderer, loadBattleAssets } from '../battle/renderer';
import { tileAt, tileCenter } from '../battle/geometry';
import { league, matchTalents, profile, saveProfile, uiTheme } from '../app/profile';
import { BIOME_BY_LEAGUE, type BiomeId } from '../battle/terrain';
import { ABILITY_TEXT, richText } from '../game/lore';
import type { ScreenCtx } from '../app/router';
import { button, deckCard, displayText, hearts, heroButton, manaCounter, popup, roundButton, speedButton, summonButton, toast, updateHeroButton, updateSummonButton } from '../ui/components';
import { sfx, haptic } from '../app/audio';

export const HERO_PORTRAIT = 'assets/hero/crystal-archer-queen-portrait.webp';
export const cardArt = (id: string) => `assets/cards/${id}-card.webp`;
const RIVAL_NAMES = ['Mossbeard', 'Kestrel', 'Lumi', 'Brannoc', 'Tilda', 'Orrin', 'Wisp', 'Galen'];
const ALLY_NAMES = ['Pip', 'Juniper', 'Bramble', 'Sora'];

export interface BattleHooks {
  /** Called every frame after the HUD refresh (tutorial uses this). */
  onFrame?: (b: BattleApi) => void;
  onEvents?: (b: BattleApi, ev: MatchEvent[]) => void;
}

export interface BattleApi {
  match: Match;
  root: HTMLElement;
  el: (name: 'summon' | 'hero' | 'cards' | 'mana' | 'board') => HTMLElement;
  card: (i: number) => HTMLElement;
  /** Centre of a player tile in root coordinates, plus tile size. */
  tilePoint: (i: number) => { x: number; y: number; size: number };
  setPaused: (p: boolean) => void;
  toast: (t: string) => void;
  end: () => void;
}

export function battleScreen(ctx: ScreenCtx, hooks: BattleHooks = {}, opts: { solo?: boolean; coop?: boolean; deck?: string[]; skipVs?: boolean } = {}): () => void {
  if (ctx.params.coop) opts = { ...opts, coop: true };
  const p = profile();
  const variant = (ctx.params.variant as 'A' | 'B') ?? p.variants.battle;
  const seed = (ctx.params.seed as number) ?? Math.floor(Math.random() * 1e9);
  const deck = opts.deck ?? p.deck;
  const rivalName = RIVAL_NAMES[seed % RIVAL_NAMES.length];
  const rivalLevels = Object.fromEntries(deck.map((d) => [d, Math.max(1, (p.cardLevels[d] ?? 1) + ((seed >> 3) % 3) - 1)]));
  const rivalName2 = opts.coop ? ALLY_NAMES[seed % ALLY_NAMES.length] : rivalName;
  const match = new Match({ seed, decks: [deck, deck], solo: opts.solo, coop: opts.coop, cardLevels: [p.cardLevels, rivalLevels], talents: [opts.solo ? {} : matchTalents(p), {}] });
  const ai = opts.solo ? null : new RivalAi({ side: 1, seed: seed ^ 0x5eed, skill: 0.5 });
  const root = ctx.root;
  root.classList.add(`battle-${variant}`);
  if (opts.solo) root.classList.add('is-solo');
  if (opts.coop) root.classList.add('is-coop');

  // ---------- DOM skeleton ----------
  root.innerHTML = `
    <div class="bf-canvas"></div>
    <div class="hud">
      <div class="z-opp">
        <div class="opp-left"></div>
        <div class="opp-deck"></div>
        <div class="opp-right"></div>
      </div>
      <div class="z-rival"><div class="incoming"></div></div>
      <div class="z-center">
        <div class="hearts-rival"></div>
        <div class="wave-pill"><span class="wave-label"></span><span class="wave-time display sm">0:00</span><div class="wave-bar"><i></i></div><span class="boss-label"></span></div>
        <div class="hearts-player"></div>
      </div>
      <div class="z-player"><div class="toasts"></div></div>
      <div class="z-cmd"></div>
    </div>
    <div class="overlay-layer"></div>`;
  const $ = <T extends HTMLElement = HTMLElement>(s: string) => root.querySelector(s) as T;
  const canvasHost = $('.bf-canvas');
  const cmd = $('.z-cmd');
  const overlay = $('.overlay-layer');

  // opponent strip
  const pauseBtn = roundButton('pause', 'purple', 'Pause');
  const speedBtn = speedButton(p.settings.speed);
  const oppAvatar = document.createElement('div');
  oppAvatar.className = 'opp-avatar';
  oppAvatar.innerHTML = `<div class="avatar-img"></div><span class="caption opp-name">${opts.solo ? 'Training' : rivalName2}</span>`;
  $('.opp-left').append(pauseBtn, oppAvatar);
  const oppHero = heroButton(HERO_PORTRAIT, 0);
  oppHero.classList.add('opp-hero');
  oppHero.disabled = true;
  $('.opp-right').append(oppHero, speedBtn);
  if (!opts.solo) {
    for (const d of deck) {
      const mini = document.createElement('div');
      mini.className = 'mini-card';
      mini.style.backgroundImage = `url(${cardArt(d)})`;
      mini.innerHTML = `<span class="display sm">${rivalLevels[d]}</span>`;
      $('.opp-deck').append(mini);
    }
  }

  // centre strip
  const rivalHearts = document.createElement('div');
  const playerHearts = document.createElement('div');
  $('.hearts-rival').append(rivalHearts);
  $('.hearts-player').append(playerHearts);

  // command zone
  const mana = manaCounter(100);
  const manaText = mana.querySelector('.display')!;
  let shownMana = 100;
  let hudDt = 0.016;
  mana.classList.add('cmd-mana');
  const summon = summonButton(10);
  const heroWrap = document.createElement('div');
  heroWrap.className = 'cmd-hero';
  const hero = heroButton(HERO_PORTRAIT, 0);
  const emote = document.createElement('button');
  emote.className = 'emote-btn';
  emote.type = 'button';
  emote.setAttribute('aria-label', 'Emotes');
  emote.innerHTML = '<span class="display sm">…</span>';
  heroWrap.append(emote, hero);
  const summonRow = document.createElement('div');
  summonRow.className = 'cmd-row cmd-summon-row';
  const summonSlot = document.createElement('div');
  summonSlot.className = 'summon-slot';
  summonSlot.append(summon);
  summonRow.append(mana, summonSlot, heroWrap);
  const cardsRow = document.createElement('div');
  cardsRow.className = 'cmd-row cmd-cards';
  if (variant === 'A') cmd.append(summonRow, cardsRow);
  else cmd.append(cardsRow, summonRow);

  let cards: HTMLElement[] = [];
  const cardLv: number[] = [];
  function renderCards(): void {
    const s = match.sides[0];
    // cards are rebuilt only when their level changes; affordability toggles in place
    deck.forEach((d, i) => {
      const lvl = s.upgrades[d];
      const cost = upgradeCost(lvl);
      if (cardLv[i] !== lvl) {
        const c = deckCard({ name: GUARDIAN_BY_ID[d].name, art: cardArt(d), level: cost === null ? 'MAX' : lvl, cost: cost ?? 0, rarity: GUARDIAN_BY_ID[d].rarity });
        c.style.setProperty('--i', String(i));
        c.addEventListener('click', () => doUpgrade(i));
        if (cards[i]) { c.classList.add('level-up'); cards[i].replaceWith(c); } else cardsRow.append(c);
        cards[i] = c;
        cardLv[i] = lvl;
      }
      cards[i].classList.toggle('is-affordable', cost !== null && s.mana >= cost);
      cards[i].classList.toggle('is-unaffordable', cost !== null && s.mana < cost);
    });
  }

  // ---------- renderer ----------
  const renderer = new BattleRenderer();
  if (profile().settings.reducedMotion) renderer.reduced = true;
  renderer.biome = (BIOME_BY_LEAGUE.includes(ctx.params.biome as BiomeId) ? ctx.params.biome : BIOME_BY_LEAGUE[league(p.trophies).index]) as BiomeId;
  root.dataset.biome = renderer.biome;
  renderer.boardStyle = uiTheme(p);
  let disposed = false;
  let paused = !opts.skipVs;
  let speed: 1 | 2 = p.settings.speed;
  let ended = false;
  let last = performance.now();
  let raf = 0;

  function layout(): void {
    const r = root.getBoundingClientRect();
    const rel = (el: HTMLElement) => {
      const b = el.getBoundingClientRect();
      return { x: b.left - r.left, y: b.top - r.top, w: b.width, h: b.height };
    };
    renderer.layout(rel($('.z-rival')), rel($('.z-player')), rel($('.z-center')), { w: r.width, h: r.height });
    renderer.drawBuffs(match);
    renderer.manaTarget = () => {
      const b = mana.getBoundingClientRect();
      return { x: b.left - r.left + b.height / 2, y: b.top - r.top + b.height / 2 };
    };
  }

  // ---------- actions ----------
  function showToast(t: string): void {
    const holder = $('.toasts');
    holder.innerHTML = '';
    holder.append(toast(t));
  }

  function doSummon(): void {
    if (ended) return;
    const res = match.summon(0);
    if (!res.ok) {
      summon.classList.remove('shake');
      void summon.offsetWidth;
      summon.classList.add('shake');
      showToast(res.reason === 'boardFull' ? 'Merge first!' : 'Not enough mana');
      haptic(30);
      return;
    }
    sfx('summon');
    haptic(10);
  }

  function doUpgrade(i: number): void {
    if (ended) return;
    const res = match.upgrade(0, deck[i]);
    if (!res.ok) {
      const c = cards[i];
      c.classList.remove('shake');
      void c.offsetWidth;
      c.classList.add('shake');
      showToast(res.reason === 'maxLevel' ? 'Already MAX' : 'Not enough mana');
      return;
    }
    sfx('upgrade');
  }

  function doHero(): void {
    const res = match.useHero(0);
    if (res.ok) {
      sfx('hero');
      haptic(40);
    }
  }

  cmd.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    if (t.closest('.btn-summon')) doSummon();
    else if (t.closest('.cmd-hero .hero-btn')) doHero();
    else if (t.closest('.emote-btn')) showEmotes();
  });

  function showEmotes(): void {
    const list = ['Nice!', 'Good luck!', 'Oops!', 'Well played'];
    const bar = document.createElement('div');
    bar.className = 'emote-bar';
    for (const l of list) {
      const b = button(l, { variant: 'purple', size: 'sm' });
      b.addEventListener('click', () => {
        bar.remove();
        const bubble = document.createElement('div');
        bubble.className = 'emote-bubble display sm';
        bubble.textContent = l;
        $('.z-player').append(bubble);
        setTimeout(() => bubble.remove(), 1600);
      });
      bar.append(b);
    }
    overlay.append(bar);
    setTimeout(() => bar.remove(), 4000);
  }

  // speed / pause
  speedBtn.addEventListener('click', () => setSpeed(speed === 1 ? 2 : 1));
  function setSpeed(s: 1 | 2): void {
    speed = s;
    speedBtn.querySelector('.display')!.textContent = `${s}x`;
    speedBtn.setAttribute('aria-label', `Speed ${s}x`);
    saveProfile((pp) => (pp.settings.speed = s));
  }
  pauseBtn.addEventListener('click', () => openPause());

  function openPause(): void {
    if (ended) return;
    paused = true;
    const body = document.createElement('div');
    body.className = 'pause-body';
    const st = profile().settings;
    const slider = (label: string, key: 'music' | 'sfx') => {
      const row = document.createElement('label');
      row.className = 'set-row';
      row.innerHTML = `<span class="display sm">${label}</span>`;
      const inp = document.createElement('input');
      inp.type = 'range';
      inp.min = '0';
      inp.max = '1';
      inp.step = '0.05';
      inp.value = String(st[key]);
      inp.addEventListener('input', () => saveProfile((pp) => (pp.settings[key] = Number(inp.value))));
      row.append(inp);
      return row;
    };
    const toggle = (label: string, get: () => boolean, set: (v: boolean) => void) => {
      const row = document.createElement('label');
      row.className = 'set-row';
      row.innerHTML = `<span class="display sm">${label}</span>`;
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'toggle';
      const paint = () => { b.classList.toggle('on', get()); b.textContent = get() ? 'ON' : 'OFF'; };
      b.addEventListener('click', () => { set(!get()); paint(); });
      paint();
      row.append(b);
      return row;
    };
    const resume = button('Resume', { variant: 'green', size: 'lg' });
    const forfeit = button('Forfeit', { variant: 'red' });
    body.append(
      slider('Music', 'music'), slider('Sound', 'sfx'),
      toggle('Vibration', () => profile().settings.vibration, (v) => saveProfile((pp) => (pp.settings.vibration = v))),
      toggle('Speed 2x', () => speed === 2, (v) => setSpeed(v ? 2 : 1)),
      toggle('Reduce motion', () => profile().settings.reducedMotion, (v) => { saveProfile((pp) => (pp.settings.reducedMotion = v)); renderer.reduced = v; }),
      resume, forfeit,
    );
    const pop = popup('PAUSED', [body], () => (paused = false));
    resume.addEventListener('click', () => { pop.remove(); paused = false; });
    forfeit.addEventListener('click', () => {
      const cb = document.createElement('div');
      cb.className = 'pause-body';
      const q = displayText('Forfeit match?', 'md');
      const row = document.createElement('div');
      row.className = 'btn-row';
      const yes = button('Yes', { variant: 'red' });
      const no = button('No', { variant: 'green', size: 'lg' }); // "No" is primary-styled to prevent accidents
      row.append(yes, no);
      cb.append(q, row);
      const confirm = popup('FORFEIT', [cb]);
      no.addEventListener('click', () => confirm.remove());
      yes.addEventListener('click', () => {
        confirm.remove();
        pop.remove();
        match.sides[0].hearts = 0;
        paused = false;
      });
      overlay.append(confirm);
    });
    overlay.append(pop);
  }

  // ---------- board input: drag or tap-tap merge ----------
  let drag: { tile: number; sx: number; sy: number; moved: boolean } | null = null;
  let selected: number | null = null;
  function localPt(e: PointerEvent) {
    const r = canvasHost.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }
  function partnersFor(tile: number | null): number[] {
    return tile === null ? [] : match.mergePartners(0, tile);
  }
  function setSel(tile: number | null): void {
    selected = tile;
    renderer.setPartners(partnersFor(tile), tile);
  }
  const onDown = (e: PointerEvent) => {
    if (ended || paused) return;
    const pt = localPt(e);
    const tile = tileAt(renderer.geoms[0], pt.x, pt.y);
    if (tile === null || !match.sides[0].tiles[tile]) {
      if (selected !== null) setSel(null);
      return;
    }
    if (selected !== null && selected !== tile && match.canMerge(0, selected, tile)) {
      merge(selected, tile);
      setSel(null);
      return;
    }
    drag = { tile, sx: pt.x, sy: pt.y, moved: false };
    clearTimeout(pressTimer);
    pressTimer = window.setTimeout(() => {
      if (!drag || drag.moved || drag.tile !== tile) return;
      const u = match.sides[0].tiles[tile];
      if (!u) return;
      renderer.liftUnit(tile, false);
      renderer.setPartners([], null);
      drag = null;
      showTip(u.def, u.rank, api.tilePoint(tile));
    }, 380);
    renderer.liftUnit(tile, true);
    renderer.setPartners(partnersFor(tile), null);
    canvasHost.setPointerCapture(e.pointerId);
  };
  const onMove = (e: PointerEvent) => {
    if (!drag) return;
    const pt = localPt(e);
    if (Math.hypot(pt.x - drag.sx, pt.y - drag.sy) > 8) { drag.moved = true; clearTimeout(pressTimer); }
    if (drag.moved) renderer.dragUnitTo(drag.tile, { x: pt.x, y: pt.y - 10 });
  };
  const onUp = (e: PointerEvent) => {
    clearTimeout(pressTimer);
    if (tipEl) { hideTip(); return; }
    if (!drag) return;
    const d = drag;
    drag = null;
    renderer.liftUnit(d.tile, false);
    renderer.dragUnitTo(d.tile, null);
    const pt = localPt(e);
    const tile = tileAt(renderer.geoms[0], pt.x, pt.y);
    if (d.moved) {
      if (tile !== null && match.canMerge(0, d.tile, tile)) merge(d.tile, tile);
      setSel(null);
    } else {
      setSel(selected === d.tile ? null : d.tile); // tap: select, then tap a partner
    }
  };
  function merge(from: number, to: number): void {
    if (match.merge(0, from, to).ok) {
      sfx('merge');
      haptic(15);
    }
  }
  // ---------- long-press tooltips (units on board + cards in the command zone) ----------
  let pressTimer = 0;
  let tipEl: HTMLElement | null = null;
  let suppressClick = false;
  function showTip(def: string, rank: number | null, at: { x: number; y: number; size: number }): void {
    hideTip();
    const g = GUARDIAN_BY_ID[def];
    const sd = match.sides[0];
    const u = { uid: 0, def, rank: rank ?? 1, cooldown: 0, facing: 0, petrifiedFor: 0, marked: false };
    const dmg = match.unitDamage(sd, u);
    const iv = match.unitInterval(sd, u);
    const t = document.createElement('div');
    t.className = 'tip';
    t.innerHTML = `<div class="tip-head"><div class="tip-art" style="background-image:url(${cardArt(def)})"></div><div><span class="display sm gold">${g.name}</span><br><span class="caption">${rank ? `Rank ${rank} · ` : ''}Upgrade Lv.${sd.upgrades[def]}</span></div></div>
      <p><b class="hl">${ABILITY_TEXT[def].title}:</b> ${richText(ABILITY_TEXT[def].text)}</p>
      <div class="tip-stats"><span><b>${Math.round(dmg)}</b>Damage</span><span><b>${iv.toFixed(2)}s</b>Interval</span><span><b>${(dmg / iv).toFixed(0)}</b>DPS</span></div>`;
    overlay.append(t);
    const rr = root.getBoundingClientRect();
    const w = t.offsetWidth;
    const h = t.offsetHeight;
    const left = Math.max(8, Math.min(rr.width - w - 8, at.x - w / 2));
    let top = at.y - at.size / 2 - h - 14;
    if (top < 8) { top = at.y + at.size / 2 + 14; t.classList.add('below'); }
    t.style.left = `${left}px`;
    t.style.top = `${top}px`;
    t.style.setProperty('--ax', `${at.x - left}px`);
    tipEl = t;
    haptic(12);
    sfx('tick');
  }
  function hideTip(): void {
    tipEl?.remove();
    tipEl = null;
  }
  cardsRow.addEventListener('pointerdown', (e) => {
    const c = (e.target as HTMLElement).closest('.deck-card') as HTMLElement | null;
    if (!c) return;
    const i = cards.indexOf(c);
    if (i < 0) return;
    clearTimeout(pressTimer);
    pressTimer = window.setTimeout(() => {
      const b = c.getBoundingClientRect();
      const rr = root.getBoundingClientRect();
      suppressClick = true;
      showTip(deck[i], null, { x: b.left - rr.left + b.width / 2, y: b.top - rr.top + b.height / 2, size: b.height });
    }, 380);
  });
  const endCardPress = () => { clearTimeout(pressTimer); if (tipEl) setTimeout(hideTip, 60); };
  cardsRow.addEventListener('pointerup', endCardPress);
  cardsRow.addEventListener('pointercancel', endCardPress);
  cardsRow.addEventListener('pointerleave', endCardPress);
  cardsRow.addEventListener('contextmenu', (e) => e.preventDefault());
  cardsRow.addEventListener('click', (e) => {
    if (!suppressClick) return;
    suppressClick = false;
    e.stopPropagation();
  }, true);

  canvasHost.addEventListener('pointerdown', onDown);
  canvasHost.addEventListener('pointermove', onMove);
  canvasHost.addEventListener('pointerup', onUp);
  canvasHost.addEventListener('pointercancel', onUp);

  // ---------- HUD refresh ----------
  let lastMana = 100;
  let lastSummonKey = '';
  let lastHeroCharge = -1;
  let heartsKey = '';
  function refreshHud(): void {
    const s = match.sides[0];
    const r = match.sides[1];
    // mana rolls toward its value; gains pop, spends dip
    if (s.mana !== lastMana) {
      mana.classList.remove('gain', 'spend');
      void mana.offsetWidth;
      mana.classList.add(s.mana > lastMana ? 'gain' : 'spend');
      lastMana = s.mana;
    }
    if (Math.round(shownMana) !== s.mana) {
      shownMana += (s.mana - shownMana) * Math.min(1, hudDt * 14);
      if (Math.abs(s.mana - shownMana) < 0.5) shownMana = s.mana;
      manaText.textContent = String(Math.round(shownMana));
    }
    const cost = match.summonCost(0);
    const full = s.tiles.every(Boolean);
    const state = full ? 'full' : s.mana >= cost ? 'affordable' : 'unaffordable';
    const sk = `${cost}:${state}`;
    if (sk !== lastSummonKey) {
      lastSummonKey = sk;
      updateSummonButton(summon, cost, state);
    }
    const charge = Math.round(s.heroCharge * 50) / 50;
    if (charge !== lastHeroCharge) {
      lastHeroCharge = charge;
      if (updateHeroButton(hero, s.heroCharge)) {
        hero.classList.remove('ready-burst');
        void hero.offsetWidth;
        hero.classList.add('ready-burst');
        haptic(25);
      }
      oppHero.style.setProperty('--charge', String(r.heroCharge));
    }
    const hk = `${s.hearts}:${r.hearts}`;
    if (hk !== heartsKey) {
      heartsKey = hk;
      playerHearts.innerHTML = '';
      rivalHearts.innerHTML = '';
      if (match.solo) {
        const crystal = document.createElement('div');
        crystal.className = 'crystal-hp';
        crystal.innerHTML = `<span class="caption">CRYSTAL</span><span class="display sm">${s.hearts}/10</span>`;
        playerHearts.append(crystal);
      } else {
        const you = document.createElement('span');
        you.className = 'caption who';
        you.textContent = 'YOU';
        const rv = document.createElement('span');
        rv.className = 'caption who';
        rv.textContent = match.coop ? 'ALLY' : 'RIVAL';
        if (match.coop) {
          you.textContent = 'TEAM';
          rivalHearts.append(rv);
          playerHearts.append(hearts(s.hearts, 5), you);
        } else {
          rivalHearts.append(rv, hearts(r.hearts));
          playerHearts.append(hearts(s.hearts), you);
        }
        root.querySelectorAll('.z-center .hearts').forEach((h) => { h.classList.remove('hit'); void (h as HTMLElement).offsetWidth; });
      }
    }
    renderCards();
    // wave pill
    const waveLabel = $('.wave-label');
    const bossLabel = $('.boss-label');
    const bar = $('.wave-bar > i');
    if (match.phase === 'countdown') {
      waveLabel.innerHTML = '<span class="display sm">GET READY</span>';
      bar.style.width = '0%';
    } else {
      waveLabel.innerHTML = `<span class="display sm">WAVE ${match.wave}</span>`;
      const total = waveGroups(match.wave).reduce((a, g) => a + g.count, 0) * (match.solo ? 1 : 2);
      const left = match.sides.reduce((a, x) => a + x.pending.length + x.mobs.filter((m) => m.generation === 0).length, 0);
      const boss = match.sides[0].mobs.find((m) => ENEMIES[m.def].boss);
      if (boss) {
        bar.style.width = `${(boss.hp / boss.maxHp) * 100}%`;
        bar.parentElement!.classList.add('is-boss');
        bossLabel.innerHTML = `<span class="caption">${ENEMIES[boss.def].name}${match.bossTelegraph ? ' · PETRIFY!' : ''}</span>`;
      } else {
        bar.parentElement!.classList.remove('is-boss');
        bar.style.width = `${Math.max(0, Math.min(1, 1 - left / Math.max(1, total))) * 100}%`;
        const nextBoss = Math.ceil(match.wave / 5) * 5 === match.wave ? match.wave + 5 : Math.ceil(match.wave / 5) * 5;
        bossLabel.innerHTML = `<span class="caption">Boss in ${nextBoss - match.wave}</span>`;
      }
    }
    const secs = Math.floor(match.time);
    if (secs !== lastSecs) {
      lastSecs = secs;
      $('.wave-time').textContent = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
    }
    $('.wave-pill').classList.toggle('boss', !!match.sides[0].mobs.find((m) => ENEMIES[m.def].boss));
    renderIncoming();
    renderCountdown();
  }
  let lastSecs = -1;

  // incoming-wave preview (collapsible, top-left over rival arena edge)
  const incoming = $('.incoming');
  let incomingOpen = true;
  let incomingKey = '';
  incoming.addEventListener('click', () => { incomingOpen = !incomingOpen; incomingKey = ''; renderIncoming(); });
  function renderIncoming(): void {
    const next = match.phase === 'wave' ? match.wave + 1 : match.wave + 1;
    const key = `${next}:${incomingOpen}`;
    if (key === incomingKey) return;
    incomingKey = key;
    const groups = waveGroups(next);
    incoming.classList.toggle('closed', !incomingOpen);
    incoming.innerHTML = `<span class="caption">NEXT${isBossWave(next) ? ' · BOSS' : ''}</span>`;
    if (!incomingOpen) return;
    const grid = document.createElement('div');
    grid.className = 'inc-grid';
    for (const g of groups.slice(0, 4)) {
      const cell = document.createElement('div');
      cell.className = 'inc-cell';
      const src = { slime: 'slime-idle', imp: 'imp-runner-idle', brute: 'brute-idle', gloomhorn: 'gloomhorn-boss-idle' }[g.enemy];
      cell.innerHTML = `<img alt="" src="assets/enemies/${src}@3x.webp"><span class="display sm">×${g.count}</span>`;
      grid.append(cell);
    }
    incoming.append(grid);
  }

  let countdownShown = -1;
  const cdEl = document.createElement('div');
  cdEl.className = 'countdown display xl';
  overlay.append(cdEl);
  function renderCountdown(): void {
    if (match.phase !== 'countdown' || match.holdCountdown) {
      if (countdownShown !== -1) { cdEl.textContent = ''; countdownShown = -1; }
      return;
    }
    const n = Math.ceil(match.phaseTimer);
    if (n !== countdownShown && n > 0) {
      countdownShown = n;
      cdEl.textContent = String(n);
      cdEl.classList.remove('pop');
      void cdEl.offsetWidth;
      cdEl.classList.add('pop');
      sfx('tick');
    }
  }

  function banner(text: string, boss = false): void {
    const b = document.createElement('div');
    b.className = `wave-banner${boss ? ' boss' : ''}`;
    b.append(displayText(text, 'lg', boss));
    overlay.append(b);
    setTimeout(() => b.remove(), 1500);
  }

  // ---------- loop ----------
  const api: BattleApi = {
    match, root,
    el: (n) => ({ summon: summon as HTMLElement, hero: hero as HTMLElement, cards: cardsRow, mana, board: $('.z-player') })[n],
    card: (i) => cards[i],
    tilePoint: (i) => ({ ...tileCenter(renderer.geoms[0], i), size: renderer.geoms[0].tile }),
    setPaused: (v) => (paused = v),
    toast: showToast,
    end: () => finish(),
  };

  function frame(now: number): void {
    if (disposed) return;
    const realDt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!paused && !ended) {
      const dt = realDt * speed;
      ai?.update(match, dt);
      const ev = match.step(dt);
      if (ev.length) {
        renderer.handleEvents(match, ev);
        for (const e of ev) {
          if (e.type === 'waveStart') { banner(e.boss ? 'BOSS WAVE!' : `WAVE ${e.wave}`, e.boss); sfx(e.boss ? 'boss' : 'wave'); }
          if (e.type === 'leak' && e.side === 0) { haptic(60); sfx('leak'); root.classList.remove('hurt'); void root.offsetWidth; root.classList.add('hurt'); }
          if (e.type === 'petrifyMark' && e.side === 0 && e.tiles.length) showToast('Merge marked guardians!');
          if (e.type === 'kill' && e.side === 0) sfx('kill');
        }
        hooks.onEvents?.(api, ev);
        if (selected !== null) renderer.setPartners(partnersFor(selected), selected);
        if (match.phase === 'ended') finish();
      }
    }
    renderer.update(match, paused ? 0 : realDt * speed, paused ? 0 : realDt);
    hudDt = realDt;
    refreshHud();
    hooks.onFrame?.(api);
    raf = requestAnimationFrame(frame);
  }

  function finish(): void {
    if (ended) return;
    ended = true;
    const won = match.winner === 0;
    sfx(won ? 'victory' : 'defeat');
    setTimeout(() => {
      if (disposed) return;
      ctx.go('result', { won, solo: !!opts.solo, coop: !!opts.coop, rivalName: opts.solo ? 'Training' : rivalName2, stats: summarize(match), deck, rivalLevels });
    }, 900);
  }

  // ---------- VS screen, then countdown ----------
  function showVs(): void {
    const vs = document.createElement('div');
    vs.className = 'vs-screen';
    const pb = (name: string, sub: string, cls: string, lv: Record<string, number>) => {
      const b = document.createElement('div');
      b.className = `vs-banner ${cls}`;
      b.innerHTML = `<div class="vs-hero" style="background-image:url(${HERO_PORTRAIT})"></div><div class="vs-name"><span class="display md">${name}</span><span class="caption">${sub}</span></div>`;
      const dk = document.createElement('div');
      dk.className = 'vs-deck';
      for (const d of deck) {
        const m = document.createElement('div');
        m.className = 'mini-card';
        m.style.backgroundImage = `url(${cardArt(d)})`;
        m.innerHTML = `<span class="display sm">${lv[d] ?? 1}</span>`;
        dk.append(m);
      }
      b.append(dk);
      return b;
    };
    const diamond = document.createElement('div');
    diamond.className = 'vs-diamond';
    diamond.innerHTML = `<span class="display xl">${opts.coop ? '&amp;' : 'VS'}</span>`;
    if (opts.coop) vs.classList.add('coop');
    const boss = document.createElement('div');
    boss.className = 'vs-boss';
    boss.innerHTML = '<img alt="" src="assets/enemies/gloomhorn-boss-idle@3x.webp"><span class="caption">Boss every 5th wave: <b>Gloomhorn</b> · Petrify</span>';
    vs.append(pb(rivalName2, opts.coop ? 'Co-Op partner' : `${profile().trophies + ((seed >> 5) % 60) - 30 > 0 ? profile().trophies + ((seed >> 5) % 60) - 30 : 0} trophies`, 'top', rivalLevels), diamond, boss, pb(profile().name, `${profile().trophies} trophies`, 'bottom', p.cardLevels));
    overlay.append(vs);
    sfx('vs');
    setTimeout(() => {
      vs.classList.add('leave');
      setTimeout(() => vs.remove(), 300);
      paused = false;
    }, 1800);
  }

  // ---------- boot ----------
  void (async () => {
    await Promise.all([loadBattleAssets(deck), document.fonts.ready]);
    if (disposed) return;
    await renderer.init(canvasHost);
    if (disposed) { renderer.destroy(); return; }
    layout();
    renderCards();
    if (!opts.skipVs && !opts.solo) showVs();
    else paused = false;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  })();

  const onResize = () => renderer.app && requestAnimationFrame(() => !disposed && layout());
  window.addEventListener('resize', onResize);
  const onVis = () => { if (document.hidden && !ended && !paused) openPause(); };
  document.addEventListener('visibilitychange', onVis);
  const onKey = (e: KeyboardEvent) => {
    if (e.code === 'Space') { e.preventDefault(); doSummon(); }
    else if (/^Digit[1-5]$/.test(e.code)) doUpgrade(Number(e.code.slice(5)) - 1);
    else if (e.code === 'Escape') openPause();
    else if (e.code === 'KeyH') doHero();
  };
  window.addEventListener('keydown', onKey);

  if (hooks.onFrame || hooks.onEvents) (root as HTMLElement & { battle?: BattleApi }).battle = api;

  return () => {
    disposed = true;
    cancelAnimationFrame(raf);
    window.removeEventListener('resize', onResize);
    window.removeEventListener('keydown', onKey);
    document.removeEventListener('visibilitychange', onVis);
    if (renderer.app) renderer.destroy();
  };
}

export interface MatchSummary {
  waves: number;
  sides: { kills: number; merges: number; hearts: number; damageBy: Record<string, number> }[];
}

function summarize(m: Match): MatchSummary {
  return {
    waves: m.wave,
    sides: m.sides.map((s) => ({ kills: s.stats.kills, merges: s.stats.merges, hearts: s.hearts, damageBy: { ...s.stats.damageBy } })),
  };
}

export type { SideId };
