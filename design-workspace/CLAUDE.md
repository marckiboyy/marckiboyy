# CLAUDE.md — ShardGuard TD implementation rules

You are implementing ShardGuard TD, an original mobile tower-defense game. This workspace is your complete design foundation. **Do not invent design decisions** — if something is not specified here or in an approved mockup, ask rather than guess.

## Read order (before writing any code)

1. `README.md` — workflow and status
2. `MOCKUP-REVIEW.md` — known mockup deviations; current mockups are style references until corrected and approved
3. This file — hard rules
4. `design-system/DESIGN-SYSTEM.md` + `design-system/tokens.json`
5. `screens/SCREENS.md` + `screens/LAYOUT-RESPONSIVE.md`
6. `gameplay/GAMEPLAY-SPEC.md`
7. `implementation/IMPLEMENTATION-GUIDE.md`
8. `assets/ASSETS.md` + the approved mockup for the screen you are building (`mockups/`)

## Hard rules

1. **Original assets only.** Never copy Rush Royale (or any game's) characters, artwork, names, icons, text, or sounds. Rush Royale is a reference for layout logic, proportions, and polish level only.
2. **Only corrected, approved mockups are the source of truth.** Implement an approved mockup as drawn. The current four images are style references with known deviations listed in `MOCKUP-REVIEW.md`; until corrected versions are approved, written specs win over invented mockup content. If no approved mockup exists for a screen, do not build that screen yet.
3. **Screenshot acceptance.** Every screen must be screenshot-compared against its mockup at 360×740, 390×844, and 430×932 before it counts as done (process in `implementation/IMPLEMENTATION-GUIDE.md`). "Looks good to me" is not acceptance.
4. **Responsive full-viewport.** The game fills `100dvw × 100dvh` with safe-area insets. Never a fixed design canvas scaled down. Layout is computed from the actual viewport per `screens/LAYOUT-RESPONSIVE.md`.
5. **Gameplay preservation.** Everything in `gameplay/GAMEPLAY-SPEC.md` must work exactly as specified. UI work must never simplify or drop mechanics.
6. **Real art, no placeholders as final.** Canvas-drawn figures, emoji, and CSS blobs are placeholders only and must never ship as character art. Use the approved sprites in `assets/` (figure extraction: see `assets/ASSETS.md`).
7. **English UI.** All in-game text is English.
8. **No monetisation in v1.** No real-money purchases, no paid random chests, no offer popups.
9. **Touch-first.** Minimum touch target 44×44 px; drag actions always have a tap-tap alternative.

## Tech recommendation

**Vite + TypeScript + PixiJS** (WebGL 2D renderer), plain DOM/CSS for menus/HUD where practical, Pixi canvas for the battlefield.

Rationale:
- PixiJS gives sprite batching, filters, and 60 fps particle/projectile counts that hand-rolled Canvas 2D struggles with, plus a scene graph that maps cleanly to units/boards/effects.
- TypeScript + Vite: fast dev server, HMR for visual iteration, typed design tokens imported directly from `design-system/tokens.json`.
- DOM for text-heavy UI (cards, menus, popups) gives crisp typography, accessibility, and easy responsive layout; canvas only where game rendering needs it.
- Alternative considered: plain Canvas 2D — acceptable fallback, but expect more manual work for effects and performance. Do not use a heavy game engine (Unity/Godot) unless Marck decides to go native later; web-first keeps iteration and sharing instant.

## Component structure

```
src/
  main.ts                  entry, viewport/safe-area setup
  tokens.ts                imports design-system/tokens.json
  game/
    state.ts               match state machine (vs/countdown/battle/end)
    economy.ts             mana, summon cost ladder, upgrades
    units.ts               guardian definitions (data-driven)
    enemies.ts             mob/boss definitions (data-driven)
    waves.ts               wave tables, auto-advance logic
    ai.ts                  rival AI (summon/merge/upgrade)
    combat.ts              targeting, projectiles, damage, abilities
  render/
    battlefield.ts         Pixi scene: boards, paths, river, dressing
    unitView.ts            two-layer unit: fixed rank shape + rotating figure
    enemyView.ts           mob sprites, HP bars, status overlays
    effects.ts             projectiles, particles, floating numbers (capped)
  ui/
    hud.ts                 opponent strip, center strip, command zone
    deckCards.ts           guardian cards + states
    summonButton.ts, heroButton.ts
    screens/               vs, pause, settings, victory, defeat, lobby,
                           collection, cardDetail, hero, shop, tutorial
  input/
    dragMerge.ts           drag + tap-tap merge, partner highlight
```

Data-driven rule: guardians, mobs, bosses, waves, and arenas are data tables, not hard-coded branches, so content can grow without rewrites.
