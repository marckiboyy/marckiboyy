# ShardGuard TD – asset-brief til Gemini

Spillet kører fint uden disse: ikoner er SVG, og banen males med kode. Disse assets løfter udtrykket fra "godt" til "poleret". Alle prompts er originale. Skriv **ikke** "in the style of Rush Royale" eller andre spils navne, for det giver kopier og juridiske problemer. Prompts er på engelsk, fordi Gemini rammer bedst sådan.

## Fælles stil-linje (sæt foran hver prompt)

> Bright, playful mobile-game art for "ShardGuard TD", a fantasy tower-defense set on floating "Shattered Isles" around a glowing purple Heart Shard crystal. Chunky rounded shapes, thick dark-purple outlines (#2A1440), soft cel shading with one glossy highlight from the top-left, saturated colours. Palette: royal purple #6C2BD9, gold #F7BA4C, mana blue #35B6FF, summon green #3ECF4E, danger red #E63B3B. No text, no letters, no watermark, no logo.

## Leveringsregler

- PNG med **gennemsigtig baggrund**. Kan Gemini ikke det, så brug en flad **#FF00FF magenta** baggrund, så skærer jeg den fri.
- Kvadratisk lærred, motivet centreret, cirka 8 % luft rundt om.
- Størrelser: ikoner 512×512, props 1024×1024, baggrunde 1080×1920 (portræt).
- Brug filnavnene nedenfor. Læg dem i en ZIP eller i `public/assets/gen/`, så kobler jeg dem på.

## 1. Talent-ikoner (30 stk., rundt badge)

Fælles ramme for alle: *"round gold-rimmed badge, dark purple inner disc, one bold symbol in the centre"*.

| Fil | Symbol-prompt |
|---|---|
| `talent-archer-keen-eye.png` | a glowing eye with a crosshair pupil |
| `talent-archer-quick-draw.png` | a bow with three motion streaks |
| `talent-archer-barbed-tips.png` | a jagged arrowhead |
| `talent-archer-steady-hands.png` | a gauntlet holding an arrow steady |
| `talent-archer-hawk-volley.png` | three arrows fanning out, hawk feather |
| `talent-archer-deadeye.png` | a target with an arrow in the bullseye |
| `talent-ember-wider-blaze.png` | a fireball with a wide ring of flame |
| `talent-ember-hot-hands.png` | two hands with small flames |
| `talent-ember-kindling.png` | crossed logs with a spark |
| `talent-ember-fire-ring.png` | a ring of fire |
| `talent-ember-inferno.png` | a towering flame column |
| `talent-ember-wildfire.png` | flames spreading in three directions |
| `talent-frost-deep-chill.png` | a snowflake with a clock face |
| `talent-frost-flurry.png` | a swirl of snowflakes |
| `talent-frost-sharp-ice.png` | a sharp ice crystal spike |
| `talent-frost-hoarfrost.png` | a frosted leaf |
| `talent-frost-glacier.png` | a blue glacier chunk |
| `talent-frost-blizzard.png` | a storm cloud dropping snow |
| `talent-golem-boulder.png` | a big round boulder with cracks |
| `talent-golem-momentum.png` | a rolling rock with speed lines |
| `talent-golem-granite-fist.png` | a stone fist |
| `talent-golem-quarry.png` | a pickaxe in a stone block |
| `talent-golem-mountain.png` | a small mountain peak |
| `talent-golem-titan-breaker.png` | a cracked shield split by a rock |
| `talent-pixie-live-wire.png` | a crackling lightning bolt |
| `talent-pixie-static.png` | a spark ball with tiny arcs |
| `talent-pixie-overcharge.png` | a battery-shaped crystal overflowing with lightning |
| `talent-pixie-arc-flash.png` | an arc of lightning between two points |
| `talent-pixie-thunderhead.png` | a dark cloud with a bolt |
| `talent-pixie-forked-bolt.png` | a bolt splitting into three |

## 2. Evne-ikoner (6 stk., afrundet firkant)

`ability-critical-arrows.png`, `ability-fireball.png`, `ability-ice-shard.png`, `ability-heavy-stone.png`, `ability-chain-lightning.png`, `ability-arrow-rain.png` (heltens evne)
Prompt: *"rounded-square gem-like tile with a bevelled gold edge, showing [ability] as one dynamic symbol, glowing"*.

## 3. Liga-emblemer (5 stk., skjold)

| Fil | Prompt |
|---|---|
| `league-1-mossy-glade.png` | green shield crest with moss, a sprout and a small crystal |
| `league-2-crystal-falls.png` | teal-purple crest with a waterfall and crystal clusters |
| `league-3-ember-ridge.png` | orange-red crest with autumn leaves and a glowing ember |
| `league-4-frostpeak.png` | ice-blue crest with snowy peaks and icicles |
| `league-5-stormspire.png` | dark blue-gold crest with a spire and lightning |

Hvert emblem bliver mere pyntet end det forrige: 1 er enkelt, 5 har vinger og ædelsten.

## 4. Matchmaking-emblem

`matchmaking-crystal.png` (1024×1024): *"the Heart Shard: a tall faceted purple crystal floating above a small broken rock island, gold runes orbiting it, soft magical glow"*. I dag er det en SVG-krystal; denne ville erstatte den.

## 5. Bane-props (en version pr. biome)

1024×1024, **3/4-vinkel** oppefra, lys fra øverst til venstre, blød skygge under objektet.

| Fil | Prompt |
|---|---|
| `prop-pillar-{meadow,crystal,ember,frost,storm}.png` | short stone corner pillar with a glowing crystal on top; crystal colour per biome: blue / purple / orange / white-blue / yellow |
| `prop-ruin-1.png`, `prop-ruin-2.png` | broken ancient stone column with moss and rubble |
| `prop-fence-segment.png` | short wooden fence piece, 3 posts, two rails (tileable sideways) |
| `prop-tree-{meadow,crystal,ember,frost,storm}.png` | round stylised tree: green / teal with crystal fruit / autumn orange / snowy pine / dark wind-bent tree |
| `prop-portal.png` | stone ring on the ground with a swirling purple vortex, seen from above |
| `prop-gate-crystal.png` | blue crystal on a small stone pedestal (the gate the monsters run to) |

## 6. Baggrunde

| Fil | Prompt |
|---|---|
| `bg-detail-splash.png` (1080×800) | soft golden sunburst behind a hero, light rays, faint floating islands (behind the card detail popup) |
| `bg-lobby-{meadow,…}.png` (1080×1920) | floating island landscape for each league: meadow, crystal falls, ember ridge, frostpeak, stormspire; empty foreground for UI |
| `bg-matchmaking.png` (1080×1920) | deep purple sky with swirling clouds and distant floating islands |

## 7. 3D (valgfrit, senere)

Når vi vil have 3D-figurer eller en 3D-helt i lobbyen: bed Gemini eller dit 3D-værktøj om **GLB**-filer af de fem guardians og Crystal Archer Queen i samme buttede chibi-form som kortene (brug `public/assets/cards/*.webp` som referencebilleder). Low-poly (under 15k trekanter), én idle-animation, flade toon-materialer.

## Prioritet

1. Talent- og evne-ikoner (bruges direkte i detalje-popup og tooltips)
2. Liga-emblemer
3. Bane-props (søjler, træer pr. biome)
4. Baggrunde
5. 3D
