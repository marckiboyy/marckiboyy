# Mockup review — correction required before implementation

**Status: DO NOT IMPLEMENT THE CURRENT MOCKUPS AS-IS.**

The four images in `mockups/` are useful as **visual-style references** (gloss, scale, colour, hierarchy), but they are not yet implementation-accurate screen designs. They invent characters, currencies, modes, and systems that conflict with `gameplay/GAMEPLAY-SPEC.md`, `screens/SCREENS.md`, and Marck's approved decisions. Until corrected mockups are approved, the written gameplay/design specs win over any invented content visible in a mockup.

## Cross-cutting problems

- The approved guardians are **Archer, Ember Mage, Frost Sprite, Stone Golem, and Storm Pixie**. Several mockups instead show unrelated characters and names.
- The approved hero asset is the crystal archer queen in `assets/concepts/hero-portrait.webp`; the battle and collection mockups show different heroes.
- Extra systems appear without approval: factions, Spells, Perks, Campaign, Endless, seasons, Daily/Rewards, limited-time event pressure, mail, energy, power score, Optimize, and a 60-guardian collection.
- Currency presentation conflicts with the simplicity rule and the no-monetisation-in-v1 decision. Plus buttons and reward-chest presentation must not be copied into v1.
- Only four screens have mockups. Missing mockups: VS/countdown, pause/settings, defeat, card detail, hero, shop, and tutorial/intro cutscene.
- Production-ready extracted assets are not yet included: figure-only guardian sprites, individual transparent mob/boss sprites, and sliced UI components still need extraction from the supplied source images/sheets.

## Battle (`mockups/battle.webp`)

Keep: large boards, readable tiles, chunky figures, fixed rank shapes, clear centre wave/hearts strip, large deck cards and SUMMON button.

Correct before approval:

- Replace both decks and all board figures with the approved guardian designs (or a clearly approved future roster).
- Use the approved hero portrait and show hero charge state.
- Show the real mana economy: start 100, first summon 10, then +10 per summon. The mockup's `7` and cost-free SUMMON button are wrong.
- Deck cards must show portrait, level, upgrade arrow, and mana upgrade cost, with affordable/unaffordable states.
- Add pause and 1x/2x speed controls, boss preview/timer or boss HP/name in the centre strip, and the compact incoming-wave preview specified in `screens/SCREENS.md`.
- Label or otherwise make ownership of the two heart groups unambiguous.
- Match the command-zone layout in `screens/SCREENS.md`, or update that spec deliberately if Marck approves the mockup's side-by-side card/SUMMON arrangement.

## Lobby (`mockups/lobby.webp`)

Keep: strong logo treatment, large primary PLAY action, bright fantasy scene, clear bottom navigation.

Correct before approval:

- Remove or explicitly defer Campaign, Endless, Season, Daily, Rewards, limited-time event, and mail unless Marck approves those systems for the relevant version.
- Resolve the duplicate primary actions: the large PLAY button and the selected Battle tab currently compete.
- Add the specified hero/deck presentation and arena/league/trophy information, or revise `screens/SCREENS.md` to the simpler approved lobby.
- Currency bar must match the approved v1 currencies and must not imply real-money top-ups.

## Deck / collection (`mockups/deck-collection.webp`)

Keep: large readable cards, clear selected deck, rarity framing, filter row, and strong selected-tab treatment.

Correct before approval:

- Replace invented hero “Lyra”, invented guardian names, factions, Spells, and Perks with the approved roster and systems, or mark them as future-version concepts outside v1.
- Remove the third energy currency (`8/12`), power score, and Optimize unless approved.
- Collection size must match the actual roster plan (current five, growing to about 15), not `42 / 60 Owned`.
- Avoid duplicating navigation: the Units/Hero/Spells/Perks row plus Home/Battle/Deck/Shop/Quests bar is heavier than the approved simple structure.
- Selected deck cards need the same level/progress/rarity language as the rest of the game.

## Victory (`mockups/victory.webp`)

Keep: celebratory hierarchy, large stars, clear rewards/stats panels, and prominent Play Again action.

Correct before approval:

- Replace “Wave 20 Cleared” with the actual duel result context (hearts remaining and waves survived; boss every fifth wave).
- Remove plus buttons and any monetisation cue. Rewards must match the approved v1 economy; do not invent a Victory Chest/gold/Shards bundle without approval.
- Stats must match the spec: waves, kills, merges, hearts left, and damage by guardian, with both decks compared.
- Add the secondary Lobby action.
- Use approved guardian/hero designs.

## Approval gate

A mockup becomes implementation source of truth only when all are true:

1. Marck approves its visual direction.
2. Its characters, labels, numbers, currencies, and systems match the written specs.
3. Any deliberate spec change is written back into the relevant spec before implementation.
4. The corrected image replaces the style-reference version in `mockups/`, and README status is updated for that screen.
