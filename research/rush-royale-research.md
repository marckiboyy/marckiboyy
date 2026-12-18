# Research: Rush Royale (Tower Defense) – genre-analyse

> Formål: Forstå hvad der gør Rush Royale (udgivet af MY.GAMES / IT Territory, okt.–dec. 2020) til et stærkt mobilspil, så vi kan bygge **vores eget originale spil i samme genre** (merge‑tower‑defense med PvP/Co‑op).
> Kilder: web-research (se bund) + brugerens 16 screenshots (version fra december 2026, spiller lvl 54, League 1, ~4000 trofæer).
> Bemærk: Tal og balancering ændres jævnligt i patches. Alt markeret *(screenshot)* er aflæst direkte fra billederne.

---

## 0. Kernen i én sætning

To spillere har hver sin **3×5‑grid**. Man bruger **mana** på at *summone* tilfældige enheder fra sit **5‑korts deck**, **merger** to ens enheder med samme rang til én enhed med højere rang (men tilfældig type fra decket), og forsvarer sig mod **bølger af monstre** der løber rundt om griddet. Hver bølge slutter med en **boss**. Mister du 3 liv, taber du.

Det, der gør det fedt: konstant **beslutningspres** (merge nu eller vent?), **tilfældighed** (hvilken enhed kommer ud af merge?) og **synergier** mellem kort, talents, hero og artefakter.

---

## 1. UI / UX

### 1.1 Overordnet stil
- **Portræt‑format**, én hånd. Alt vigtigt inden for tommelfingerens rækkevidde i bunden.
- Stil: blød, farverig **"cartoon fantasy"** – tykke outlines, mætte farver, store runde knapper med 3D‑bevel og drop‑shadow, gul/orange som primær CTA‑farve, blå som sekundær.
- Font: tyk, rund display‑font med mørk outline (læsbar oven på alt).
- **Farvekodet sjældenhed** overalt: grå/hvid (Common), blå (Rare), lilla (Epic), guld/orange (Legendary). Ses på kortrammer, bannere ("Epic Hero" i lilla, "Legendary Card" i guld).

### 1.2 Kamp‑skærm (screenshots 3, 15, 16)
Lodret delt i to:
- **Top (modstander):** modstanderens grid, deres 5 kort i en række med level‑badge ("L.4", "L.1"), deres hero‑knap (stor rund, guld ring) + navn.
- **Midterbar:** liv (3 hjerter hver), `Wave 3`, bølge‑/bossnavn (fx "Bedlam", "Tribunal"), nedtæller `00:15`, overgivelsesflag, mana‑bonus `+4% / +6% / +10%` stigende per bølge. Under boss‑fase: **dobbelt HP‑bar** "Your Bosses / Opponent's Bosses" (461K vs 705K) – direkte race.
- **Bund (dig):** dit grid (3 rækker × 5 kolonner), dit mana (`644`, `2631`, `9558`) med multiplikator (`x1.04 → x1.1`), **Summon‑knap** i midten med pris (`520 → 650 → 690`, stiger for hver summon), **5 kort‑slots** med upgrade‑pris (`100` mana) og level (`L.1`), **hero‑knap** nederst til højre (cooldown‑ring), chat/emote‑boble, og en **buff/aktiv‑knap** (sekskantet ikon).
- Enhedernes **rang vises med pips/symboler** og ramme‑form (skjold, diamant, cirkel) – hver enhedstype har sin egen silhuet‑ramme, så man kan genkende dem lynhurtigt.
- Skadetal flyver op i stort gult/orange (`57430`, `41202`), forkortet med K/M.
- **Tooltips:** langt tryk på et kort viser talents i et lyst panel med farvede nøgletal (blå = tal, orange = nøgleord som "balance sphere", "Harbinger").

### 1.3 UX‑principper man bør kopiere (genremæssigt)
1. **Drag‑to‑merge**: træk én enhed oven på en identisk → merge. Ugyldige mål lyser ikke op.
2. **Highlight af gyldige merge‑partnere** når man løfter en enhed.
3. **Alt i store tal**: mana, pris og liv er altid synlige; ingen menuer i kamp.
4. **Progressiv afsløring**: talents, heroes, artefakter og co‑op‑etager låses op gradvist.
5. **Belønnings‑feedback**: VS‑skærm, VICTORY‑banner med maskot der holder pokal, partikel‑regn, statistik‑skærm.
6. **Badges/røde prikker** på alt hvor der er noget at hente (52 kort klar, "Free", timere "7h 31m").

---

## 2. Funktioner (systemer)

