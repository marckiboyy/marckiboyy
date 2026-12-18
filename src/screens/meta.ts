/**
 * Meta screens (SCREENS.md §5–9): lobby (variants A/B), collection/deck, card
 * detail, hero, shop, plus locked Events/Clan. No real-money purchases, no paid
 * random chests, no offer popups (v1 rules).
 */
import type { ScreenCtx, ScreenName } from '../app/router';
import { countUp, motes } from '../ui/feel';
import { paintScenery } from '../battle/terrain';
import { CARD_MAX_LEVEL, cardUpgradeCost, league, LEAGUES, profile, saveProfile, onProfile, type Profile } from '../app/profile';
import { GUARDIANS, GUARDIAN_BY_ID, type GuardianDef } from '../game/units';
import { HERO } from '../game/state';
import { button, currencyPill, deckCard, displayText, panel, popup, ribbon } from '../ui/components';
import { icon } from '../ui/icons';
import { HERO_PORTRAIT, cardArt } from './battle';
import { trophyIcon } from './result';
import { sfx } from '../app/audio';

export const HERO_NAME = 'Crystal Archer Queen';

const ABILITY_TEXT: Record<string, { title: string; text: string }> = {
  archer: { title: 'Critical Arrows', text: 'Arrows have a 20% chance to crit for 2.5× damage.' },
  'ember-mage': { title: 'Fireball', text: 'Fireballs splash 50% damage to nearby monsters.' },
  'frost-sprite': { title: 'Ice Shard', text: 'Ice shards slow the target to 60% speed for 1.5s.' },
  'stone-golem': { title: 'Heavy Stone', text: 'Thrown stones deal +50% damage to tanks and bosses.' },
  'storm-pixie': { title: 'Chain Lightning', text: 'Lightning jumps to 2 more monsters at 60% damage each.' },
};

// ---------- shared chrome ----------
function currencyBar(p: Profile): HTMLElement {
  const bar = document.createElement('div');
  bar.className = 'currency-bar';
  const lvl = document.createElement('div');
  lvl.className = 'player-chip';
  lvl.innerHTML = `<div class="avatar-img small"></div><div class="pc-text"><span class="display sm">${p.name}</span><span class="caption">${p.wins} wins</span></div>`;
  const right = document.createElement('div');
  right.className = 'cur-right';
  const gear = document.createElement('button');
  gear.type = 'button';
  gear.className = 'btn btn-round btn--purple gear';
  gear.setAttribute('aria-label', 'Settings');
  gear.innerHTML = `<span class="icon"><svg viewBox="0 0 24 24"><path d="M12 2l2 2.6 3.2-.6.9 3.1 3 1.3-1 3.1 1 3.1-3 1.3-.9 3.1-3.2-.6L12 22l-2-2.6-3.2.6-.9-3.1-3-1.3 1-3.1-1-3.1 3-1.3.9-3.1 3.2.6z" fill="#E8E4DA" stroke="#2A1440" stroke-width="1.5" stroke-linejoin="round"/><circle cx="12" cy="12" r="3.4" fill="#6C2BD9" stroke="#2A1440" stroke-width="1.5"/></svg></span>`;
  gear.addEventListener('click', () => settingsPopup());
  right.append(currencyPill('gold', p.gold), currencyPill('shard', p.shards), gear);
  bar.append(lvl, right);
  return bar;
}

/** Settings incl. the design-variant switches so the owner can compare layouts. */
export function settingsPopup(): void {
  const p = profile();
  const body = document.createElement('div');
  body.className = 'pause-body settings';
  const choice = (label: string, key: 'battle' | 'lobby') => {
    const row = document.createElement('div');
    row.className = 'set-row';
    row.innerHTML = `<span class="display sm">${label}</span>`;
    const seg = document.createElement('div');
    seg.className = 'segmented';
    for (const v of ['A', 'B'] as const) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `seg${p.variants[key] === v ? ' on' : ''}`;
      b.innerHTML = `<span class="display sm">${v}</span>`;
      b.addEventListener('click', () => {
        saveProfile((pp) => (pp.variants[key] = v));
        seg.querySelectorAll('.seg').forEach((x) => x.classList.toggle('on', x === b));
        if (key === 'lobby' && location.hash.startsWith('#lobby')) location.reload();
      });
      seg.append(b);
    }
    row.append(seg);
    return row;
  };
  const vol = (label: string, key: 'music' | 'sfx') => {
    const row = document.createElement('label');
    row.className = 'set-row';
    row.innerHTML = `<span class="display sm">${label}</span>`;
    const i = document.createElement('input');
    i.type = 'range'; i.min = '0'; i.max = '1'; i.step = '0.05'; i.value = String(p.settings[key]);
    i.addEventListener('input', () => saveProfile((pp) => (pp.settings[key] = Number(i.value))));
    row.append(i);
    return row;
  };
  const note = document.createElement('p');
  note.className = 'caption';
  note.textContent = 'Battle A: SUMMON row above the cards (spec). Battle B: cards on top, SUMMON at the bottom. Lobby A: hero panel. Lobby B: arena scene + big PLAY.';
  const replay = button('Replay tutorial', { variant: 'blue', size: 'sm' });
  replay.addEventListener('click', () => { saveProfile((pp) => { pp.tutorialDone = false; pp.introSeen = false; }); location.hash = ''; location.reload(); });
  const reset = button('Reset progress', { variant: 'red', size: 'sm' });
  reset.addEventListener('click', () => { localStorage.clear(); location.hash = ''; location.reload(); });
  const row = document.createElement('div');
  row.className = 'btn-row';
  row.append(replay, reset);
  const motion = document.createElement('div');
  motion.className = 'set-row';
  motion.innerHTML = '<span class="display sm">Reduce motion</span>';
  const mt = document.createElement('button');
  mt.type = 'button';
  mt.className = 'toggle';
  const paint = () => { const on = profile().settings.reducedMotion; mt.classList.toggle('on', on); mt.textContent = on ? 'ON' : 'OFF'; };
  mt.addEventListener('click', () => { saveProfile((pp) => (pp.settings.reducedMotion = !pp.settings.reducedMotion)); paint(); });
  paint();
  motion.append(mt);
  body.append(choice('Battle layout', 'battle'), choice('Lobby layout', 'lobby'), note, vol('Music', 'music'), vol('Sound', 'sfx'), motion, row);
  document.body.append(popup('SETTINGS', [body]));
}

