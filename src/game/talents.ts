/**
 * Talent tree per guardian. Each tier unlocks at a card level and offers two
 * choices. Effects are modest multipliers so the core balance stays intact.
 *   damage  : multiplies hit damage
 *   speed   : multiplies attack rate (interval is divided by it)
 *   ability : scales the guardian's signature ability (crit chance, splash
 *             share, slow length, tank bonus, chain strength)
 */
export interface TalentMods {
  damage: number;
  speed: number;
  ability: number;
}

export interface TalentOption {
  name: string;
  text: string; // numbers inside {braces} are highlighted in the UI
  mods: Partial<TalentMods>;
}

export interface TalentTier {
  level: number;
  options: [TalentOption, TalentOption];
}

export const TALENT_LEVELS = [4, 6, 8] as const;
/** Tiers past the max card level, shown locked as "coming later". */
export const LOCKED_TALENT_LEVELS = [12, 14] as const;

const t = (name: string, text: string, mods: Partial<TalentMods>): TalentOption => ({ name, text, mods });

export const TALENTS: Record<string, TalentTier[]> = {
  archer: [
    { level: 4, options: [t('Keen Eye', 'Crit chance {+25%}.', { ability: 1.25 }), t('Quick Draw', 'Attack speed {+10%}.', { speed: 1.1 })] },
    { level: 6, options: [t('Barbed Tips', 'Damage {+12%}.', { damage: 1.12 }), t('Steady Hands', 'Attack speed {+8%}, crit chance {+10%}.', { speed: 1.08, ability: 1.1 })] },
    { level: 8, options: [t('Hawk Volley', 'Damage {+20%}.', { damage: 1.2 }), t('Deadeye', 'Crit chance {+40%}.', { ability: 1.4 })] },
  ],
  'ember-mage': [
    { level: 4, options: [t('Wider Blaze', 'Splash damage {+30%}.', { ability: 1.3 }), t('Hot Hands', 'Attack speed {+10%}.', { speed: 1.1 })] },
    { level: 6, options: [t('Kindling', 'Damage {+12%}.', { damage: 1.12 }), t('Fire Ring', 'Splash damage {+20%}, damage {+5%}.', { ability: 1.2, damage: 1.05 })] },
    { level: 8, options: [t('Inferno', 'Damage {+20%}.', { damage: 1.2 }), t('Wildfire', 'Splash damage {+50%}.', { ability: 1.5 })] },
  ],
  'frost-sprite': [
    { level: 4, options: [t('Deep Chill', 'Slow lasts {+30%} longer.', { ability: 1.3 }), t('Flurry', 'Attack speed {+12%}.', { speed: 1.12 })] },
    { level: 6, options: [t('Sharp Ice', 'Damage {+15%}.', { damage: 1.15 }), t('Hoarfrost', 'Slow lasts {+20%} longer, attack speed {+5%}.', { ability: 1.2, speed: 1.05 })] },
    { level: 8, options: [t('Glacier', 'Slow lasts {+50%} longer.', { ability: 1.5 }), t('Blizzard', 'Attack speed {+20%}.', { speed: 1.2 })] },
  ],
  'stone-golem': [
    { level: 4, options: [t('Boulder', 'Bonus vs tanks {+30%}.', { ability: 1.3 }), t('Momentum', 'Attack speed {+10%}.', { speed: 1.1 })] },
    { level: 6, options: [t('Granite Fist', 'Damage {+12%}.', { damage: 1.12 }), t('Quarry', 'Bonus vs tanks {+20%}, damage {+5%}.', { ability: 1.2, damage: 1.05 })] },
    { level: 8, options: [t('Mountain', 'Damage {+20%}.', { damage: 1.2 }), t('Titan Breaker', 'Bonus vs tanks {+60%}.', { ability: 1.6 })] },
  ],
  'storm-pixie': [
    { level: 4, options: [t('Live Wire', 'Chain damage {+25%}.', { ability: 1.25 }), t('Static', 'Attack speed {+10%}.', { speed: 1.1 })] },
    { level: 6, options: [t('Overcharge', 'Damage {+12%}.', { damage: 1.12 }), t('Arc Flash', 'Chain damage {+15%}, attack speed {+5%}.', { ability: 1.15, speed: 1.05 })] },
    { level: 8, options: [t('Thunderhead', 'Damage {+20%}.', { damage: 1.2 }), t('Forked Bolt', 'Chain jumps {+1}.', { ability: 1.5 })] },
  ],
};

export const NO_MODS: TalentMods = { damage: 1, speed: 1, ability: 1 };

/** Combine chosen options (choice per tier index; missing = not picked). */
export function talentMods(id: string, choices: (0 | 1 | undefined)[] | undefined, cardLevel: number): TalentMods {
  const out = { ...NO_MODS };
  const tiers = TALENTS[id];
  if (!tiers || !choices) return out;
  tiers.forEach((tier, i) => {
    const c = choices[i];
    if (c === undefined || c === null || cardLevel < tier.level) return;
    const m = tier.options[c].mods;
    out.damage *= m.damage ?? 1;
    out.speed *= m.speed ?? 1;
    out.ability *= m.ability ?? 1;
  });
  return out;
}
