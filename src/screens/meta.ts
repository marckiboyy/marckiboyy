/**
 * Meta screens (SCREENS.md §5–9): lobby (variants A/B), collection/deck, card
 * detail, hero, shop, plus locked Events/Clan. No real-money purchases, no paid
 * random chests, no offer popups (v1 rules).
 */
import type { ScreenCtx, ScreenName } from '../app/router';
import { countUp, motes } from '../ui/feel';
import { paintScenery } from '../battle/terrain';
import { CARD_MAX_LEVEL, cardUpgradeCost, league, LEAGUES, profile, saveProfile, onProfile, setActiveDeck, syncDeckSlot, uiTheme, type Profile } from '../app/profile';
import { GUARDIANS, GUARDIAN_BY_ID, type GuardianDef } from '../game/units';
import { HERO } from '../game/state';
import { button, currencyPill, deckCard, displayText, panel, popup, ribbon } from '../ui/components';
import { icon } from '../ui/icons';
import { HERO_PORTRAIT, cardArt } from './battle';
import { trophyIcon } from './result';
import { haptic, sfx } from '../app/audio';
import { ABILITY_TEXT, HERO_LORE, LORE, richText } from '../game/lore';
import { LOCKED_TALENT_LEVELS, TALENTS, talentMods, type TalentOption } from '../game/talents';

export const HERO_NAME = 'Crystal Archer Queen';
const SWORDS = `<svg viewBox="0 0 24 24"><path d="M4 3l9 9-2 2-9-9V3z" fill="#E8E4DA" stroke="#2A1440" stroke-width="1.5" stroke-linejoin="round"/><path d="M20 3l-9 9 2 2 9-9V3z" fill="#E8E4DA" stroke="#2A1440" stroke-width="1.5" stroke-linejoin="round"/><path d="M6 15l3 3M18 15l-3 3" stroke="#2A1440" stroke-width="3" stroke-linecap="round"/><path d="M4.5 19.5l2-2M19.5 19.5l-2-2" stroke="#8A5A33" stroke-width="3" stroke-linecap="round"/></svg>`;
const SHIELD = `<svg viewBox="0 0 24 24"><path d="M12 2l8 3v6c0 5-3.5 8.6-8 11-4.5-2.4-8-6-8-11V5z" fill="#F7BA4C" stroke="#2A1440" stroke-width="1.6" stroke-linejoin="round"/><path d="M12 5l5 2v4c0 3.4-2.2 6-5 7.7z" fill="#35B6FF" stroke="#2A1440" stroke-width="1.2"/><path d="M7 7.5v3" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/></svg>`;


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
  const themeRow = document.createElement('div');
  themeRow.className = 'set-row';
  themeRow.innerHTML = '<span class="display sm">Theme</span>';
  const tseg = document.createElement('div');
  tseg.className = 'segmented';
  for (const [v, l] of [['royal', 'Royal'], ['classic', 'Classic']] as const) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `seg${uiTheme(p) === v ? ' on' : ''}`;
    b.innerHTML = `<span class="display sm">${l}</span>`;
    b.addEventListener('click', () => {
      saveProfile((pp) => (pp.settings.theme = v));
      tseg.querySelectorAll('.seg').forEach((x) => x.classList.toggle('on', x === b));
      location.reload();
    });
    tseg.append(b);
  }
  themeRow.append(tseg);
  body.append(themeRow, choice('Battle layout', 'battle'), choice('Lobby layout', 'lobby'), note, vol('Music', 'music'), vol('Sound', 'sfx'), motion, row);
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

function deckRow(p: Profile, withProgress = true, onTap?: (id: string, card: HTMLElement) => void): HTMLElement {
  const row = document.createElement('div');
  row.className = 'deck-row';
  for (const d of p.deck) {
    const lvl = p.cardLevels[d] ?? 1;
    const c = deckCard({ name: GUARDIAN_BY_ID[d].name, art: cardArt(d), level: lvl >= CARD_MAX_LEVEL ? 'MAX' : lvl, rarity: GUARDIAN_BY_ID[d].rarity, state: 'normal' });
    c.dataset.id = d;
    c.querySelector('.upgrade')!.replaceChildren(progressBar(p, d, withProgress));
    const pending = talentPending(p, d);
    if (pending) c.append(Object.assign(document.createElement('span'), { className: 'talent-badge', textContent: String(pending), title: 'Talent ready' }));
    c.addEventListener('click', () => (onTap ? onTap(d, c) : cardDetail(d, undefined, pending ? 'talents' : 'info')));
    row.append(c);
  }
  return row;
}