const NAV: { id: ScreenName; label: string; glyph: string; unlock: (p: Profile) => boolean; hint: string }[] = [
  { id: 'shop', label: 'Shop', glyph: 'gold', unlock: (p) => p.wins + p.losses >= 1, hint: 'Play 1 battle' },
  { id: 'collection', label: 'Cards', glyph: 'cards', unlock: (p) => p.tutorialDone, hint: 'Finish the tutorial' },
  { id: 'lobby', label: 'Battle', glyph: 'swords', unlock: () => true, hint: '' },
  { id: 'clan', label: 'Clan', glyph: 'clan', unlock: (p) => p.wins >= 5, hint: 'Win 5 battles' },
  { id: 'events', label: 'Events', glyph: 'star', unlock: (p) => p.wins >= 3, hint: 'Win 3 battles' },
];

const NAV_ICONS: Record<string, string> = {
  gold: '',
  cards: `<svg viewBox="0 0 24 24"><rect x="3" y="5" width="11" height="15" rx="2" fill="#9B4DFF" stroke="#2A1440" stroke-width="1.6" transform="rotate(-10 8 12)"/><rect x="9" y="4" width="11" height="15" rx="2" fill="#35B6FF" stroke="#2A1440" stroke-width="1.6" transform="rotate(8 14 12)"/><path d="M12 9l2 3-2 3-2-3z" fill="#fff"/></svg>`,
  swords: `<svg viewBox="0 0 24 24"><path d="M4 3l10 10-2 2L2 5V3zM20 3h2v2L12 15l-2-2z" fill="#E8E4DA" stroke="#2A1440" stroke-width="1.5"/><path d="M6 15l3 3-3 3-3-3zM18 15l3 3-3 3-3-3z" fill="#F7BA4C" stroke="#2A1440" stroke-width="1.5"/></svg>`,
  clan: `<svg viewBox="0 0 24 24"><path d="M12 2l8 3v6c0 5-3.5 9-8 11-4.5-2-8-6-8-11V5z" fill="#35B6FF" stroke="#2A1440" stroke-width="1.6"/><circle cx="12" cy="10" r="3" fill="#fff" stroke="#2A1440" stroke-width="1.2"/><path d="M7 17c1-2.5 3-3.5 5-3.5s4 1 5 3.5" fill="#fff" stroke="#2A1440" stroke-width="1.2"/></svg>`,
  star: `<svg viewBox="0 0 24 24"><path d="M12 2l3 6.5 7 .8-5.2 4.8 1.4 7-6.2-3.6-6.2 3.6 1.4-7L2 9.3l7-.8z" fill="#F7BA4C" stroke="#2A1440" stroke-width="1.6" stroke-linejoin="round"/></svg>`,
};

function bottomNav(ctx: ScreenCtx, active: ScreenName): HTMLElement {
  const p = profile();
  const nav = document.createElement('nav');
  nav.className = 'bottom-nav';
  for (const n of NAV) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `nav-tab${n.id === active ? ' active' : ''}${n.id === 'lobby' ? ' center' : ''}`;
    const unlocked = n.unlock(p);
    if (!unlocked) b.classList.add('locked');
    const ic = n.glyph === 'gold' ? icon('gold') : Object.assign(document.createElement('span'), { className: 'icon', innerHTML: NAV_ICONS[n.glyph] });
    const lbl = Object.assign(document.createElement('span'), { className: 'caption', textContent: n.label });
    b.append(ic, lbl);
    if (!unlocked) b.append(Object.assign(icon('lock'), { className: 'icon nav-lock' }));
    b.addEventListener('click', () => {
      sfx('tap');
      if (!unlocked) return lockedPopup(n.label, n.hint);
      if (n.id !== active) ctx.go(n.id);
    });
    nav.append(b);
  }
  return nav;
}