### 2.1 I kampen
| System | Beskrivelse |
|---|---|
| **Mana** | Tjenes ved at dræbe monstre + passiv indkomst; multiplikator stiger per bølge. |
| **Summon** | Placerer tilfældig enhed (rang 1) fra dit deck på et tilfældigt ledigt felt. Prisen stiger +10 for hver summon (ca. 100 → …). |
| **Merge** | 2 ens enheder med samme rang → 1 tilfældig enhed fra decket med rang +1. Maks rang 7. |
| **In‑battle upgrade** | Brug mana på at opgradere en korttype (L.1 → L.5) for kampen – boost til alle enheder af den type. Pris stiger (100, 200, 400 …). |
| **Hero** | Aktiv evne med cooldown (fx 37,25 s *(screenshot)*). Hero‑passiver påvirker hele decket. |
| **Bølger & boss** | Monstre: normale, hurtige, tanke, "speed"‑ og "mini‑boss"‑varianter. Efter tidsgrænse ryddes banen og en **boss** spawner (tilfældig boss med særevne: teleporterer enheder, gør dem til sten, fjerner felter, lægger skjold osv.). |
| **PvP‑spejl** | Monstre du dræber sendes videre til modstanderens side (pres på begge). |
| **Liv** | 3 liv; hvert monster/boss der når enden tager liv. |
| **Emotes** | Prædefinerede emotes, ingen fri chat i kamp. |

### 2.2 Uden for kampen
- **Kort‑samling** (`Found 72/82` *(screenshot)*): units, heroes, spells & artefakter, perks.
- **Opgradering** af kort med **guld + dubletter** (fx Monk lvl 12→13: 60.000 guld + 6 "essens"/kopi). Hvert level giver mere skade, hero‑cooldown‑reduktion osv.
- **Ascension / Talents**: på højere levels vælges ét af to talents per tier (lvl 9, 11, 13, og et fast ved 15).
- **Crit damage (samlet %)**: hver gang man opgraderer et kort, stiger kontoens globale crit‑damage (`871%` *(screenshot)*). Bruges som "power level" og som krav til co‑op‑etager/kapitler.
- **Hero‑levels & hero‑cooldown**: hero‑kort opgraderes med egne ressourcer.
- **Artefakter / Spells** (fx *Enchanted Sword* lvl 9: damage 167, damage boost 16,5%, debuff 11%, exhaustion 27%, hero cooldown 5% *(screenshot)*). 3 artefakt‑slots ved siden af heroen.
- **Deck‑slots**: 5 gemte decks (fanerne 1–5).
- **Ugentlig fraktion‑bonus**: én fraktion får en buff hver uge (banner: "Using the hero's ability has a chance to increase the ranks of faction units…").
- **Damage‑bonus‑banner** (871% med sværd‑ikon) i kort‑menuen.

---

## 3. Modeller: enheder, heroes, monstre

### 3.1 Fraktioner (vist som 6 diamant‑ikoner i kortsamlingen)
Spillet opdeler kort i fraktioner (fx *Technogenic Society, Kingdom of Light, Forest/Nature, Dark/Undead, Elementals* + "Multifaction" siden update 35). Fraktion styrer hvilke buffs, events og heroes der synergerer.

### 3.2 Enhedsarketyper (genren – vigtigst for vores design)
| Arketype | Funktion | Eksempler i RR |
|---|---|---|
| **DPS / Carry** | Skalerer med merges/tid, vinder sent i spillet | Monk, Cultist (souls), Demon Hunter, Inquisitor, Dryad |
| **Support / buff** | Boost naboer (angrebshastighed, skade) | Bard, Banner, Harlequin (kopierer naboer) |
| **Debuff** | Svækker monstre (gift, armor‑break, slow) | Poisoner, Ice Mage, Chemist |
| **Mana‑generator** | Giver ekstra mana | Priestess (Gift of the Heavens / Prayer for Two *(screenshot)*), Witch |
| **Merge‑manipulator** | Kan merge med alt / skifter type / klonning | Mime, Trickster/Harlequin, Summoner, Portal Keeper |
| **Crowd control** | Stopper bølger/boss | Ice/Frost, Thunderer, Sentry |

### 3.3 Eksempler på talents (fra screenshots)
- **Cultist – Harbinger of Evil:** souls ved merge/absorb/sacrifice, +2,5% skade per soul; ved 20 souls bliver en Cultist i "Demonic Form" til *Harbinger* (+30% atk speed og skade).
- **Monk – Equilibrium:** tilfældig Monk får en *balance sphere*; merge/rank‑up med den giver alle Monks +9% skade (efter 60 stacks kun +2%). Sfæren forsvinder efter 10 s; Monk i et "kryds" absorberer automatisk.
- **Monk – Illumination:** aktivering af buff har 50% chance for at hæve rangen på en tilfældig Monk.
- **Monk talent‑træ:** Blessing / Equilibrium → Tranquility / Illumination → Rebirth / Novice (lvl 13) → Nirvana (lvl 15). Visuelt et "stjernekort" med to grene og grøn linje for valgt sti.
- **Priestess:** 45% chance for 2 specialfelter der giver 150 mana ved merge (maks 2× per 20 s); 20% chance for dobbelt mana ved død/merge.

