import './styles/base.css';
import './styles/components.css';
import './styles/alive.css';
import './styles/genre.css';
import './styles/theme-royal.css';
import { applyTokens, tokens } from './tokens';
import { installViewport } from './layout';
import {
  button, currencyPill, deckCard, displayText, heroButton, hearts, manaCounter, panel,
  popup, rankTile, ribbon, roundButton, speedButton, summonButton, toast,
} from './ui/components';
import { GUARDIANS } from './game/units';

applyTokens();
if (!location.search.includes('classic')) document.documentElement.classList.add('theme-royal');
installViewport();
document.body.style.overflowY = 'auto';
document.body.style.height = 'auto';
document.documentElement.style.overflowY = 'auto';
document.documentElement.style.height = 'auto';

const root = document.getElementById('ds')!;
root.style.cssText = 'padding: calc(12px + var(--safe-t)) 12px 48px; display:flex; flex-direction:column; gap:28px;';

function section(title: string, ...children: Node[]): void {
  const s = document.createElement('section');
  const h = displayText(title, 'md', true);
  h.style.display = 'block';
  h.style.marginBottom = '10px';
  const row = document.createElement('div');
  row.style.cssText = 'display:flex;flex-wrap:wrap;gap:14px;align-items:center;';
  row.append(...children);
  s.append(h, row);
  root.append(s);
}

const asset = (p: string) => `assets/${p}`;
const card = (id: string) => asset(`cards/${id}-card.webp`);
const fig = (id: string) => asset(`guardians/${id}-figure@3x.webp`);
const HERO = asset('hero/crystal-archer-queen-portrait.webp');

section('Typography',
  displayText('VICTORY', 'xl', true), displayText('SUMMON', 'lg'), displayText('Wave 3', 'md'),
  displayText('Lv.2', 'sm'), Object.assign(document.createElement('span'), { className: 'caption', textContent: 'Caption 12.5 minimum' }));

section('Buttons',
  button('PLAY', { variant: 'gold', size: 'lg' }),
  button('Resume', { variant: 'green' }),
  button('Lobby', { variant: 'blue' }),
  button('Forfeit', { variant: 'red' }),
  button('Settings', { variant: 'purple' }),
  button('Pressed', { variant: 'gold', state: 'pressed' }),
  button('Disabled', { variant: 'green', state: 'disabled' }),
  roundButton('pause'), speedButton(1), speedButton(2));

section('Summon (affordable / unaffordable / board full)',
  summonButton(10, 'affordable'), summonButton(120, 'unaffordable'), summonButton(60, 'full'));

section('Deck cards',
  ...GUARDIANS.map((g, i) => deckCard({ name: g.name, art: card(g.id), level: i + 1, cost: 100 * 2 ** i, rarity: g.rarity,
    state: (['affordable', 'unaffordable', 'normal', 'selected', 'normal'] as const)[i] })),
  deckCard({ name: 'Archer', art: card('archer'), level: 'MAX', rarity: 'common' }),
  deckCard({ name: 'Locked', art: card('storm-pixie'), level: 1, state: 'locked', rarity: 'epic' }));

section('Rarity frames (color + ornaments)',
  ...(Object.keys(tokens.rarity) as (keyof typeof tokens.rarity)[]).map((r) =>
    deckCard({ name: r, art: card('frost-sprite'), level: 1, cost: 100, rarity: r })));

section('Rank tiles 1–7 (fixed shape + pips)',
  ...[1, 2, 3, 4, 5, 6, 7].map((r) => rankTile(r, fig(GUARDIANS[(r - 1) % 5].id), r % 2 === 0)));

section('Rank shapes only', ...[1, 2, 3, 4, 5, 6, 7].map((r) => rankTile(r)));

section('Hero (charging / ready)', heroButton(HERO, 0.35), heroButton(HERO, 0.8), heroButton(HERO, 1));

section('Currency, mana, hearts',
  currencyPill('shard', 120), currencyPill('gold', 4850), manaCounter(100), hearts(3), hearts(1));

section('Ribbons', ribbon('PAUSED'), ribbon('VICTORY', 'gold'), ribbon('DEFEAT', 'red'));

const pBody = document.createElement('p');
pBody.textContent = 'Panels use the purple gradient, gold frame with corner studs and an overlapping title ribbon.';
pBody.style.margin = '6px 0 0';
section('Panel', panel('DECK', [pBody]));

const t = toast('Not enough mana');
t.classList.add('is-static');
section('Toast', t);

const openPopup = button('Open popup', { variant: 'purple' });
openPopup.addEventListener('click', () => {
  const body = document.createElement('div');
  body.style.cssText = 'display:flex;flex-direction:column;gap:12px;align-items:center;padding-top:8px';
  const q = displayText('Forfeit match?', 'md');
  const row = document.createElement('div');
  row.style.cssText = 'display:flex;gap:12px';
  const yes = button('Yes', { variant: 'red' });
  const no = button('No', { variant: 'green' });
  row.append(yes, no);
  body.append(q, row);
  const pop = popup('FORFEIT', [body]);
  [yes, no].forEach((b) => b.addEventListener('click', () => pop.remove()));
  document.body.append(pop);
});
section('Popup', openPopup);

if (new URLSearchParams(location.search).has('popup')) openPopup.click();
