# Screen specifications

Reference viewport **390×844**. Sizes below are at reference; scaling rules in `LAYOUT-RESPONSIVE.md`. Every screen needs an approved mockup in `../mockups/` before implementation; this spec + mockup together are the contract. Hierarchy rule everywhere: one primary action per screen, biggest and brightest; secondary info smaller and dimmer; nothing below 12.5px text.

## 1. Battle (the core screen)

Zones top→bottom (% of viewport height, safe areas excluded):

| Zone | Height | Contents |
|---|---|---|
| Opponent strip | 7% | Rival avatar+name left, rival mini deck (5 cards ~34×44) center, rival hero circle right (48px), pause + speed round buttons (45px) far right/left |
| Rival arena | 26% | Red-trim board, U-path, spawn arch, gate; rival units/mobs |
| Center strip | 6% | Rival hearts left, center pill: WAVE n + progress bar + boss name/timer, player hearts right |
| Player arena | 26% | Blue-trim board, U-path, portal, crystal gate; player units/mobs |
| Command zone | 35%* | Mana flask+amount, SUMMON, hero, deck cards (below) |

*Command zone flexes with aspect ratio; arenas keep square-ish tiles (see responsive rules). Boards span 92–99% of width; tile ≈61px @390w; guardian figure 92–110% tile width; normal mob 55–65% path width, tank ~80%, boss ~110%.

Command zone layout: row 1 — mana flask + amount (display.md) left, SUMMON button center (194×62, green, cost with mana icon, affordable pulse), hero circle right (68px, charge ring, ready glow). Row 2 — 5 deck cards (69×116 each, gap 8): portrait, Lv badge, upgrade arrow + cost, affordable/unaffordable states per design system. Emote bubble button small above hero. Incoming-wave preview: compact 2×2 mob portraits + counts, collapsible, top-left over rival arena edge — never covering board tiles.

Interactions: tap SUMMON (summon drop animation), drag or tap-tap merge (partner outline pulse), tap card = upgrade that type (confirm only if MAX), tap hero when charged = arrow rain, pause/speed buttons. Toasts appear on the river strip, never over boards.

## 2. VS / countdown

Full-screen over dimmed arena. Two wide player banners (hero art, name, clan tag, avatar) top/bottom, VS diamond center (gold/blue), both decks shown as mini cards under each banner, boss preview pill. **No start button.** After ~1.2s: automatic countdown 3-2-1 (display.xl numbers center, scale/fade per design system); summoning allowed during countdown; wave 1 spawns at 0.

## 3. Pause / settings

Dim backdrop, centered panel (86% width): title ribbon "PAUSED", music/SFX sliders, vibration toggle, speed toggle, buttons: Resume (primary green), Settings, Forfeit (red, opens confirm dialog: "Forfeit match?" Yes/No — No is primary-styled to prevent accidents). All targets ≥48px.

## 4. Victory / defeat

Full-screen: ribbon title (VICTORY gold / DEFEAT red), 1–3 stars animated in sequence (victory), reward scroll/panel (gold, cards, trophies), stats rows (waves, kills, merges, hearts left, damage by guardian as horizontal bars), both decks compared, primary button: Play Again; secondary: Lobby. Confetti particles on victory (capped, subordinate).

## 5. Lobby

Top: currency bar (Shards, gold, + buttons). Hero panel: big hero art left, player level badge, deck of 5 cards with Lv + progress bars, cooldown/hero info. Center: big PvP button (primary) + Co-Op button, arena/league badge with trophies. Bottom nav (5 tabs, icons+labels, selected tab raised/gold): Shop, Cards, Battle (center, biggest), Clan, Events. No offer popups.

## 6. Deck / collection

Currency bar top. Deck panel (hero + 5 selected cards, deck slots 1–5). Filter row: rarity/faction icons. Card grid 4 columns: portrait, Lv bar, progress, rarity frame, selected check. Tabs: Units / Hero / Spells / Perks. Tap card → card detail. Drag or tap-to-swap into deck.

## 7. Card detail (popup)

Splash art top half with name + rarity banner, level card + progress, stat tiles (Damage, Attack speed, Ability), ability description, talent row (locked states), buttons: Selected/Select (primary), Upgrade with cost. Red X close. Prev/next arrows.

## 8. Hero (popup/screen)

Big splash art, rarity banner, level, ability stat tiles (e.g. units affected, mana generated, duration, damage increase), charge/cooldown info, tabs (info/stats/talents). Same popup construction as card detail.

## 9. Shop

Currency bar, daily cards row (3 cards, price in gold, refresh timer), chests row (transparent contents + published odds), cosmetics row (fixed price in Shards). No paid random chests, no countdown-pressure offers, no popups on entry. Prices always visible before tap; purchase confirm dialog.

## 10. Tutorial + intro cutscene

Intro: ≤7s skippable sprite cutscene (portal opens, guardians assemble, crystal) dissolving into tutorial battle. Tutorial: scripted solo battle, step prompts with dimmed focus + arrow (summon → merge → upgrade → hero), each step one action, progress dots, skip button. Ends with reward + lobby unlock. New systems unlock gradually after tutorial (deck builder, shop, events, clan in that order).