function lockedPopup(name: string, hint: string): void {
  const body = document.createElement('div');
  body.className = 'pause-body';
  body.append(icon('lock', 'big-lock'), displayText(`${name} is locked`, 'md'), Object.assign(document.createElement('p'), { className: 'caption', textContent: `Unlocks: ${hint}.` }));
  const ok = button('OK', { variant: 'green' });
  body.append(ok);
  const pop = popup('LOCKED', [body]);
  ok.addEventListener('click', () => pop.remove());
  document.body.append(pop);
}

function chrome(ctx: ScreenCtx, active: ScreenName, content: HTMLElement): () => void {
  const root = ctx.root;
  root.classList.add('meta');
  const top = document.createElement('div');
  top.className = 'meta-top';
  top.append(currencyBar(profile()));
  const main = document.createElement('main');
  main.className = 'meta-main';
  main.append(content);
  root.append(motes(), top, main, bottomNav(ctx, active));
  let shown = { gold: profile().gold, shards: profile().shards };
  return onProfile((p) => {
    top.replaceChildren(currencyBar(p));
    // roll the currency numbers instead of jumping
    const pills = top.querySelectorAll<HTMLElement>('.pill .display');
    if (pills[0] && shown.gold !== p.gold) countUp(pills[0], shown.gold, p.gold);
    if (pills[1] && shown.shards !== p.shards) countUp(pills[1], shown.shards, p.shards);
    shown = { gold: p.gold, shards: p.shards };
  });
}

function deckRow(p: Profile, withProgress = true): HTMLElement {
  const row = document.createElement('div');
  row.className = 'deck-row';
  for (const d of p.deck) {
    const lvl = p.cardLevels[d] ?? 1;
    const c = deckCard({ name: GUARDIAN_BY_ID[d].name, art: cardArt(d), level: lvl >= CARD_MAX_LEVEL ? 'MAX' : lvl, rarity: GUARDIAN_BY_ID[d].rarity, state: 'normal' });
    c.querySelector('.upgrade')!.replaceChildren(progressBar(p, d, withProgress));
    c.addEventListener('click', () => cardDetail(d));
    row.append(c);
  }
  return row;
}

function progressBar(p: Profile, id: string, show: boolean): HTMLElement {
  const lvl = p.cardLevels[id] ?? 1;
  const cost = cardUpgradeCost(lvl);
  const have = p.cardCopies[id] ?? 0;
  const bar = document.createElement('div');
  bar.className = 'copy-bar';
  if (!cost) {
    bar.innerHTML = '<span class="display sm">MAX</span>';
    return bar;
  }
  const ready = have >= cost.copies && p.gold >= cost.gold;
  bar.classList.toggle('ready', ready);
  bar.innerHTML = `<i style="width:${Math.min(100, (have / Math.max(1, cost.copies)) * 100)}%"></i><span class="caption">${show ? `${have}/${cost.copies}` : ''}</span>`;
  if (ready) bar.prepend(icon('upgrade', 'ready-arrow'));
  return bar;
}

