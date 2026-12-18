/** Player-facing text for guardians (English). Numbers in {braces} get highlighted. */
export const ABILITY_TEXT: Record<string, { title: string; text: string }> = {
  archer: { title: 'Critical Arrows', text: 'Arrows have a {20%} chance to crit for {2.5×} damage.' },
  'ember-mage': { title: 'Fireball', text: 'Fireballs splash {50%} damage to nearby monsters.' },
  'frost-sprite': { title: 'Ice Shard', text: 'Ice shards slow the target to {60%} speed for {1.5s}.' },
  'stone-golem': { title: 'Heavy Stone', text: 'Thrown stones deal {+50%} damage to tanks and bosses.' },
  'storm-pixie': { title: 'Chain Lightning', text: 'Lightning jumps to {2} more monsters at {60%} damage each.' },
};

export const LORE: Record<string, string> = {
  archer: 'Raised on the cliff villages of the outer isles, archers learned to hit a gull at three hundred paces before the Rift ever opened. Now every arrow is tipped with a sliver of the Heart Shard.',
  'ember-mage': 'The ember mages keep the old forge-fires of Cinderholm alight. They say each fireball carries a spark from the first flame that ever touched the Shard.',
  'frost-sprite': 'Frost sprites drift down from the Frostpeak glaciers when the Hollow stir. Playful by nature, they treat a battle like a snowball fight that never ends.',
  'stone-golem': 'Carved from the ruins of the sunken temples and woken by shard-light, golems remember nothing of their makers. They only know that the crystal must not fall.',
  'storm-pixie': 'Born in the thunderheads above Stormspire, storm pixies cannot sit still. Their lightning hops from foe to foe as if it, too, were looking for a game.',
};

export const HERO_LORE =
  'The Crystal Archer Queen first drew her bow on the night the Isles shattered. She binds the scattered guardians together, and when the Hollow press too close she calls down a rain of shard-tipped arrows.';

/** Render "{x}" spans as highlighted numbers. */
export function richText(text: string): string {
  return text.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]!).replace(/\{([^}]+)\}/g, '<b class="hl">$1</b>');
}
