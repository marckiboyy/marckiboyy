# ShardGuard TD — build status

Follows `design-workspace/CLAUDE.md` and `implementation/IMPLEMENTATION-GUIDE.md`.
The owner asked for all UI/UX to be built now, without waiting for approved mockups,
with A/B variants to choose between (switch in ⚙ Settings → Battle layout / Lobby layout).

## Done

| Step | What | Verified |
|---|---|---|
| 1 Scaffold | Vite + TypeScript + PixiJS, tokens imported from `tokens.json` (no retyped hex), full-viewport shell with safe areas, live UI scale `clamp(vw/390, 0.85, 1.25)`, Lilita One + Fredoka self-hosted | `npm run build`, `npm run typecheck` |
| 2 Design system | Button (5 layers + pressed/disabled/affordable/unaffordable), SUMMON (incl. MERGE FIRST), round pause/speed, deck card (Lv, rarity colour + ornaments, upgrade cost, MAX, locked, selected), hero circle with charge ring + ready glow, hearts, currency pill (no + buttons, v1 has no monetisation), mana, rank tiles 1–7 (fixed shape + pips), ribbons, panel, popup, toast | `design-system.html`, screenshots in `qa/screenshots/` at 360×740, 390×844, 430×932 |
| Assets | Figure-only guardian sprites extracted from the approved shield images; mob/boss sprites sliced from the magenta sheet | `qa/guardians-contact-sheet.png` (checker + all 7 rank colours, no halo), `npm run assets` regenerates |
| Game core | Headless match: summon ladder, merge, upgrades, buff tiles, furthest-first targeting, unique projectiles (crit/splash/slow/heavy/chain), auto waves only when both arenas clear, boss every 5th wave with telegraphed Petrify, hearts (−1 / −2), kill-transfer (+30% HP, cap 2), hero charge + arrow rain, rival AI | `npm test` — 22 tests; AI vs AI avg ≈ 4.5 min |
| App + all screens | Router with screen transitions, localStorage profile, WebAudio sfx + haptics. **Intro** cutscene (skippable) → **tutorial** (7 guided steps vs. solo crystal, real input) → **lobby** A (hero panel + deck + record) / B (arena scene + big BATTLE) → **collection** (deck slots, rarity filter, card detail with stats/ability/locked talents/upgrade with gold + copies, hero detail) → **shop** (3 daily cards, 2 gold chests with published odds, cosmetics placeholder) → **battle** A (SUMMON above cards) / B (cards above SUMMON): Pixi battlefield, drag or tap-tap merge, VS screen, countdown, wave/boss banners, incoming preview, pause/settings, forfeit, emotes → **victory/defeat** with rewards and per-guardian damage. Clan/Events are "coming soon"; Co-Op disabled. | Playwright: tutorial played through with real clicks/drags to the result screen; PvP forfeit → defeat → lobby; screenshots at 3 sizes in `qa/screenshots/`, A/B side-by-side in `qa/variants-*.png`, no console errors |
| Map + feel pass | **Map:** procedural painted terrain (`src/battle/terrain.ts`): textured grass with blades/tufts/flowers, worn dirt path with ruts and pebbles, stone tray with plinth and cast shadow, bevelled slabs with grain and cracks, river with banks, reeds and two drifting ripple layers, swaying trees, cloud shadows, pollen, rotating portal, breathing gate crystal, top-left key light + vignette. **Units/mobs:** contact shadows, idle breathing, recoil on every shot, hop-walk with squash. **HUD:** mana rolls and pops, SUMMON/hero/cards update in place (press feedback no longer reset), level-up pop, hero charge shimmer + rays when ready, heartbeat hearts, wooden command deck. **Menus:** touch ripple + haptic tick on every control, cards tilt toward the finger with moving gloss, sheen on main actions, staggered entrances, aurora + motes, roll-up currency/rewards, popup/ribbon drops, painted landscape in lobby B. **Reduce motion** toggle in Settings and Pause (also follows the OS setting). | Playwright playthroughs (tutorial → result, PvP forfeit → lobby), screenshots at 3 sizes, no console errors |
| Genre pass (all screens) | **Matchmaking** screen (animated crystal, orbiting sparks, rotating tips, timer, Cancel → lobby, "found" flash → VS → battle). **Lobby:** big PvP + Co-Op buttons, 5 working deck slots (each remembers its order), talent badges on cards. **Co-Op mode:** you + AI ally, 5 shared team hearts, no kill-transfer, endless waves, best wave saved. **Card detail** with bottom icon nav: Info / Stats (live numbers incl. talents) / Talents / Lore; hero detail with Info / Stats / Lore. **Talent tree:** 2 choices per tier at card Lv.4/6/8 (Lv.12/14 shown locked), stored per guardian, applied in battle (damage, attack speed, ability strength). **Battle:** hold a unit or card for an ability tooltip with live damage/interval/DPS; centre bar with wave, match timer, boss HP (red pulse) and hearts for both sides. **Map biomes per league** (Mossy Glade meadow, Crystal Falls crystals, Ember Ridge autumn, Frostpeak snow, Stormspire puddles + drizzle): ground, path, water, trees, particles, plus crystal-topped corner pillars with live glow, fences and ruins. **Result in 3 steps:** both decks + names → reward list with total → damage per guardian + waves. Asset brief for Gemini in `design/gemini-asset-brief.md`. | `npm test` 22 tests (talents, co-op); Playwright: tutorial → result, PvP forfeit → 3 result steps → lobby, matchmaking → battle, cancel, deck slot switch, talent pick persisted; screenshots at 3 sizes; no console errors |
| Royal theme (default) | Whole UI restyled toward the genre look: deep navy + metallic gold, textured panels with gold frames and rivets, steel-blue banners, metal-framed cards by rarity, gold-bezel hero, steel command deck instead of wood, framed wave pill, navy VS/matchmaking/result, cool slate board with gold inlay. Classic purple theme kept: Settings → Theme. Scoped in `src/styles/theme-royal.css`. | Screenshots at 3 sizes incl. `lobby-A-classic`; all playthroughs re-run, no console errors |

## Not done / blocked

- **Choose A or B** for battle and lobby (both stay switchable until decided).
- **Online PvP / Co-Op:** rival and ally are the local AI; networking is not built yet. Matchmaking simulates a 3–5 s search.
- **Talent numbers** (`src/game/talents.ts`) and Co-Op rewards are provisional.
- **Generated art** from the Gemini brief is not in yet; icons are SVG and the map is code-painted.
- **Rewards and prices** (win 60 gold/+30 trophies, loss 15/−15, chest 120/400, card upgrade costs) are placeholders in `src/screens/result.ts` and `src/app/profile.ts`.
- **Tuning numbers** (guardian damage, mob HP/speed, mana per kill, hero values) are provisional in `src/game/*.ts`. The spec fixes mechanics, not these values; they should be imported from the existing build.
- **Guardian rarities** not specified — all Common for now.
- **Open rule:** both sides reach 0 hearts in the same step — currently the player wins; needs a decision.
- **Small art notes:** Ember Mage had a shield-border sliver erased by hand (`ERASE` in `tools/extract_guardians.py`); Storm Pixie's hair bolt survived extraction.
- Real-device checks (drag feel, fps, iPhone safe areas) not yet done.

## Commands

```
npm install
npm run dev        # http://localhost:5173  (#lobby, #battle?variant=B&seed=7, ?demo=veteran for a seeded profile)
npm test           # game-core tests
npm run assets     # re-extract sprites (needs python3 + pillow, numpy, scipy)
npm run shots      # screenshot QA (dev server must be running)
```
