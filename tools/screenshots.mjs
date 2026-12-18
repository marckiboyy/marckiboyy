// Screenshot QA at the three spec sizes (360×740, 390×844, 430×932).
// Usage: node tools/screenshots.mjs [baseUrl] [outDir]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { mkdirSync } from 'node:fs';

const base = process.argv[2] ?? 'http://localhost:5173/';
const out = process.argv[3] ?? 'qa/screenshots';
mkdirSync(out, { recursive: true });
const sizes = [[360, 740], [390, 844], [430, 932]];
const pages = [
  ['hub', 'index.html', false],
  ['design-system', 'design-system.html', true],
  ['design-system-popup', 'design-system.html?popup', false],
];
const browser = await chromium.launch();
for (const [w, h] of sizes) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  for (const [name, path, full] of pages) {
    await page.goto(base + path, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${out}/${name}-${w}x${h}.png`, fullPage: full, animations: 'disabled' });
  }
  if (errors.length) console.log(`${w}x${h} errors:`, errors);
  await ctx.close();
}
await browser.close();
console.log('saved to', out);