### 3.4 Heroes
- Rarity: Common, Rare, Epic, Legendary. Eksempler: Captain/Trainer, Trickster, Elementalist, Gadget, Snowflake, **Mermaid** (Epic: 5 enheder, generer 50 mana, boble 25 s, +10% skade *(screenshot)*), Flicker, Zeus, Necromancer, Fortuna, Lucia.
- Hver hero har en **aktiv evne** + passiver, egen splash‑art, eget hero‑kort med level.

### 3.5 Monstre & bosser
- Monstre går langs en sti **rundt om griddet** (ind fra portal øverst til venstre, ud ved porten nederst til højre).
- Bosser har navne og mekanikker (fx "Bedlam", "Tribunal"; i spillet desuden typer der stjæler/forsteller enheder, sætter sten på felter (se screenshot 16: stenblokke på modstanderens grid), healer sig, spawner minions).
- HP skalerer pr. bølge; i sene bølger ses HP i millioner (38,2M).

---

## 4. Startside, baner, PvP, events, shop

### 4.1 Opstart
- Loading‑skærm med stor key‑art (karakter + bjørn), logo, progressbar med animeret maskot (and med ambolt) og tips.

### 4.2 Hovedskærm / Battle‑fane (screenshot 11)
- Top: valuta – **krystaller/gems** (127), **guld** (1362) med "x2 Free"‑bonus, **energi/flamme** (1/10).
- Spillerkort: avatar, navn, trofæer (4049), clan‑knap, quests‑knap, menu.
- **Season/progress‑bar** (13/25).
- **League** (League 1) med pokal‑sti og belønningsikon.
- Sidepaneler: gratis kort‑kister med timer, tilbud (−75%, x12 value, nedtælling).
- **Aktivt deck** med hero‑splash, 5 kort, 3 artefakter, cooldown og deck‑faner 1–5.
- To store knapper: **PvP** (gul) og **Co‑Op** (blå), begge med "se reklame for bonus".
- Bundnavigation (5 faner): **Shop · Cards · Battle · Clan · Events**.

### 4.3 Spiltilstande
- **PvP:** matchmaking ("Search for opponents on the Isle of …"), tips‑karrusel, VS‑skærm med bannere, sejr giver trofæer + guld. Ligasystem på trofæer.
- **Co‑Op:** 2 spillere deler midter‑rækken/forsvarer sammen mod uendelige bølger; jo flere bølger, jo flere belønninger. Kræver energi. Kapitler/etager kræver min. crit damage.
- **Events:** tidsbegrænsede tilstande med ændrede regler – fx *Rush for Glory* (byg deck ved at vælge 1 af 3 tilfældige kort), turneringer (*Supremacy Tournament*), clan‑dragon‑kampe, sæson‑events.
- **Clan:** chat, kort‑donation, clan‑turneringer i divisioner, fælles boss/drage.

### 4.4 Shop & økonomi
- **Valutaer:** guld (opgraderinger), gems/krystaller (premium), energi (co‑op), event‑valuta, "essens"/fragmenter til legendariske kort.
- **Kister/chests** (forskellige sjældenheder, golden chests), **dagligt tilbud**, **season pass** (gratis + premium linje), **starter‑packs**, **reklamer** for bonus.
- **Daglige quests**, login‑belønninger, "Star of the Week".

### 4.5 Kampens slutning (screenshot 12–13)
- VICTORY/DEFEAT‑banner med maskot.
- Statistik: samlet skade, skade pr. kort (bar‑graf), trofæer, crit %, "waves won 5/0", del‑knap.

---

## 5. Decks, animationer, talents

### 5.1 Deckbygning (genrelogik)
- 5 kort + 1 hero + 3 artefakter.
- Typisk opbygning: **1 carry** + **1–2 support/buff** + **1 mana/merge‑hjælper** + **1 debuff/CC**.
- Eksempel fra brugerens deck: Harlequin, Engineer‑type, **Monk (carry)**, Inquisitor‑type, Dryad‑type + Captain hero. Resultat: Monk lavede 172,9M af 173M skade – klassisk "én carry, resten understøtter".
- Merge‑tilfældighed betyder at **færre carry‑typer = mere konsistens**; derfor er "støtte der ikke selv skal merges" værdifuld.

