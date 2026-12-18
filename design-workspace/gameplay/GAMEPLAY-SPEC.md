# Gameplay specification — preserve exactly

UI/UX work must never drop or simplify these mechanics. Numbers are current tuning; balance changes only via Marck-approved tuning passes.

## Core duel

- **Dual-arena PvP vs AI** (real PvP post-v1): rival arena top (red trim), player arena bottom (blue trim), river between. Each board 5×3 = 15 tiles, sandy U-path from spawn arch to gate.
- **Deck:** 5 guardians chosen pre-match + hero. Current roster: Archer, Ember Mage, Frost Sprite, Stone Golem, Storm Pixie (roster grows to ~15; rarities Common→Legendary).
- **Summon:** button summons a random deck guardian onto a random free tile. Start mana 100, first summon 10, cost +10 per summon. Board full → "MERGE FIRST" state.
- **Merge:** drag (or tap-tap) two identical guardians of same rank → random deck guardian one rank higher, max rank 7. Rank power ≈ DPS ×rank (attack interval ÷ rank).
- **Rank visuals:** fixed rank shape+color in tile (never rotates) + figure-only sprite (no backdrop) rotating to face target. See design system.
- **Upgrades:** per guardian type, in-match, mana 100/200/400/800, +15% damage each, max 4 levels (Lv.1→MAX).
- **Targeting:** furthest-progressed mob first. **No maximum range** — every guardian can always shoot.
- **Unique projectile per guardian:** Archer arrow (crits), Ember Mage fireball (splash), Frost Sprite ice shard (slow), Stone Golem thrown stone (heavy), Storm Pixie lightning (chain). Visible flight, trail, impact.
- **Buff tiles:** 2 random per battle (+25% damage / +20% attack speed), subtle icon, merge/summon onto them to claim.

## Waves, boss, win/lose

- **Countdown start:** VS screen → automatic 3-2-1 → battle. No start button. Summoning allowed during countdown.
- **Automatic waves:** next wave starts only when **both** arenas are clear of mobs (including transferred), after a short banner. One side clear = waits (can summon/merge).
- **Boss every 5th wave** (Gloomhorn): telegraphed Petrify on both boards — marked guardians petrify unless merged away before cast. Boss preview on VS screen; boss HP bar + name in center strip.
- **Hearts:** 3 per side. Normal leak −1, tank/boss leak −2. First to 0 loses. Solo mode: crystal 10 HP instead.
- **Kill-transfer:** mobs you kill fly across the river and respawn for the opponent at +30% HP, generation cap 2 (no infinite loops).
- **Hero:** charge builds over time/kills; when ready, tap for arrow rain on your arena. Charge ring always visible.
- **AI rival:** summons/merges/upgrades in real time with human-like hesitation; symmetric economy; target ~50% win rate vs average play; match length 3–5 min.
- Pause, 1×/2× speed, mute. Victory/defeat with stars + stats + Play Again.

## Economy & simplicity rules (locked decisions)

- **Three currencies max.** Premium currency: **Shards**. Gold = soft. Mana = in-match only.
- **No monetisation in v1**; later fixed-price cosmetics only. No paid random chests (PEGI), no offer popups.
- Main menu limited to: Play, Deck, Collection, Shop, Events, Clan. Systems unlock gradually.
- New player understands the core in <1 minute. Depth from units/decks/merges/bosses, not menus.
- Clan chat v1: emotes/preset phrases only, no free text.
- **English UI** everywhere.
- Content data-driven: guardians, mobs, bosses, waves, arenas as data tables.
