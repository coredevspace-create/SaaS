/**
 * Garde-fou : la landing ne doit JAMAIS défiler horizontalement.
 *
 * Pourquoi un test, et pas une relecture : le défaut est invisible dans un
 * Chromium sans fenêtre. Par défaut Playwright lance le navigateur avec
 * `--hide-scrollbars`, les barres de défilement y sont donc des surimpressions
 * de largeur nulle, et la largeur de mise en page (`clientWidth`) y est égale
 * à la largeur de la fenêtre. Un élément en `100vw` — ou n'importe quel
 * `w-screen` de Tailwind — fait alors pile la bonne taille dans le test et
 * dépasse de 15 px dans un vrai navigateur, où la barre prend de la place.
 * C'est exactement le bug qu'on a laissé passer. D'où le
 * `ignoreDefaultArgs` : on remet les barres classiques, et on compare à
 * `clientWidth`, la seule largeur qui compte pour la mise en page.
 *
 * On vérifie aussi en bas de page : une partie du contenu (mur d'histoires,
 * carrousel) ne s'anime qu'une fois à l'écran.
 *
 *   node tests/no-overflow.mjs [url-de-base]
 */
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const base = process.argv[2] || 'http://localhost:3100';
const LARGEURS = [390, 1440];

const navigateur = await chromium.launch({ ignoreDefaultArgs: ['--hide-scrollbars'] });
let echecs = 0;

for (const largeur of LARGEURS) {
  const ctx = await navigateur.newContext({ viewport: { width: largeur, height: 844 } });
  const page = await ctx.newPage();
  await page.goto(`${base}/`, { waitUntil: 'load' });

  // Jusqu'en bas, par paliers : on réveille tout ce qui attend d'être vu.
  const hauteur = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y <= hauteur; y += 600) {
    await page.evaluate((v) => window.scrollTo(0, v), y);
    await page.waitForTimeout(120);
  }
  await page.waitForTimeout(400);

  const r = await page.evaluate(() => {
    const d = document.documentElement;
    const limite = d.clientWidth;
    const coupables = [...document.querySelectorAll('body *')]
      .map((e) => ({ e, r: e.getBoundingClientRect() }))
      .filter(({ r }) => r.right > limite + 1 || r.left < -1)
      // On ne garde que le plus profond : un parent qui dépasse parce que son
      // enfant dépasse n'apprend rien.
      .filter(({ e }) => ![...e.children].some((c) => c.getBoundingClientRect().right > limite + 1))
      .slice(0, 6)
      .map(({ e, r }) => `${e.tagName.toLowerCase()}.${String(e.className).slice(0, 70)} → ${Math.round(r.right)}`);
    return { scroll: d.scrollWidth, client: limite, inner: window.innerWidth, coupables };
  });

  const ok = r.scroll === r.client;
  console.log(
    `${ok ? 'OK  ' : 'ÉCHEC'} ${largeur} px — scrollWidth ${r.scroll}, largeur de mise en page ${r.client}, fenêtre ${r.inner}`,
  );
  if (!ok) {
    echecs += 1;
    for (const c of r.coupables) console.log(`      ${c}`);
  }
  await ctx.close();
}

await navigateur.close();
if (echecs) {
  console.error(`\n${echecs} largeur(s) en échec : la landing déborde horizontalement.`);
  process.exit(1);
}
console.log('\nAucun débordement horizontal.');
