/**
 * Captures du CRM et de l'espace affiliation, à 390 px (iPhone 14/15).
 *
 *   node tests/affiliation-shots.mjs [base-url]
 *
 * Serveur attendu en mode aperçu (STORYBLOC_FIXTURES=1).
 */
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const base = process.argv[2] ?? 'http://localhost:3100';
const OUT = join(dirname(fileURLToPath(import.meta.url)), 'screens');
mkdirSync(OUT, { recursive: true });

const b = await chromium.launch();

async function shot(nom, chemin, { affilie, apres, full = true, theme = 'light' } = {}) {
  const ctx = await b.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    hasTouch: true,
    isMobile: true,
    locale: 'fr-FR',
    reducedMotion: 'reduce',
  });
  if (affilie) await ctx.addCookies([{ name: 'sbloc_apercu_affilie', value: affilie, url: base }]);
  await ctx.addInitScript((t) => {
    try { localStorage.setItem('sb-theme', t); } catch {}
  }, theme);
  const p = await ctx.newPage();
  await p.goto(base + chemin, { waitUntil: 'load' });
  await p.waitForLoadState('networkidle', { timeout: 6000 }).catch(() => {});
  if (apres) await apres(p);
  await p.waitForTimeout(350);
  const deborde = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  await p.screenshot({ path: join(OUT, `${nom}.png`), fullPage: full });
  console.log(`${nom}.png${deborde > 0 ? `  ⚠ débordement ${deborde}px` : ''}`);
  await ctx.close();
}

// CRM
await shot('crm-390', '/admin/prospection');
await shot('crm-390-dark', '/admin/prospection', { theme: 'dark' });
await shot('crm-ajout-390', '/admin/prospection', {
  full: false,
  apres: async (p) => {
    await p.click('button:has-text("Ajouter un créateur")');
    await p.waitForSelector('#crm-url');
    await p.fill('#crm-url', 'https://www.tiktok.com/@nouveau.createur');
  },
});
await shot('crm-recap-390', '/admin/prospection', {
  full: false,
  apres: async (p) => {
    await p.click('button:has-text("Ajouter un créateur")');
    await p.waitForSelector('#crm-url');
    await p.fill('#crm-url', 'https://www.tiktok.com/@nouveau.createur');
    await p.click('button:has-text("Saisir à la main")');
    await p.waitForSelector('#r-nom');
  },
});
await shot('crm-fiche-390', '/admin/prospection/pr-mina');
await shot('crm-fiche-vide-390', '/admin/prospection/pr-tom');

// Affiliation, côté créateur
await shot('affilie-candidature-390', '/app/affiliation', { affilie: 'aucun' });
await shot('affilie-attente-390', '/app/affiliation', { affilie: 'pending' });
await shot('affilie-tableau-390', '/app/affiliation');
await shot('affilie-commissions-390', '/app/affiliation/commissions');

// Administration et page publique
await shot('admin-affiliation-390', '/admin/affiliation');
await shot('public-affiliation-390', '/affiliation');

await b.close();