// ---------- Lobby ----------
export function lobbyScreen(ctx: ScreenCtx): () => void {
  const p = profile();
  const variant = (ctx.params.variant as 'A' | 'B') ?? p.variants.lobby;
  const c = document.createElement('div');
  c.className = `lobby lobby-${variant}`;
  const lg = league(p.trophies);

  const leagueBadge = document.createElement('button');
  leagueBadge.type = 'button';
  leagueBadge.className = 'league-badge';
  const pct = lg.next ? ((p.trophies - lg.min) / (lg.next - lg.min)) * 100 : 100;
  leagueBadge.innerHTML = `<div class="lg-emblem"><span class="display md">${lg.index + 1}</span></div><div class="lg-info"><span class="display sm">${lg.name}</span><div class="lg-bar"><i style="width:${pct}%"></i></div><span class="caption lg-tr"></span></div>`;
  leagueBadge.querySelector('.lg-tr')!.append(trophyIcon(), document.createTextNode(` ${p.trophies}${lg.next ? ` / ${lg.next}` : ''}`));
  leagueBadge.addEventListener('click', () => leaguePopup(p.trophies));

  const pvp = button('BATTLE', { variant: 'gold', size: 'lg' });
  pvp.classList.add('play-btn');
  pvp.addEventListener('click', () => { sfx('tap'); ctx.go(p.tutorialDone ? 'battle' : 'tutorial'); });
  const pvpSub = document.createElement('span');
  pvpSub.className = 'caption play-sub';
  pvpSub.textContent = 'vs AI rival · online PvP coming soon';
  const coop = button('Co-Op', { variant: 'blue', state: 'disabled' });
  coop.classList.add('coop-btn');
  coop.addEventListener('click', () => lockedPopup('Co-Op', 'coming in a later version'));

  const heroCard = document.createElement('button');
  heroCard.type = 'button';
  heroCard.className = 'hero-card';
  heroCard.innerHTML = `<div class="hero-art" style="background-image:url(${HERO_PORTRAIT})"></div><span class="hero-lv display sm">Lv.${p.heroLevel}</span>`;
  heroCard.addEventListener('click', () => heroPopup());

  if (variant === 'A') {
    // Spec layout: hero panel (art + level + deck with progress), then PvP + Co-Op, league badge
    const hp = document.createElement('div');
    hp.className = 'hero-panel';
    const info = document.createElement('div');
    info.className = 'hp-info';
    info.append(displayText(HERO_NAME, 'sm', true), Object.assign(document.createElement('span'), { className: 'caption', textContent: `Arrow rain · charges in ~${Math.round(1 / HERO.chargePerSecond)}s` }));
    const edit = button('Edit deck', { variant: 'purple', size: 'sm' });
    edit.classList.add('edit-deck');
    edit.addEventListener('click', () => (p.tutorialDone ? ctx.go('collection') : lockedPopup('Deck', 'Finish the tutorial')));
    info.append(edit);
    hp.append(heroCard, info, deckRow(p));
    const actions = document.createElement('div');
    actions.className = 'lobby-actions';
    actions.append(pvp, pvpSub, coop);
    // record + next league: fills the space between deck and the thumb-zone BATTLE button
    const rec = document.createElement('div');
    rec.className = 'record-row';
    const games = p.wins + p.losses;
    const nextL = LEAGUES[lg.index + 1];
    const cell = (v: string, l: string) => `<div class="rec-cell"><span class="display md">${v}</span><span class="caption">${l}</span></div>`;
    rec.innerHTML =
      cell(String(p.wins), 'Wins') +
      cell(String(p.losses), 'Losses') +
      cell(games ? `${Math.round((p.wins / games) * 100)}%` : '–', 'Win rate') +
      cell(nextL ? String(nextL.min - p.trophies) : '–', nextL ? `to ${nextL.name}` : 'Top league');
    c.append(leagueBadge, hp, rec, actions);
  } else {
    // Variant B: arena scene first, one huge PLAY, compact deck strip
    const scene = document.createElement('div');
    scene.className = 'arena-scene';
    scene.innerHTML = `<div class="logo"><span class="display xl gold">ShardGuard</span><span class="display lg">TD</span></div>`;
    // painted landscape behind the logo and guardians (same painter as the battlefield)
    const bgCanvas = document.createElement('canvas');
    bgCanvas.className = 'scene-bg';
    scene.prepend(bgCanvas);
    requestAnimationFrame(() => {
      const r = scene.getBoundingClientRect();
      if (!r.width) return;
      const painted = paintScenery(Math.round(r.width), Math.round(r.height), Math.min(devicePixelRatio || 1, 2));
      bgCanvas.width = painted.width;
      bgCanvas.height = painted.height;
      bgCanvas.getContext('2d')!.drawImage(painted, 0, 0);
    });
    const figs = document.createElement('div');
    figs.className = 'scene-figs';
    for (const g of GUARDIANS) {
      const im = document.createElement('img');
      im.src = `assets/guardians/${g.id}-figure@3x.webp`;
      im.alt = g.name;
      figs.append(im);
    }
    scene.append(figs, leagueBadge);
    const strip = document.createElement('div');
    strip.className = 'deck-strip';
    strip.append(heroCard, deckRow(p, false));
    c.append(scene, pvp, pvpSub, strip);
  }
  const off = chrome(ctx, 'lobby', c);
  return off;
}

function leaguePopup(trophies: number): void {
  const body = document.createElement('div');
  body.className = 'league-road';
  for (const [i, l] of LEAGUES.entries()) {
    const r = document.createElement('div');
    r.className = `road-step${trophies >= l.min ? ' done' : ''}`;
    r.innerHTML = `<div class="lg-emblem"><span class="display sm">${i + 1}</span></div><span class="display sm">${l.name}</span><span class="caption">${l.min}+</span>`;
    body.append(r);
  }
  document.body.append(popup('LEAGUES', [body]));
}