function deckSlots(onPick: () => void, cls = 'deck-slots'): HTMLElement {
  const p = profile();
  const slots = document.createElement('div');
  slots.className = cls;
  for (let i = 0; i < 5; i++) {
    const s = document.createElement('button');
    s.type = 'button';
    s.className = `slot${i === p.activeDeck ? ' active' : ''}`;
    s.setAttribute('aria-label', `Deck ${i + 1}`);
    s.innerHTML = `<span class="display sm">${i + 1}</span>`;
    s.addEventListener('click', () => {
      if (i === profile().activeDeck) return;
      setActiveDeck(i);
      sfx('tap');
      onPick();
    });
    slots.append(s);
  }
  return slots;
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

  const modeBtn = (cls: string, title: string, sub: string, glyph: string, go: () => void) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `mode-btn ${cls}`;
    b.innerHTML = `<span class="mb-ic">${glyph}</span><span class="display lg">${title}</span><span class="caption">${sub}</span>`;
    b.addEventListener('click', () => { sfx('tap'); go(); });
    return b;
  };
  const modes = document.createElement('div');
  modes.className = 'mode-row';
  const pvp = modeBtn('pvp', 'PvP', 'Win trophies', SWORDS, () => ctx.go(p.tutorialDone ? 'matchmaking' : 'tutorial'));
  const coop = modeBtn('coop', 'Co-Op', p.coopBest ? `Best: wave ${p.coopBest}` : 'Team up vs waves', SHIELD, () => ctx.go(p.tutorialDone ? 'matchmaking' : 'tutorial', { coop: true }));
  modes.append(pvp, coop);
  const pvpSub = document.createElement('span');
  pvpSub.className = 'caption play-sub';
  pvpSub.textContent = 'AI rival and ally for now · online play coming soon';
  const refresh = () => ctx.go('lobby', { variant });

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
    hp.append(heroCard, info, deckRow(p), deckSlots(refresh, 'deck-slots lobby-slots'));
    const actions = document.createElement('div');
    actions.className = 'lobby-actions';
    actions.append(modes, pvpSub);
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
    c.append(scene, modes, pvpSub, strip, deckSlots(refresh, 'deck-slots lobby-slots'));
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
  let swapping = false;
  let picked: string | null = null;

  const render = () => {
    c.innerHTML = '';
    const deckPanel = panel('DECK', []);
    deckPanel.classList.add('deck-panel');
    const slots = deckSlots(() => { render(); c.querySelector('.deck-slots .active')?.classList.add('just-picked'); });
    const dr = document.createElement('div');
    dr.className = 'deck-with-hero';
    const hc = document.createElement('button');
    hc.type = 'button';
    hc.className = 'hero-card small';
    hc.innerHTML = `<div class="hero-art" style="background-image:url(${HERO_PORTRAIT})"></div><span class="hero-lv display sm">Lv.${p.heroLevel}</span>`;
    hc.addEventListener('click', () => heroPopup());
    const row = deckRow(profile(), true, swapping ? (id, card) => {
      if (!picked) { picked = id; card.classList.add('pick'); return; }
      if (picked !== id) {
        saveProfile((pp) => {
          const a = pp.deck.indexOf(picked!), b = pp.deck.indexOf(id);
          [pp.deck[a], pp.deck[b]] = [pp.deck[b], pp.deck[a]];
          syncDeckSlot(pp);
        });
        sfx('merge');
      }
      picked = null;
      render();
    } : undefined);
    row.classList.toggle('swapping', swapping);
    dr.append(hc, row);
    const tools = document.createElement('div');
    tools.className = 'deck-tools';
    const hint = Object.assign(document.createElement('span'), { className: 'caption', textContent: swapping ? 'Tap two guardians to swap them' : `Deck ${profile().activeDeck + 1} · order = card bar order in battle` });
    const sw = button(swapping ? 'Done' : 'Reorder', { variant: swapping ? 'green' : 'purple', size: 'sm' });
    sw.addEventListener('click', () => { swapping = !swapping; picked = null; render(); });
    tools.append(hint, sw);
    deckPanel.append(slots, dr, tools);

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

// ---------- Card + hero detail popup (tabs: Info / Stats / Talents / Lore) ----------
type DetailTab = 'info' | 'stats' | 'talents' | 'lore';
const TAB_ICONS: Record<DetailTab, string> = {
  info: `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.5" fill="#35B6FF" stroke="#2A1440" stroke-width="1.8"/><circle cx="12" cy="7.4" r="1.6" fill="#fff"/><rect x="10.6" y="10.2" width="2.8" height="7.6" rx="1.2" fill="#fff"/></svg>`,
  stats: `<svg viewBox="0 0 24 24"><rect x="3.5" y="12" width="4.2" height="8.5" rx="1" fill="#3ECF4E" stroke="#2A1440" stroke-width="1.6"/><rect x="9.9" y="7" width="4.2" height="13.5" rx="1" fill="#F7BA4C" stroke="#2A1440" stroke-width="1.6"/><rect x="16.3" y="3.5" width="4.2" height="17" rx="1" fill="#FF4F5E" stroke="#2A1440" stroke-width="1.6"/></svg>`,
  talents: `<svg viewBox="0 0 24 24"><path d="M12 2.2l2.9 6 6.6.8-4.9 4.5 1.3 6.5L12 16.8 6.1 20l1.3-6.5L2.5 9l6.6-.8z" fill="#F7BA4C" stroke="#2A1440" stroke-width="1.7" stroke-linejoin="round"/><path d="M9.5 8.8l1.4-2.6" stroke="#fff" stroke-width="1.5" stroke-linecap="round" opacity=".8"/></svg>`,
  lore: `<svg viewBox="0 0 24 24"><path d="M3 5.5c3-1.5 6-1.5 9 .5 3-2 6-2 9-.5V20c-3-1.5-6-1.5-9 .5-3-2-6-2-9-.5z" fill="#F2EEE4" stroke="#2A1440" stroke-width="1.7" stroke-linejoin="round"/><path d="M12 6v14.5" stroke="#2A1440" stroke-width="1.5"/><path d="M5.5 9h4M5.5 12h4M14.5 9h4M14.5 12h4" stroke="#9B4DFF" stroke-width="1.4" stroke-linecap="round"/></svg>`,
};
const TAB_LABEL: Record<DetailTab, string> = { info: 'Info', stats: 'Stats', talents: 'Talents', lore: 'Lore' };

function detailNav(tabs: DetailTab[], active: DetailTab, pick: (t: DetailTab) => void, badge?: Partial<Record<DetailTab, boolean>>): HTMLElement {
  const nav = document.createElement('nav');
  nav.className = 'detail-nav';
  for (const t of tabs) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `dn-tab${t === active ? ' active' : ''}`;
    b.dataset.tab = t;
    b.innerHTML = `<span class="dn-ic">${TAB_ICONS[t]}</span><span class="caption">${TAB_LABEL[t]}</span>${badge?.[t] ? '<i class="dn-badge"></i>' : ''}`;
    b.addEventListener('click', () => pick(t));
    nav.append(b);
  }
  return nav;
}

