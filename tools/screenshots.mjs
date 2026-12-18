// Screenshot QA at the three spec sizes (360×740, 390×844, 430×932).
// Usage: node tools/screenshots.mjs [baseUrl] [outDir]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { mkdirSync } from 'node:fs';

const base = process.argv[2] ?? 'http://localhost:5173/';
const out = process.argv[3] ?? 'qa/screenshots';
mkdirSync(out, { recursive: true });
const sizes = [[360, 740], [390, 844], [430, 932]];
// [name, path, fullPage, waitMs]. `?demo=veteran` seeds a profile that has finished the tutorial.
const pages = [
  ['design-system', 'design-system.html', true, 400],
  ['design-system-popup', 'design-system.html?popup', false, 400],
  ['intro', '#intro', false, 4600],
  ['lobby-A', '?demo=veteran#lobby?variant=A', false, 900],
  ['lobby-B', '?demo=veteran#lobby?variant=B', false, 900],
  ['collection', '?demo=veteran#collection', false, 900],
  ['shop', '?demo=veteran#shop', false, 900],
  ['events', '?demo=veteran#events', false, 900],
  ['battle-vs', '?demo=veteran#battle?variant=A&seed=7', false, 900],
  ['battle-A', '?demo=veteran#battle?variant=A&seed=7', false, 9000],
  ['battle-B', '?demo=veteran#battle?variant=B&seed=7', false, 9000],
  ['tutorial', '#tutorial', false, 1500],
  ['matchmaking', '?demo=veteran#matchmaking', false, 1500],
  ['battle-crystal', '?demo=veteran#battle?variant=A&seed=7&biome=crystal', false, 9000],
  ['battle-ember', '?demo=veteran#battle?variant=A&seed=7&biome=ember', false, 9000],
  ['battle-frost', '?demo=veteran#battle?variant=A&seed=7&biome=frost', false, 9000],
  ['battle-storm', '?demo=veteran#battle?variant=A&seed=7&biome=storm', false, 9000],
  ['lobby-A-classic', '?demo=veteran#lobby?variant=A', false, 900],
  ['battle-coop', '?demo=veteran#battle?variant=A&seed=9&coop=1', false, 9000],
];
const browser = await chromium.launch();
for (const [w, h] of sizes) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  for (const [name, path, full, wait] of pages) {
    await page.goto('about:blank');
    await page.goto(base + path, { waitUntil: 'networkidle' });
    if (!path.includes('demo')) await page.evaluate(() => localStorage.clear());
    if (!path.includes('demo') && path.startsWith('#')) await page.reload({ waitUntil: 'networkidle' });
    const classic = name.endsWith('-classic');
    await page.evaluate((c) => { const k = 'shardguard.profile.v1'; const p = JSON.parse(localStorage.getItem(k) || 'null'); if (p) { p.settings.theme = c ? 'classic' : 'royal'; localStorage.setItem(k, JSON.stringify(p)); } }, classic);
    if (classic) await page.reload({ waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    if (name.startsWith('battle-') && name !== 'battle-vs') {
      // let the VS + countdown pass, then put some guardians on the board
      await page.waitForTimeout(5200);
      for (let i = 0; i < 5; i++) { await page.locator('.btn-summon').click({ force: true }); await page.waitForTimeout(250); }
      await page.waitForTimeout(wait - 5200);
    } else await page.waitForTimeout(wait);
    await page.screenshot({ path: `${out}/${name}-${w}x${h}.png`, fullPage: full, animations: 'disabled' });
    if (classic) { await page.evaluate(() => { const k = 'shardguard.profile.v1'; const p = JSON.parse(localStorage.getItem(k)); p.settings.theme = 'royal'; localStorage.setItem(k, JSON.stringify(p)); }); }
    if (name === 'collection') {
      // card detail, every tab
      await page.locator('.card-grid .deck-card').first().click({ force: true });
      await page.waitForTimeout(600);
      for (const t of ['info', 'stats', 'talents', 'lore']) {
        await page.locator(`.dn-tab[data-tab=${t}]`).click({ force: true });
        await page.waitForTimeout(450);
        await page.screenshot({ path: `${out}/detail-${t}-${w}x${h}.png`, animations: 'disabled' });
      }
    }
  }
  if (errors.length) console.log(`${w}x${h} errors:`, errors);
  await ctx.close();
}
await browser.close();
console.log('saved to', out);