// ---------- Collection / deck ----------
export function collectionScreen(ctx: ScreenCtx): () => void {
  const p = profile();
  const c = document.createElement('div');
  c.className = 'collection';
  let tab: 'units' | 'hero' = (ctx.params.tab as 'units' | 'hero') ?? 'units';
  let filter: string = 'all';

  const render = () => {
    c.innerHTML = '';
    const deckPanel = panel('DECK', []);
    deckPanel.classList.add('deck-panel');
    const slots = document.createElement('div');
    slots.className = 'deck-slots';
    for (let i = 1; i <= 5; i++) {
      const s = document.createElement('button');
      s.type = 'button';
      s.className = `slot${i === 1 ? ' active' : ''}`;
      s.innerHTML = `<span class="display sm">${i}</span>`;
      if (i > 1) s.addEventListener('click', () => lockedPopup(`Deck slot ${i}`, 'collect more guardians'));
      slots.append(s);
    }
    const dr = document.createElement('div');
    dr.className = 'deck-with-hero';
    const hc = document.createElement('button');
    hc.type = 'button';
    hc.className = 'hero-card small';
    hc.innerHTML = `<div class="hero-art" style="background-image:url(${HERO_PORTRAIT})"></div><span class="hero-lv display sm">Lv.${p.heroLevel}</span>`;
    hc.addEventListener('click', () => heroPopup());
    dr.append(hc, deckRow(profile()));
    deckPanel.append(slots, dr);

    const tabs = document.createElement('div');
    tabs.className = 'tabs';
    for (const [id, label] of [['units', 'Units'], ['hero', 'Hero']] as const) {
      const t = document.createElement('button');
      t.type = 'button';
      t.className = `tab${tab === id ? ' active' : ''}`;
      t.innerHTML = `<span class="display sm">${label}</span>`;
      t.addEventListener('click', () => { tab = id; render(); });
      tabs.append(t);
    }

    const found = document.createElement('div');
    found.className = 'found-bar';
    found.innerHTML = `<span class="display sm">Found: ${GUARDIANS.length}/${GUARDIANS.length}</span><span class="caption">more guardians coming</span>`;

    c.append(deckPanel, tabs);
    if (tab === 'hero') {
      const hgrid = document.createElement('div');
      hgrid.className = 'card-grid';
      const h = document.createElement('button');
      h.type = 'button';
      h.className = 'hero-card grid';
      h.innerHTML = `<div class="hero-art" style="background-image:url(${HERO_PORTRAIT})"></div><span class="hero-lv display sm">Lv.${p.heroLevel}</span><span class="check">✓</span>`;
      h.addEventListener('click', () => heroPopup());
      hgrid.append(h);
      c.append(hgrid);
      return;
    }
    const filters = document.createElement('div');
    filters.className = 'filters';
    for (const f of ['all', 'common', 'uncommon', 'rare', 'epic', 'legendary']) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `filter${filter === f ? ' active' : ''}`;
      b.dataset.rarity = f;
      b.setAttribute('aria-label', f);
      b.innerHTML = f === 'all' ? '<span class="caption">All</span>' : '<i></i>';
      b.addEventListener('click', () => { filter = f; render(); });
      filters.append(b);
    }
    const grid = document.createElement('div');
    grid.className = 'card-grid';
    const list = GUARDIANS.filter((g) => filter === 'all' || g.rarity === filter);
    for (const g of list) {
      const lvl = p.cardLevels[g.id] ?? 1;
      const card = deckCard({ name: g.name, art: cardArt(g.id), level: lvl >= CARD_MAX_LEVEL ? 'MAX' : lvl, rarity: g.rarity, state: p.deck.includes(g.id) ? 'selected' : 'normal' });
      card.querySelector('.upgrade')!.replaceChildren(progressBar(p, g.id, true));
      card.addEventListener('click', () => cardDetail(g.id, render));
      const wrap = document.createElement('div');
      wrap.className = 'grid-cell';
      wrap.append(card, Object.assign(document.createElement('span'), { className: 'caption name', textContent: g.name }));
      grid.append(wrap);
    }
    if (!list.length) grid.append(Object.assign(document.createElement('p'), { className: 'caption empty', textContent: 'No guardians of this rarity yet.' }));
    c.append(filters, found, grid);
  };
  render();
  return chrome(ctx, 'collection', c);
}

