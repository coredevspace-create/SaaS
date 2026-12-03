/**
 * La section éditeur sert DEUX captures : une pour le téléphone, une pour
 * l'ordinateur. Ce test vérifie qu'un visiteur n'en télécharge qu'une.
 *
 * Le cadre qui ne correspond pas à la largeur de l'écran est en display:none ;
 * comme les deux <img> sont en loading="lazy", celui qui est masqué n'entre
 * jamais dans la zone d'affichage et n'est donc jamais demandé. Sans le lazy,
 * les deux partiraient : d'où ce garde-fou.
 *
 * Serveur requis :  tests/serve.sh     (ORIGIN pour viser ailleurs)
 */
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const ORIGIN = process.env.ORIGIN ?? 'http://127.0.0.1:3100';
const BUREAU = 'editeur.jpg';
const MOBILE = 'editeur-mobile.jpg';

const b = await chromium.launch();
let echecs = 0;

for (const [nom, largeur, attendue, interdite] of [
  ['téléphone', 390, MOBILE, BUREAU],
  ['ordinateur', 1440, BUREAU, MOBILE],
]) {
  const ctx = await b.newContext({ viewport: { width: largeur, height: 900 }, isMobile: largeur === 390, hasTouch: largeur === 390 });
  const vues = new Set();
  ctx.on('request', (r) => {
    const f = r.url().split('/').pop()?.split('?')[0];
    if (f === BUREAU || f === MOBILE) vues.add(f);
  });
  const p = await ctx.newPage();
  await p.goto(ORIGIN + '/', { waitUntil: 'load' });
  // Jusqu'à la section éditeur, puis jusqu'en bas : tout ce qu'un visiteur verrait.
  await p.locator('#editeur-title').scrollIntoViewIfNeeded();
  await p.waitForTimeout(1200);
  await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await p.waitForTimeout(1200);
  await ctx.close();

  const ok = vues.has(attendue) && !vues.has(interdite);
  if (!ok) echecs++;
  console.log(`${ok ? '  ok ' : 'ÉCHEC'} ${nom} (${largeur} px) : téléchargé ${[...vues].join(', ') || 'rien'} — attendu ${attendue} seul`);
}

await b.close();
if (echecs) { console.error(`${echecs} cas en échec`); process.exit(1); }
console.log('une seule capture téléchargée de chaque côté');
