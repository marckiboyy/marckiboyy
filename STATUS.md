# ShardGuard TD — build status

Follows `design-workspace/CLAUDE.md` and `implementation/IMPLEMENTATION-GUIDE.md`.
Screens without an approved mockup are **not** built (hard rule 2).

## Done

| Step | What | Verified |
|---|---|---|
| 1 Scaffold | Vite + TypeScript + PixiJS, tokens imported from `tokens.json` (no retyped hex), full-viewport shell with safe areas, live UI scale `clamp(vw/390, 0.85, 1.25)`, Lilita One + Fredoka self-hosted | `npm run build`, `npm run typecheck` |
| 2 Design system | Button (5 layers + pressed/disabled/affordable/unaffordable), SUMMON (incl. MERGE FIRST), round pause/speed, deck card (Lv, rarity colour + ornaments, upgrade cost, MAX, locked, selected), hero circle with charge ring + ready glow, hearts, currency pill (no + buttons, v1 has no monetisation), mana, rank tiles 1–7 (fixed shape + pips), ribbons, panel, popup, toast | `design-system.html`, screenshots in `qa/screenshots/` at 360×740, 390×844, 430×932 |
| Assets | Figure-only guardian sprites extracted from the approved shield images; mob/boss sprites sliced from the magenta sheet | `qa/guardians-contact-sheet.png` (checker + all 7 rank colours, no halo), `npm run assets` regenerates |
| Game core | Headless match: summon ladder, merge, upgrades, buff tiles, furthest-first targeting, unique projectiles (crit/splash/slow/heavy/chain), auto waves only when both arenas clear, boss every 5th wave with telegraphed Petrify, hearts (−1 / −2), kill-transfer (+30% HP, cap 2), hero charge + arrow rain, rival AI | `npm test` — 18 tests; AI vs AI avg ≈ 4.5 min |

## Not done / blocked

- **Battle, lobby, collection, victory screens:** waiting for corrected, approved mockups (`MOCKUP-REVIEW.md`).
- **Tuning numbers** (guardian damage, mob HP/speed, mana per kill, hero values) are provisional in `src/game/*.ts`. The spec fixes mechanics, not these values; they should be imported from the existing build.
- **Guardian rarities** not specified — all Common for now.
- **Open rule:** both sides reach 0 hearts in the same step — currently the player wins; needs a decision.
- **Small art notes:** Ember Mage had a shield-border sliver erased by hand (`ERASE` in `tools/extract_guardians.py`); Storm Pixie's hair bolt survived extraction.
- Real-device checks (drag feel, fps, iPhone safe areas) not yet done.

## Commands

```
npm install
npm run dev        # http://localhost:5173  (design-system.html for the component sheet)
npm test           # game-core tests
npm run assets     # re-extract sprites (needs python3 + pillow, numpy, scipy)
npm run shots      # screenshot QA (dev server must be running)
```