// ---------- Card detail popup ----------
export function cardDetail(id: string, onChange?: () => void): void {
  const ids = GUARDIANS.map((g) => g.id);
  let idx = ids.indexOf(id);
  const back = document.createElement('div');
  back.className = 'backdrop';
  const render = () => {
    const g = GUARDIANS[idx];
    const p = profile();
    back.innerHTML = '';
    const lvl = p.cardLevels[g.id] ?? 1;
    const cost = cardUpgradeCost(lvl);
    const box = document.createElement('div');
    box.className = 'detail popup';
    box.innerHTML = `
      <div class="splash" style="background-image:url(assets/cards/${g.id}-card.webp)">
        <div class="splash-title"></div>
        <div class="splash-fig" style="background-image:url(assets/guardians/${g.id}-figure@3x.webp)"></div>
      </div>`;
    const title = box.querySelector('.splash-title')!;
    title.append(ribbon(g.name), Object.assign(document.createElement('span'), { className: `rarity-label display sm r-${g.rarity}`, textContent: `${cap(g.rarity)} Guardian` }));
    const lvRow = document.createElement('div');
    lvRow.className = 'lv-row';
    lvRow.append(displayText(`Lv.${lvl}`, 'md'), progressBar(p, g.id, true));
    const tiles = document.createElement('div');
    tiles.className = 'stat-tiles';
    const dmg = g.damage * (1 + 0.1 * (lvl - 1));
    tiles.append(statTile('Damage', dmg.toFixed(0), cost ? `+${(g.damage * 0.1).toFixed(0)}` : ''), statTile('Attack speed', `${g.attackIntervalS}s`, '÷ rank'), statTile('Projectile', cap(g.projectile.replace('Shard', ' shard')), ''));
    const ab = document.createElement('div');
    ab.className = 'ability';
    ab.innerHTML = `<span class="display sm gold">${ABILITY_TEXT[g.id].title}</span><p>${ABILITY_TEXT[g.id].text}</p>`;
    const talents = document.createElement('div');
    talents.className = 'talents';
    for (const t of [9, 11, 13]) {
      const tl = document.createElement('div');
      tl.className = 'talent locked';
      tl.append(icon('lock'), Object.assign(document.createElement('span'), { className: 'caption', textContent: `Talent Lv.${t}` }));
      talents.append(tl);
    }
    const actions = document.createElement('div');
    actions.className = 'btn-row';
    const sel = button(p.deck.includes(g.id) ? 'Selected' : 'Select', { variant: 'purple', state: p.deck.includes(g.id) ? 'disabled' : 'normal' });
    const can = !!cost && (p.cardCopies[g.id] ?? 0) >= cost.copies && p.gold >= cost.gold;
    const up = document.createElement('button');
    up.type = 'button';
    up.className = `btn btn--green${cost ? (can ? ' is-affordable' : ' is-unaffordable') : ' is-disabled'}`;
    up.innerHTML = cost ? `<span class="display sm">Upgrade</span><span class="cost display sm"></span>` : '<span class="display sm">MAX</span>';
    if (cost) up.querySelector('.cost')!.append(icon('gold'), document.createTextNode(` ${cost.gold}`));
    up.addEventListener('click', () => {
      if (!cost) return;
      if (!can) {
        up.classList.remove('shake'); void up.offsetWidth; up.classList.add('shake');
        return;
      }
      saveProfile((pp) => {
        pp.gold -= cost.gold;
        pp.cardCopies[g.id] -= cost.copies;
        pp.cardLevels[g.id] = lvl + 1;
      });
      sfx('upgrade');
      render();
      onChange?.();
    });
    actions.append(sel, up);
    const x = document.createElement('button');
    x.type = 'button';
    x.className = 'btn btn-round btn--red close';
    x.setAttribute('aria-label', 'Close');
    x.append(icon('close'));
    x.addEventListener('click', () => back.remove());
    const prev = arrowBtn('‹', () => { idx = (idx + ids.length - 1) % ids.length; render(); });
    const next = arrowBtn('›', () => { idx = (idx + 1) % ids.length; render(); });
    prev.classList.add('prev');
    next.classList.add('next');
    const body = document.createElement('div');
    body.className = 'detail-body';
    body.append(lvRow, tiles, ab, talents, actions);
    box.append(body, x, prev, next);
    back.append(box);
  };
  render();
  back.addEventListener('click', (e) => e.target === back && back.remove());
  document.body.append(back);
}

function arrowBtn(ch: string, fn: () => void): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'btn btn-round btn--purple nav-arrow';
  b.innerHTML = `<span class="display md">${ch}</span>`;
  b.addEventListener('click', fn);
  return b;
}