### 5.2 Animationer & feedback
- **Summon:** enhed "popper" ind med squash‑and‑stretch + støvsky.
- **Merge:** de to enheder flyver sammen, lysglimt, ny enhed med rang‑pips.
- **Idle:** alle enheder har let vippe/åndedræts‑loop.
- **Angreb:** projektiler (kugler, ild, grønne sjæle, energi‑bolde) med trails; hit‑flash.
- **Buff‑ringe:** farvede firkant‑glød om felter (grøn, cyan) for aktive effekter.
- **Boss:** zoom/rystelse, stor HP‑bar, særlige fx (lilla portal, sten der falder).
- **UI:** knapper skalerer ned ved tryk, belønninger tælles op, konfetti/stråler ved sejr, kort‑afsløring fra kiste med glød i rarity‑farve.
- **Splash‑art** i høj kvalitet for heroes/kort (fx Mermaid, Monk).

### 5.3 Talents (opsummering)
- Låses op via **ascension** på højere kortlevels.
- Valg mellem **to talents per tier** → reel build‑diversitet med samme kort.
- Talents ændrer ofte *mekanik* (ikke kun tal): nye ressourcer (souls, spheres), transformationer (Harbinger), nye feltstyper (mana‑tiles).

---

## 6. Hvad betyder det for vores spil? (anbefalinger)

**Vigtigt:** Vi laver **et originalt spil i samme genre** – ikke en kopi. Vi må gerne bruge genre‑mekanikker (grid, merge, mana, bølger, PvP/co‑op, talents), men **ikke** Rush Royales navn, logo, karakterer (Monk, Cultist, Mermaid…), art, lyd, specifikke talent‑navne/tekster eller nøjagtige UI‑layout.

Forslag til originalt twist:
1. **Eget univers & fraktioner** (fx 5 egne fraktioner med egen visuel identitet).
2. **Egne enhedsarketyper** med nye mekanikker (fx enheder der påvirker *rækker/kolonner*, eller grid‑felter med terræn).
3. **Merge‑regel med twist** (fx vælg mellem 2 udfald i stedet for ren tilfældighed).
4. **Kortere sessioner** (2–3 min) og offline‑venlig solo‑tilstand.
5. **Fair monetisering** (kosmetik + battle pass, mindre pay‑to‑win), da det er en hyppig klage i RR‑anmeldelser (pay‑to‑win, matchmaking, lag ved merges).

### MVP‑scope (forslag)
- 3×5 grid, mana, summon, merge (rang 1–7), 8–10 originale enheder, 1 hero, 10 bølger + 3 bosser, solo vs. AI + simpel PvP‑simulering, menu med deck‑valg og opgraderinger.

---

## 7. Åbne spørgsmål til dig
1. Hvilken platform/motor er ZIP‑filen i (Unity, Godot, web/HTML5, React Native…)?
2. Skal spillet have rigtig online PvP, eller er AI‑modstander nok i første omgang?
3. Har du egen art/assets, eller skal vi generere originale?
4. Hvilket univers/tema ønsker du (vi skal væk fra RR's karakterer og look)?

---

## Kilder
- [Wikipedia – Rush Royale](https://en.wikipedia.org/wiki/Rush_Royale)
- [App Store – Rush Royale: Tower Defense TD](https://apps.apple.com/us/app/id1526121033)
- [Rush Royale Fandom Wiki](https://rushroyale.fandom.com/wiki/RushRoyale_Wiki) · [Patchnotes](https://rushroyale.fandom.com/wiki/Patchnotes)
- [Lucidpuzzle – Tier list (update 35.0)](https://www.lucidpuzzle.com/rush-royale-tier-list/)
- [Mobi.gg – tier list](https://mobi.gg/en/tips/rush-royale-tier-list/) · [Commonsensegamer – tier list](https://commonsensegamer.com/rush-royale-tier-list-best-cards-in-the-game-in-2024/)
- [BlueStacks – beginner guide](https://www.bluestacks.com/blog/game-guides/rush-royale/rr-beginner-guide-en.html) · [deck building guide](https://www.bluestacks.com/blog/game-guides/rush-royale/rr-deck-building-guide-en.html)
- [Alucare – how to get started](https://www.alucare.fr/en/how-to-get-started-on-rush-royale/)
- [Officielle nyheder – update 27.1](https://rushroyale.my.games/en/news/48/welcome-to-update-271) · [update 20.0](https://rushroyale.my.games/en/news/20/welcome-to-update-200)
- [Vocal.media – events guide](https://vocal.media/gamers/rush-royale-events-complete-guide-to-rewards-tips-and-strategies)
- [Funovus – genre-analyse](https://funovus.com/blogs/rush-royale)
- Brugerens 16 screenshots (dec. 2026)