function closeBtn(back: HTMLElement): HTMLButtonElement {
  const x = document.createElement('button');
  x.type = 'button';
  x.className = 'btn btn-round btn--red close';
  x.setAttribute('aria-label', 'Close');
  x.append(icon('close'));
  x.addEventListener('click', () => back.remove());
  return x;
}

function abilityBox(title: string, text: string, glyph = ''): HTMLElement {
  const ab = document.createElement('div');
  ab.className = 'ability';
  ab.innerHTML = `<div class="ab-head">${glyph ? `<span class="ab-ic">${glyph}</span>` : ''}<span class="display sm gold">${title}</span></div><p>${richText(text)}</p>`;
  return ab;
}

/** Pending talent picks: tiers reached by level but not chosen yet. */
export function talentPending(p: Profile, id: string): number {
  const lvl = p.cardLevels[id] ?? 1;
  return TALENTS[id].filter((t, i) => lvl >= t.level && p.talents[id]?.[i] === undefined).length;
}

function talentTree(id: string, onPick: () => void): HTMLElement {
  const p = profile();
  const lvl = p.cardLevels[id] ?? 1;
  const tree = document.createElement('div');
  tree.className = 'talent-tree';
  const tiers: { level: number; options: TalentOption[] | null }[] = [
    ...TALENTS[id].map((t) => ({ level: t.level, options: t.options as TalentOption[] })),
    ...LOCKED_TALENT_LEVELS.map((l) => ({ level: l, options: null })),
  ];
  tiers.forEach((tier, i) => {
    const row = document.createElement('div');
    const reached = lvl >= tier.level && !!tier.options;
    row.className = `tt-row${reached ? ' reached' : ' locked'}`;
    row.style.setProperty('--i', String(i));
    const node = document.createElement('div');
    node.className = 'tt-node';
    node.innerHTML = `<span class="display sm">${tier.level}</span>`;
    row.append(node);
    if (!tier.options) {
      const soon = document.createElement('div');
      soon.className = 'tt-soon';
      soon.append(icon('lock'), Object.assign(document.createElement('span'), { className: 'caption', textContent: `Unlocks in a later update (Lv.${tier.level})` }));
      row.append(soon);
    } else {
      const chosen = p.talents[id]?.[i];
      tier.options.forEach((o, k) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = `tt-opt${chosen === k ? ' chosen' : ''}${chosen !== undefined && chosen !== k ? ' dim' : ''}`;
        b.innerHTML = `<span class="display sm">${o.name}</span><span class="caption">${richText(o.text)}</span>${reached ? '' : '<span class="tt-lock"></span>'}`;
        if (!reached) b.querySelector('.tt-lock')!.append(icon('lock'));
        b.addEventListener('click', () => {
          if (!reached) {
            b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake');
            return;
          }
          saveProfile((pp) => {
            const arr = (pp.talents[id] ??= []);
            arr[i] = k as 0 | 1;
          });
          sfx('upgrade');
          haptic(15);
          onPick();
        });
        row.append(b);
      });
    }
    tree.append(row);
  });
  const foot = document.createElement('p');
  foot.className = 'caption tt-foot';
  foot.textContent = 'Pick one talent per tier. You can switch any time between matches.';
  tree.append(foot);
  return tree;
}