function statTile(label: string, value: string, delta: string): HTMLElement {
  const t = document.createElement('div');
  t.className = 'stat-tile';
  t.innerHTML = `<span class="caption">${label}</span><span class="display md">${value}</span>${delta ? `<span class="caption delta">${delta}</span>` : ''}`;
  return t;
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

// ---------- Hero popup ----------
export function heroPopup(): void {
  const p = profile();
  const back = document.createElement('div');
  back.className = 'backdrop';
  const box = document.createElement('div');
  box.className = 'detail popup hero-detail';
  box.innerHTML = `<div class="splash hero-splash" style="background-image:url(${HERO_PORTRAIT})"><div class="splash-title"></div></div>`;
  box.querySelector('.splash-title')!.append(ribbon(HERO_NAME), Object.assign(document.createElement('span'), { className: 'rarity-label display sm r-epic', textContent: 'Hero' }));
  let tab: 'info' | 'stats' = 'info';
  const body = document.createElement('div');
  body.className = 'detail-body';
  const draw = () => {
    body.innerHTML = '';
    const tabs = document.createElement('div');
    tabs.className = 'tabs';
    for (const [id, l] of [['info', 'Info'], ['stats', 'Stats']] as const) {
      const t = document.createElement('button');
      t.type = 'button';
      t.className = `tab${tab === id ? ' active' : ''}`;
      t.innerHTML = `<span class="display sm">${l}</span>`;
      t.addEventListener('click', () => { tab = id; draw(); });
      tabs.append(t);
    }
    body.append(tabs);
    if (tab === 'info') {
      const ab = document.createElement('div');
      ab.className = 'ability';
      ab.innerHTML = `<span class="display sm gold">Arrow Rain</span><p>When fully charged, tap the hero to rain arrows on every monster in your arena (3 volleys). Charge builds over time and with each kill.</p>`;
      body.append(ab);
    } else {
      const tiles = document.createElement('div');
      tiles.className = 'stat-tiles';
      tiles.append(
        statTile('Volleys', String(HERO.arrowRainHits), ''),
        statTile('Damage', `${HERO.arrowRainDamagePerWave}`, '× wave'),
        statTile('Charge', `~${Math.round(1 / HERO.chargePerSecond)}s`, `+${HERO.chargePerKill * 100}%/kill`),
      );
      body.append(tiles, displayText(`Hero Lv.${p.heroLevel}`, 'sm'));
    }
  };
  draw();
  const x = document.createElement('button');
  x.type = 'button';
  x.className = 'btn btn-round btn--red close';
  x.setAttribute('aria-label', 'Close');
  x.append(icon('close'));
  x.addEventListener('click', () => back.remove());
  box.append(body, x);
  back.append(box);
  back.addEventListener('click', (e) => e.target === back && back.remove());
  document.body.append(back);
}

// ---------- Shop ----------
interface Offer { id: string; guardian: string; copies: number; price: number }

function todayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

function dailyOffers(day: string): Offer[] {
  let h = 0;
  for (const ch of day) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return [0, 1, 2].map((i) => {
    const g = GUARDIANS[(h + i * 2) % GUARDIANS.length];
    const copies = [2, 4, 6][i];
    return { id: `${day}-${i}`, guardian: g.id, copies, price: copies * 20 };
  });
}

const CHESTS = [
  { id: 'small', name: 'Guardian Pouch', price: 120, copies: 6, odds: GUARDIANS.map(() => 100 / GUARDIANS.length) },
  { id: 'big', name: 'Guardian Chest', price: 400, copies: 24, odds: GUARDIANS.map(() => 100 / GUARDIANS.length) },
];

export function shopScreen(ctx: ScreenCtx): () => void {
  const c = document.createElement('div');
  c.className = 'shop';
  const render = () => {
    const p = profile();
    if (p.shop.day !== todayKey()) saveProfile((pp) => (pp.shop = { day: todayKey(), bought: [] }));
    c.innerHTML = '';
    const daily = panel('DAILY CARDS', []);
    const timer = document.createElement('span');
    timer.className = 'caption refresh';
    const now = new Date();
    const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    const mins = Math.round((midnight.getTime() - now.getTime()) / 60000);
    timer.textContent = `New cards in ${Math.floor(mins / 60)}h ${mins % 60}m`;
    const row = document.createElement('div');
    row.className = 'offer-row';
    for (const o of dailyOffers(p.shop.day)) {
      const g = GUARDIAN_BY_ID[o.guardian];
      const bought = p.shop.bought.includes(o.id);
      const cell = document.createElement('div');
      cell.className = `offer${bought ? ' bought' : ''}`;
      const card = deckCard({ name: g.name, art: cardArt(g.id), level: 1, rarity: g.rarity });
      card.querySelector('.lv')!.replaceChildren(displayText(`×${o.copies}`, 'sm'));
      card.querySelector('.upgrade')!.replaceChildren(Object.assign(document.createElement('span'), { className: 'caption', textContent: g.name }));
      const buy = priceButton(o.price, p.gold >= o.price && !bought, bought ? 'Bought' : null);
      buy.addEventListener('click', () => !bought && confirmBuy(`${o.copies} × ${g.name}`, o.price, () => {
        saveProfile((pp) => { pp.gold -= o.price; pp.cardCopies[g.id] = (pp.cardCopies[g.id] ?? 0) + o.copies; pp.shop.bought.push(o.id); });
        render();
      }));
      cell.append(card, buy);
      row.append(cell);
    }
    daily.append(timer, row);

    const chests = panel('CHESTS', []);
    const crow = document.createElement('div');
    crow.className = 'chest-row';
    for (const ch of CHESTS) {
      const cell = document.createElement('div');
      cell.className = 'chest';
      cell.innerHTML = `<div class="chest-art ${ch.id}"><i class="lid"></i><i class="body"></i><i class="lock"></i></div><span class="display sm">${ch.name}</span><span class="caption">${ch.copies} guardian cards · gold only</span>`;
      const odds = document.createElement('button');
      odds.type = 'button';
      odds.className = 'odds-link caption';
      odds.textContent = 'See contents & odds';
      odds.addEventListener('click', () => oddsPopup(ch));
      const buy = priceButton(ch.price, p.gold >= ch.price, null);
      buy.addEventListener('click', () => confirmBuy(ch.name, ch.price, () => {
        const got: Record<string, number> = {};
        for (let i = 0; i < ch.copies; i++) {
          const g = GUARDIANS[Math.floor(Math.random() * GUARDIANS.length)].id;
          got[g] = (got[g] ?? 0) + 1;
        }
        saveProfile((pp) => { pp.gold -= ch.price; for (const [g, n] of Object.entries(got)) pp.cardCopies[g] = (pp.cardCopies[g] ?? 0) + n; });
        openedPopup(got);
        render();
      }));
      cell.append(odds, buy);
      crow.append(cell);
    }
    chests.append(crow);

    const cos = panel('COSMETICS', []);
    const note = document.createElement('p');
    note.className = 'caption';
    note.textContent = 'Board skins and emotes for Shards arrive in a later update. Fixed prices, no random items.';
    cos.append(note);
    c.append(daily, chests, cos);
  };
  render();
  return chrome(ctx, 'shop', c);
}

function priceButton(price: number, affordable: boolean, label: string | null): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = `btn btn--green price-btn${label ? ' is-disabled' : affordable ? '' : ' is-unaffordable'}`;
  if (label) b.innerHTML = `<span class="display sm">${label}</span>`;
  else {
    const s = document.createElement('span');
    s.className = 'cost display sm';
    s.append(icon('gold'), document.createTextNode(` ${price}`));
    b.append(s);
  }
  return b;
}

