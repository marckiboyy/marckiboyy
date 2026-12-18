# ShardGuard TD — Design System

Machine-readable version: `tokens.json` (same values; import it, don't retype hex codes).

## Art direction

- Glossy chunky 2.5D cartoon fantasy. Detailed cel-shaded figures, high front-top camera (~45°), face forward, crest ornament on head, stubby arms at sides, glowing orb. **Not** flat simple cartoon, not gritty realism, not glassmorphism, not flat minimalism.
- Saturated colors, thick dark-purple outlines (`#2A1440`, ~3–4% of sprite width), one hard cel shadow + highlight/rim. No gradients inside characters; gradients belong to UI construction.
- Chibi proportions: head/hat ≈ 45–55% of figure height. Silhouette + one signature prop must read at 40 px.
- Boards are physical objects: stone tray with rim/lip, pale checker tiles, sandy U-path with depth, river between arenas, trees/rocks/portal/gate dressing.

## Palette

| Token | Hex | Use |
|---|---|---|
| `ink` | `#2A1440` | outlines, text stroke |
| `purple.deep` | `#3B1D63` | panel backgrounds |
| `purple.main` | `#6C2BD9` | primary panels/banners |
| `purple.bright` | `#9B4DFF` | highlights, Epic |
| `magenta.banner` | `#BA3EB0` | ribbons, VS accents |
| `gold.main` | `#F7BA4C` | gold type, frames, Legendary |
| `gold.light` | `#FFD97A` | gloss highlight |
| `gold.deep` | `#C47F17` | button lip, frame shadow |
| `green.summon` | `#3ECF4E` | SUMMON face |
| `green.deep` | `#1E8F2E` | SUMMON lip |
| `red.danger` | `#E63B3B` | hearts, defeat, cancel |
| `blue.mana` | `#35B6FF` | mana, player trim |
| `blue.deep` | `#1668B4` | mana shadow |
| `stone.light` | `#E8E4DA` | board tiles light |
| `stone.mid` | `#CFC8B8` | board tiles dark |
| `sand.path` | `#D9A066` | U-path |
| `grass` | `#7ED957` | arena surround |
| `river` | `#2EC4C6` | center river |
| `wood` | `#8A5A33` | deck tray |
| `wood.dark` | `#5E3B1F` | tray shadow |
| `white` | `#FFFFFF` | primary text on color |
| `text.dark` | `#2B2B3A` | text on light panels |

## Typography

- Display (titles, numbers, buttons): **Lilita One**. Body/labels: **Fredoka** (500/600).
- All display text: white or gold fill, `ink` stroke ~12% of font size, soft drop shadow (0, 2px, rgba(0,0,0,.35)).
- Scale at 390 px reference width (scale proportionally, see responsive rules):
  - `display.xl` 40 — countdown, VICTORY/DEFEAT
  - `display.lg` 28 — screen titles, SUMMON
  - `display.md` 22 — wave, mana amount, costs
  - `display.sm` 17 — card level, hearts/boss labels
  - `body` 15 — descriptions, settings
  - `caption` 12.5 — minimum size anywhere; nothing smaller, ever

## Spacing, radii, elevation

- Spacing scale (px @390w): 4, 8, 12, 16, 24, 32. Screen edge padding 12; card gap 8.
- Radii: buttons 16, cards 14, panels 20, pills 999, tiles 8.
- Shadows: panels `0 6px 0 rgba(0,0,0,.25)` + `0 10px 24px rgba(0,0,0,.35)`; floating elements get contact ellipse shadows in-world.

## Button construction (all buttons, no exceptions)

Five layers: (1) drop shadow, (2) bottom lip 5px in deep shade, (3) face with vertical gradient light→main, (4) ink outline 2.5px, (5) top gloss highlight (white 35% opacity, top 40%). Inner rim light 1.5px. Press: translateY +4px, lip shrinks to 1px, 60ms. Disabled: desaturate 70%, opacity .55, no gloss. Affordable/ready: pulsing gold rim (see animation).

## Panels & cards

- Panels: purple.deep→purple.main gradient, gold frame 3px with corner studs, inner shadow top, title ribbon overlapping top edge.
- Deck cards: portrait art filling card, rarity frame (color + ornament count, never color alone), level badge top-left, upgrade arrow + mana cost bottom, faction/rank glyph top-right. Card aspect ≈ 0.6 (69×116 @390w reference, larger if space allows).
- Popups: dim backdrop rgba(20,8,40,.6), panel scales in with overshoot, red circular X top-right (44px target).

## Rarity (frame color + ornaments + label)

| Rarity | Color | Ornaments |
|---|---|---|
| Common | `#9AA3B2` | plain frame |
| Uncommon | `#3ECF4E` | 1 corner stud |
| Rare | `#35B6FF` | 2 studs + top gem |
| Epic | `#9B4DFF` | 4 studs + side wings |
| Legendary | `#F7BA4C` | crown top + wings + glow |

## Rank (merge level 1–7): shape + color, fixed in tile

| Rank | Shape | Color |
|---|---|---|
| 1 | circle | `#F7BA4C` gold |
| 2 | triangle | `#B8E62E` lime |
| 3 | square | `#3ECF4E` green |
| 4 | diamond | `#35B6FF` blue |
| 5 | pentagon | `#9B4DFF` violet |
| 6 | hexagon | `#FF4FA3` pink |
| 7 | shield | radiant gold `#FFD97A` + glow |

Rank shape is drawn under the figure, upright, **never rotates**. Figure layer rotates to face target. Rank also shown by small stars/pips at tile bottom edge for color-blind safety.

## Icons

Chunky filled glyphs with ink outline and one highlight, drawn on a 24px grid, min display 20px. Mana = blue flask/crystal, hearts = red heart in bronze shield, boss = skull, upgrade = green up-arrow, hero charge = ring around portrait.

## Animation timings & easing

| Event | Timing | Easing/notes |
|---|---|---|
| Button press | 60ms | ease-out, sink 4px |
| Popup in | 220ms | back-out overshoot 1.06 |
| Screen transition | 300ms | ease-in-out slide/fade |
| Summon drop | 280ms | squash 1.38/0.62 → bounce → settle |
| Merge glide | 180ms | ease-in-out, partner flash |
| Merge pop | 320ms | scale 0.3→1.28→0.95→1.0 + shockwave ring |
| Attack wind-up | 60–80ms | then lunge 4–6px, recoil |
| Figure turn to target | ~10 rad/s | shortest arc, ease-out |
| Hit flash | 65ms | white overlay + jiggle |
| Death pop | 200ms | scale up + fade, mana orbs Bézier to counter |
| Damage numbers | 600ms | rise + fade; aggregate normal hits 0.38s; crits pop 1.6× with starburst |
| Countdown number | 700ms each | scale 1.6→1.0, fade last 150ms |
| Affordable pulse | 900ms loop | gold rim opacity .4↔1 |
| Hero ready | loop | ring glow + portrait bounce |

Particles are subordinate: max ~10px, capped counts (≤110 alive), lifetime ≤0.6s, never cover units. Towers are the biggest readable element; effects second.

## States

- **Affordable:** full color, gold rim pulse, cost text white.
- **Unaffordable:** desaturated 60%, cost text red, no pulse; tap shakes + "Not enough mana" toast.
- **Disabled/locked:** grey, lock icon, no press sink.
- **Pressed:** sink 4px (above).
- **Selected:** gold outline 3px + slight scale 1.04 + check badge where relevant.
- **Merge partner (dragging):** clean outline pulse on valid partners, dragged figure lifts 1.18× with shadow.
