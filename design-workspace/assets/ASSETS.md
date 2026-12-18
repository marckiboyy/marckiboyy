# Assets

All art is original, AI-generated for ShardGuard TD and approved by Marck. Sources live in `../../art-direction/` and `../../assets/`; this folder holds clean-named copies for implementation.

## Guardians — `guardians/` (APPROVED, Marck chose these exact versions)

| File | Guardian | Notes |
|---|---|---|
| `archer-shield.webp` | Archer | teal hood, crystal crest, golden bow, cyan orb |
| `ember-mage-shield.webp` | Ember Mage | flame hair, gold flame crest, staff, fire orb |
| `stone-golem-shield.webp` | Stone Golem | rocky fists, moss, purple crystal crest/orb |
| `frost-sprite-shield.webp` | Frost Sprite | ice hair buns, snowflake crest/wand, frost orb |
| `storm-pixie-shield.webp` | Storm Pixie | purple-pink hair, lightning crest, wings, lightning orb |

Composition: detailed glossy 3D chibi, high front-top camera, face forward, crest top-center, arms at sides, glowing orb bottom-center above pointed gold shield pedestal, pale tile, green surround.

### Figure-only extraction (REQUIRED for battle)

Battle units are two layers: fixed rank shape (drawn in code per design system) + **figure alone with no backdrop**. Extract each figure from its shield image: mask out green surround, pale tile, and gold shield fill; keep figure + orb; erode edges 1–2px to remove gold fringe; verify on checker + rank-color contact sheet (no halo). Deck cards/VS/portraits may use the full shield version. (Known artifact from prior extraction: Storm Pixie's small hair lightning bolt sits in the shield layer and is lost; orb bolt remains — acceptable, or repaint.)

## Concepts — `concepts/`

- `concept-sheet.webp` — approved character sheet (Archer/Ember/Frost/slime/boss golem), style lock reference.
- `battle-mockup-early.webp` — first approved battle mockup; superseded by `../mockups/` for layout, still valid for palette/mood.
- `hero-portrait.webp` — hero (crystal archer queen) portrait for hero circle/detail.

## Backgrounds — `backgrounds/`

- `dual-arena-bg.webp` — river-split dual arena (red top/blue bottom, lime grids, U-paths). Reference/dressing source; final battlefield may repaint dressing around larger boards — boards must never shrink to fit background art.

## UI kits — `ui/`

- `ui-kit-v2.webp` — wooden tray, INCOMING/WAVE/LIVES/BOSS frames, cards, SUMMON (magenta chroma source).
- `ui-kit-v1.webp` — banner plaque, pause/speed, HP bars, card frames, mana, stars (magenta chroma source).
Chroma-key, slice nine-slice where needed; rebuild in code with design-system construction if slicing looks soft.

## Sprite sheets — `sheets/`

- `guardians-sheet.webp` — 5 guardians on magenta chroma (earlier style; shield versions above supersede for battle).
- `enemies-sheet.webp` — slime, red imp runner, brown brute, horned crystal golem boss (Gloomhorn) on magenta chroma. Current mob/boss source; slice + key + despill.

## Naming for new assets

`{subject}-{variant}-{state}@{scale}x.webp`, e.g. `archer-figure-idle@3x.webp`. Keep prompts/licenses with sources. New characters: generate from the locked style (concept sheet + shield composition), Marck approves concepts before production.
