# Responsive layout rules

## Principles

- Game fills the full viewport (`100dvw × 100dvh`), safe-area insets respected (`env(safe-area-inset-*)`). **Never** a fixed design canvas scaled down — that was the root cause of the "everything feels small" problem.
- Reference design size 390×844. All spec sizes are at reference and scale by `s = clamp(viewportWidth / 390, 0.85, 1.25)` for UI elements; battlefield tiles scale with available width/height, whichever constrains.
- Tiles stay near-square (aspect 0.95–1.05). Board width = min(96% vw, height budget × board aspect). Extra vertical space goes to arena dressing/command zone breathing room, never to stretching tiles.

## Breakpoints

| Class | Width | Rules |
|---|---|---|
| Small phone | <375 | UI scale floor 0.85; deck cards shrink first, SUMMON/hero keep ≥56px height; caption text stays ≥12px |
| Phone (reference) | 375–430 | Spec sizes as written |
| Large phone | 431–600 | UI scale up to 1.15; boards capped at 560px wide, centered, dressing fills sides |
| Tablet | 601–1024 | Portrait: game column max 640px centered with themed side dressing; larger cards (grid 5 cols in collection). Landscape: boards side-by-side option, command zone bottom |
| Desktop | >1024 | Centered phone-aspect stage (max 480×~960) with full-bleed themed backdrop; mouse hover states mirror touch states; keyboard: Space=summon, 1–5=upgrade card, Esc=pause |

## What scales vs fixed

- **Scales with viewport:** board/tile size, guardian/mob sprites, card size, SUMMON/hero, type (within clamp), spacing.
- **Fixed minimums:** touch targets ≥44px, caption text ≥12px, button lip ≥4px, outline ≥2px.
- **Fixed maximums:** board width 560px (phone/tablet portrait), panel width 86% vw / 520px, popup height 88% vh with internal scroll for text only.

## Safe areas & chrome

- Top strip below notch/dynamic island; command zone above home indicator. Background art bleeds into safe areas; interactive elements never do.
- Prevent scroll/zoom/pull-to-refresh in battle (`touch-action: none` on battlefield, `overscroll-behavior: none`).
- Handle resize/orientation change live without restarting the match; recompute layout, keep state.

## Verification sizes

Screenshot QA at **360×740** (small Android), **390×844** (reference iPhone), **430×932** (large iPhone). No overlap, no clipping, no element below minimums at any of the three.
