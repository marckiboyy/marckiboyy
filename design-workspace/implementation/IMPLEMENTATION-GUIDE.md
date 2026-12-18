# Implementation guide

## Build order (one screen/feature per iteration, screenshot gate each)

1. **Project scaffold:** Vite + TypeScript + PixiJS, tokens import, responsive viewport/safe-area shell, font loading (Lilita One + Fredoka).
2. **Design-system components:** button (5-layer construction + states), panel, ribbon title, deck card, currency pill, popup, toast. Storybook-style test page screenshot vs design system.
3. **Battlefield static:** both arenas, boards, paths, river, dressing, fixed rank shapes. Screenshot vs battle mockup (empty board).
4. **Units & enemies:** figure extraction (see `../assets/ASSETS.md`), two-layer unit view, mob sprites, HP bars. Crowded-board screenshot.
5. **Core loop:** summon, merge (drag + tap-tap), upgrades, mana, targeting, unique projectiles, effects with caps.
6. **Match flow:** VS → countdown → waves (auto, both-clear) → boss → hearts → victory/defeat. AI rival. Kill-transfer. Hero.
7. **HUD & command zone** to mockup; pause/settings; toasts.
8. **Meta screens:** lobby → collection/deck → card detail → hero → shop. Each behind its approved mockup.
9. **Tutorial + intro cutscene.**
10. **Polish pass:** animation timings audit, sound, performance (60 fps crowded board + boss), accessibility (color-blind rank pips, reduced motion).

## Asset usage

- Use only `../assets/` approved art; naming and extraction rules in `../assets/ASSETS.md`.
- Export sprites at 2×/3× display size, WebP/PNG with transparency, trimmed, consistent anchor (figure center = rank-shape center).
- Nine-slice panels/buttons/trays from UI kits where flat CSS can't reach mockup quality.

## Screenshot QA process (mandatory per screen)

1. Capture build screenshots at **360×740, 390×844, 430×932** for: screen entry, primary interaction, crowded/stressed state, edge state (disabled/unaffordable/locked).
2. Place each beside the approved mockup (same size). Score separately: layout zones, proportions, character quality, board depth, UI construction, typography, color, readability, polish.
3. Tolerances: zone heights ±2% vh, element sizes ±8%, colors exact tokens, no text below minimums, no overlap/clipping at any size.
4. Fix the largest gap first; re-capture. Repeat until within tolerance.
5. Report: what was verified, what is placeholder, what needs real-device check (drag feel, fps, safe areas on physical iPhone). Never present self-assessed quality as acceptance.

## Acceptance checklist (per screen)

- [ ] Matches approved mockup within tolerances at all three sizes
- [ ] All states present: affordable / unaffordable / disabled / pressed / selected (as applicable)
- [ ] Touch targets ≥44px; drag has tap alternative
- [ ] No text <12px; display type stroked per design system
- [ ] Animations use design-system timings/easing
- [ ] Gameplay spec items touching this screen verified working
- [ ] 60 fps on crowded state; particles within caps
- [ ] No copied assets/names; English text
- [ ] Screenshots attached to the delivery report
