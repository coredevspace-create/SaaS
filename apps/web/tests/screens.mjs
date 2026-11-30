/**
 * Captures de vérification : chaque page à 375 et 1440 px, en clair et en sombre.
 *
 *   node tests/screens.mjs [base-url] [chemin…]
 *
 * Les animations sont figées (prefers-reduced-motion) : on vérifie l'état final,
 * et au passage que la page reste correcte pour ceux qui ont coupé les animations.
 */
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const HERE = dirname(fileURLToPath(import.meta.url));
const OUT = join(HERE, 'screens');
mkdirSync(OUT, { recursive: true });

const base = process.argv[2] ?? 'http://localhost:3100';
const paths = process.argv.slice(3);
const widths = (process.env.WIDTHS ?? '375,1440').split(',').map(Number);
const themes = (process.env.THEMES ?? 'light,dark').split(',');
const full = process.env.FULL !== '0';

const browser = await chromium.launch();
for (const path of paths) {
  for (const width of widths) {
    for (const theme of themes) {
      const ctx = await browser.newContext({
        viewport: { width, height: width < 600 ? 812 : 900 },
        deviceScaleFactor: 1,
        reducedMotion: 'reduce',
      });
      if (process.env.COOKIES) await ctx.addCookies(JSON.parse(process.env.COOKIES));
      await ctx.addInitScript((t) => {
        try { localStorage.setItem('sb-theme', t); } catch {}
      }, theme);
      const page = await ctx.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
      const res = await page.goto(base + path, { waitUntil: 'networkidle' });
      await page.waitForTimeout(300);
      const name = `${path.replace(/[^a-z0-9]+/gi, '_').replace(/^_|_$/g, '') || 'home'}-${width}-${theme}.png`;
      await page.screenshot({ path: join(OUT, name), fullPage: full });
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      console.log(`${res?.status()} ${name}${overflow > 0 ? `  ⚠ débordement horizontal ${overflow}px` : ''}${errors.length ? `  ⚠ ${errors.length} erreur(s): ${errors[0].slice(0, 140)}` : ''}`);
      await ctx.close();
    }
  }
}
await browser.close();