function confirmBuy(what: string, price: number, ok: () => void): void {
  if (profile().gold < price) {
    const body = document.createElement('div');
    body.className = 'pause-body';
    body.append(displayText('Not enough gold', 'md'), Object.assign(document.createElement('p'), { className: 'caption', textContent: 'Win battles to earn more gold.' }));
    const okb = button('OK', { variant: 'green' });
    body.append(okb);
    const pop = popup('SHOP', [body]);
    okb.addEventListener('click', () => pop.remove());
    document.body.append(pop);
    return;
  }
  const body = document.createElement('div');
  body.className = 'pause-body';
  const q = document.createElement('div');
  q.className = 'confirm-q';
  q.append(displayText(`Buy ${what}?`, 'md'));
  const row = document.createElement('div');
  row.className = 'btn-row';
  const no = button('Cancel', { variant: 'red' });
  const yes = document.createElement('button');
  yes.type = 'button';
  yes.className = 'btn btn--green';
  yes.setAttribute('aria-label', `Buy for ${price} gold`);
  const s = document.createElement('span');
  s.className = 'display sm';
  s.append(icon('gold'), document.createTextNode(` ${price}`));
  yes.append(s);
  row.append(no, yes);
  body.append(q, row);
  const pop = popup('CONFIRM', [body]);
  no.addEventListener('click', () => pop.remove());
  yes.addEventListener('click', () => { pop.remove(); sfx('upgrade'); ok(); });
  document.body.append(pop);
}

function oddsPopup(ch: (typeof CHESTS)[number]): void {
  const body = document.createElement('div');
  body.className = 'odds';
  body.append(Object.assign(document.createElement('p'), { className: 'caption', textContent: `Contains ${ch.copies} guardian cards. Each card is drawn independently:` }));
  GUARDIANS.forEach((g: GuardianDef, i) => {
    const r = document.createElement('div');
    r.className = 'odds-row';
    r.innerHTML = `<div class="dmg-card" style="background-image:url(${cardArt(g.id)})"></div><span class="display sm">${g.name}</span><span class="display sm gold">${ch.odds[i].toFixed(0)}%</span>`;
    body.append(r);
  });
  document.body.append(popup('CONTENTS', [body]));
}

function openedPopup(got: Record<string, number>): void {
  const body = document.createElement('div');
  body.className = 'opened';
  for (const [g, n] of Object.entries(got)) {
    const card = deckCard({ name: GUARDIAN_BY_ID[g].name, art: cardArt(g), level: 1, rarity: GUARDIAN_BY_ID[g].rarity });
    card.querySelector('.lv')!.replaceChildren(displayText(`×${n}`, 'sm'));
    card.querySelector('.upgrade')!.replaceChildren(Object.assign(document.createElement('span'), { className: 'caption', textContent: GUARDIAN_BY_ID[g].name }));
    card.classList.add('reveal');
    body.append(card);
  }
  document.body.append(popup('YOU GOT', [body]));
}

// ---------- Locked Events / Clan ----------
export function comingSoonScreen(which: 'events' | 'clan') {
  return (ctx: ScreenCtx): () => void => {
    const c = document.createElement('div');
    c.className = 'coming-soon';
    const info = which === 'events'
      ? { title: 'EVENTS', text: 'Weekly challenge modes with special rules. Arriving in a later update.' }
      : { title: 'CLAN', text: 'Team up, share cards and chat with preset phrases. Arriving in a later update.' };
    const p = panel(info.title, [Object.assign(document.createElement('p'), { textContent: info.text })]);
    c.append(p);
    return chrome(ctx, which, c);
  };
}