export function cardDetail(id: string, onChange?: () => void, startTab: DetailTab = 'info'): void {
  const ids = GUARDIANS.map((g) => g.id);
  let idx = ids.indexOf(id);
  let tab: DetailTab = startTab;
  const back = document.createElement('div');
  back.className = 'backdrop';
  const render = (animate = true) => {
    const g = GUARDIANS[idx];
    const p = profile();
    back.innerHTML = '';
    const lvl = p.cardLevels[g.id] ?? 1;
    const cost = cardUpgradeCost(lvl);
    const box = document.createElement('div');
    box.className = `detail popup tabbed${animate ? '' : ' no-anim'}`;
    box.innerHTML = `
      <div class="splash" style="background-image:url(assets/cards/${g.id}-card.webp)">
        <div class="splash-rays"></div>
        <div class="splash-title"></div>
        <div class="splash-fig" style="background-image:url(assets/guardians/${g.id}-figure@3x.webp)"></div>
      </div>`;
    const title = box.querySelector('.splash-title')!;
    title.append(ribbon(g.name), Object.assign(document.createElement('span'), { className: `rarity-label display sm r-${g.rarity}`, textContent: `${cap(g.rarity)} Guardian` }));
    const lvRow = document.createElement('div');
    lvRow.className = 'lv-row';
    lvRow.append(displayText(`Lv.${lvl}`, 'md'), progressBar(p, g.id, true));

    const pane = document.createElement('div');
    pane.className = `detail-pane pane-${tab}`;
    const mods = talentMods(g.id, p.talents[g.id], lvl);
    const dmg = g.damage * (1 + 0.1 * (lvl - 1)) * mods.damage;
    if (tab === 'info') {
      const tiles = document.createElement('div');
      tiles.className = 'stat-tiles';
      tiles.append(statTile('Damage', dmg.toFixed(0), cost ? `+${(g.damage * 0.1).toFixed(0)} next` : ''), statTile('Attack speed', `${(g.attackIntervalS / mods.speed).toFixed(2)}s`, '÷ rank'), statTile('Target', 'First', 'in line'));
      pane.append(tiles, abilityBox(ABILITY_TEXT[g.id].title, ABILITY_TEXT[g.id].text, TAB_ICONS.talents));
    } else if (tab === 'stats') {
      const list = document.createElement('div');
      list.className = 'stat-list';
      const row = (k: string, v: string, extra = '') => `<div class="sl-row"><span class="caption">${k}</span><span class="display sm">${v}</span>${extra ? `<span class="caption delta">${extra}</span>` : '<span></span>'}</div>`;
      const ab = g.ability;
      const abLine = ab.kind === 'crit' ? ['Crit chance', `${Math.round(ab.chance * mods.ability * 100)}%`, `${ab.multiplier}× dmg`]
        : ab.kind === 'splash' ? ['Splash share', `${Math.round(Math.min(1, ab.fraction * mods.ability) * 100)}%`, '']
        : ab.kind === 'slow' ? ['Slow', `${(ab.durationS * mods.ability).toFixed(1)}s`, `to ${ab.factor * 100}% speed`]
        : ab.kind === 'heavy' ? ['Bonus vs tanks', `+${Math.round(ab.bonusVsTank * mods.ability * 100)}%`, '']
        : ['Chain jumps', String(ab.jumps + (mods.ability >= 1.5 ? 1 : 0)), `${Math.round(Math.min(0.95, ab.falloff * (mods.ability >= 1.5 ? 1 : mods.ability)) * 100)}% each`];
      list.innerHTML =
        row('Damage per hit', dmg.toFixed(0), mods.damage > 1 ? `talents +${Math.round((mods.damage - 1) * 100)}%` : '') +
        row('Attack interval', `${(g.attackIntervalS / mods.speed).toFixed(2)}s`, mods.speed > 1 ? `talents +${Math.round((mods.speed - 1) * 100)}%` : '') +
        row('Damage / second', (dmg / (g.attackIntervalS / mods.speed)).toFixed(1), 'at rank 1') +
        row(abLine[0], abLine[1], abLine[2]) +
        row('Projectile', cap(g.projectile.replace('Shard', ' shard')), '') +
        row('In-match upgrade', '+10% per level', 'up to Lv.5') +
        row('Rank bonus', 'attack speed × rank', 'max rank 7');
      pane.append(list);
    } else if (tab === 'talents') {
      pane.append(talentTree(g.id, () => { render(false); onChange?.(); }));
    } else {
      const lore = document.createElement('div');
      lore.className = 'lore';
      lore.innerHTML = `<p>${LORE[g.id]}</p>`;
      pane.append(lore);
    }

    const actions = document.createElement('div');
    actions.className = 'btn-row';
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
      render(false);
      box.classList.add('leveled');
      onChange?.();
    });
    actions.append(up);
    const prev = arrowBtn('‹', () => { idx = (idx + ids.length - 1) % ids.length; render(false); });
    const next = arrowBtn('›', () => { idx = (idx + 1) % ids.length; render(false); });
    prev.classList.add('prev');
    next.classList.add('next');
    const body = document.createElement('div');
    body.className = 'detail-body';
    body.append(lvRow, pane, actions);
    const nav = detailNav(['info', 'stats', 'talents', 'lore'], tab, (t) => { tab = t; render(false); }, { talents: talentPending(p, g.id) > 0 });
    box.append(body, nav, closeBtn(back), prev, next);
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

