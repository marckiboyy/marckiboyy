import './styles/base.css';
import './styles/components.css';
import './styles/screens.css';
import './styles/alive.css';
import './styles/genre.css';
import './styles/theme-royal.css';
import { installFeel } from './ui/feel';
import { applyTokens } from './tokens';
import { installViewport } from './layout';
import { register, mount, go, type ScreenName } from './app/router';
import { profile, saveProfile } from './app/profile';
import { battleScreen } from './screens/battle';
import { resultScreen } from './screens/result';
import { lobbyScreen, collectionScreen, shopScreen, comingSoonScreen } from './screens/meta';
import { introScreen, tutorialScreen } from './screens/intro';
import { matchmakingScreen } from './screens/matchmaking';

applyTokens();
installViewport();
installFeel();

register('intro', introScreen);
register('tutorial', tutorialScreen);
register('lobby', lobbyScreen);
register('collection', collectionScreen);
register('shop', shopScreen);
register('events', comingSoonScreen('events'));
register('clan', comingSoonScreen('clan'));
register('matchmaking', matchmakingScreen);
register('battle', (ctx) => battleScreen(ctx));
register('result', resultScreen);

mount(document.getElementById('app')!);

// Deep links for review/QA: #lobby, #battle?variant=B&seed=7, ?demo=veteran
const [hashName, hashQuery] = location.hash.slice(1).split('?');
const params = Object.fromEntries(new URLSearchParams(hashQuery ?? ''));
const parsed: Record<string, unknown> = { ...params };
if (params.seed) parsed.seed = Number(params.seed);
if (params.coop) parsed.coop = params.coop === '1' || params.coop === 'true';
if (params.instant) parsed.instant = true;
if (new URLSearchParams(location.search).get('demo') === 'veteran') {
  saveProfile((p) => {
    p.introSeen = true;
    p.tutorialDone = true;
    p.wins = 7;
    p.losses = 3;
    p.trophies = 420;
    p.gold = 1850;
    p.shards = 40;
    p.cardCopies = { archer: 3, 'ember-mage': 5, 'frost-sprite': 1, 'stone-golem': 4, 'storm-pixie': 2 };
    p.cardLevels = { archer: 3, 'ember-mage': 2, 'frost-sprite': 2, 'stone-golem': 1, 'storm-pixie': 2 };
  });
}
const known: ScreenName[] = ['intro', 'tutorial', 'lobby', 'collection', 'shop', 'events', 'clan', 'matchmaking', 'battle'];
const p = profile();
const start: ScreenName = known.includes(hashName as ScreenName) ? (hashName as ScreenName) : !p.introSeen ? 'intro' : !p.tutorialDone ? 'tutorial' : 'lobby';
go(start, parsed);

// unlock audio on first touch (iOS)
window.addEventListener('pointerdown', () => void 0, { once: true });
