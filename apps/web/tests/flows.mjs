/**
 * Parcours fonctionnels en mode aperçu (STORYBLOC_FIXTURES=1).
 *   node tests/flows.mjs [base-url]
 */
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const base = process.argv[2] ?? 'http://localhost:3100';
const b = await chromium.launch();
let failed = 0;
const check = (ok, label) => {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${label}`);
  if (!ok) failed++;
};
async function page() {
  const ctx = await b.newContext({ locale: 'fr-FR', reducedMotion: 'reduce' });
  return ctx.newPage();
}

// Onboarding : moins de 15 ans → refus, rien d'enregistré.
{
  const p = await page();
  await p.goto(base + '/bienvenue?next=/app');
  await p.fill('#displayName', 'Tom');
  await p.fill('#birthDate', '2015-03-01');
  await p.click('button[type=submit]');
  await p.waitForSelector('text=pas encore pour toi', { timeout: 5000 }).catch(() => {});
  check(await p.isVisible('text=pas encore pour toi'), 'onboarding : moins de 15 ans refusé');
}
// Onboarding : date absente → erreur de champ.
{
  const p = await page();
  await p.goto(base + '/bienvenue');
  await p.click('button[type=submit]');
  check(await p.isVisible('#birth-err'), 'onboarding : date manquante signalée');
}
// Onboarding : majeur → redirection vers next.
{
  const p = await page();
  await p.goto(base + '/bienvenue?next=/app');
  await p.fill('#birthDate', '1999-06-15');
  await Promise.all([p.waitForURL((u) => u.pathname === '/app', { timeout: 8000 }).catch(() => {}), p.click('button[type=submit]')]);
  check(new URL(p.url()).pathname === '/app', 'onboarding : majeur redirigé vers /app');
}
// Redirection ouverte refusée.
{
  const p = await page();
  await p.goto(base + '/bienvenue?next=//exemple.com');
  await p.fill('#birthDate', '1999-06-15');
  await Promise.all([p.waitForURL((u) => u.pathname === '/app', { timeout: 8000 }).catch(() => {}), p.click('button[type=submit]')]);
  check(new URL(p.url()).host === new URL(base).host, 'next=//exemple.com ne quitte pas le site');
}

await b.close();
console.log(failed ? `${failed} échec(s)` : 'tout passe');
process.exit(failed ? 1 : 0);