export function heroPopup(): void {
  const p = profile();
  const back = document.createElement('div');
  back.className = 'backdrop';
  let tab: DetailTab = 'info';
  const render = (animate = true) => {
    back.innerHTML = '';
    const box = document.createElement('div');
    box.className = `detail popup tabbed hero-detail${animate ? '' : ' no-anim'}`;
    box.innerHTML = `<div class="splash hero-splash" style="background-image:url(${HERO_PORTRAIT})"><div class="splash-rays"></div><div class="splash-title"></div></div>`;
    box.querySelector('.splash-title')!.append(ribbon(HERO_NAME), Object.assign(document.createElement('span'), { className: 'rarity-label display sm r-epic', textContent: `Hero · Lv.${p.heroLevel}` }));
    const pane = document.createElement('div');
    pane.className = `detail-pane pane-${tab}`;
    if (tab === 'info') {
      pane.append(abilityBox('Arrow Rain', `When fully charged, tap the hero to rain arrows on every monster in your arena ({${HERO.arrowRainHits}} volleys). Charge builds over time and {+${HERO.chargePerKill * 100}%} with each kill.`, TAB_ICONS.talents));
    } else if (tab === 'stats') {
      const tiles = document.createElement('div');
      tiles.className = 'stat-tiles';
      tiles.append(
        statTile('Volleys', String(HERO.arrowRainHits), ''),
        statTile('Damage', `${HERO.arrowRainDamagePerWave}`, '× wave'),
        statTile('Charge', `~${Math.round(1 / HERO.chargePerSecond)}s`, `+${HERO.chargePerKill * 100}%/kill`),
      );
      pane.append(tiles);
    } else {
      const lore = document.createElement('div');
      lore.className = 'lore';
      lore.innerHTML = `<p>${HERO_LORE}</p>`;
      pane.append(lore);
    }
    const body = document.createElement('div');
    body.className = 'detail-body';
    body.append(pane);
    box.append(body, detailNav(['info', 'stats', 'lore'], tab, (t) => { tab = t; render(false); }), closeBtn(back));
    back.append(box);
  };
  render();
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
