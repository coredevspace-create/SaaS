/**
 * Non-régression du bug « Se déconnecter ne fait rien ».
 *
 * Le menu de l'avatar vit dans un Portal Radix. Avec un <form> à l'intérieur,
 * Radix fermait le menu pendant la propagation du clic : le formulaire
 * quittait le document avant que le navigateur n'exécute l'action par défaut,
 * qui était alors annulée en silence. Aucune requête ne partait — au clic
 * comme au tap, et donc sur toutes les plateformes, pas seulement Android.
 *
 * Ce que ce test prouve, en mode aperçu (sans Supabase) :
 *   1. le menu s'ouvre ;
 *   2. « Se déconnecter » envoie bien un POST /auth/deconnexion ;
 *   3. le navigateur atterrit sur /.
 * Au pointeur ET au tactile (hasTouch, 390 px).
 *
 * Ce qu'il ne prouve PAS : l'effacement réel des cookies Supabase, qui
 * demanderait une vraie session. Voir le second volet, deconnexion-proxy.mjs.
 *
 *   STORYBLOC_FIXTURES=1 pnpm start   (ou tests/serve.sh)
 *   ORIGIN=http://127.0.0.1:3000 node tests/deconnexion.mjs
 */
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const ORIGIN = process.env.ORIGIN ?? 'http://127.0.0.1:3100';
const CAS = [
  { nom: 'tactile 390 px', width: 390, hasTouch: true, isMobile: true },
  { nom: 'pointeur 1440 px', width: 1440, hasTouch: false, isMobile: false },
];

let echecs = 0;
const verifie = (cas, quoi, ok) => {
  console.log(`${ok ? 'ok  ' : 'NON '} ${cas} — ${quoi}`);
  if (!ok) echecs++;
};

const navigateur = await chromium.launch({ args: ['--no-sandbox'] });

for (const cas of CAS) {
  const ctx = await navigateur.newContext({
    viewport: { width: cas.width, height: 844 },
    hasTouch: cas.hasTouch,
    isMobile: cas.isMobile,
  });
  const page = await ctx.newPage();
  const posts = [];
  page.on('request', (r) => {
    if (r.url().includes('/auth/deconnexion')) posts.push(r.method());
  });

  await page.goto(`${ORIGIN}/app`, { waitUntil: 'networkidle' });
  await page.click('header [aria-haspopup]');
  await page.waitForTimeout(300);

  const item = await page.$('text=Se déconnecter');
  verifie(cas.nom, 'le menu de l’avatar s’ouvre', Boolean(item));

  if (item) {
    if (cas.hasTouch) {
      const b = await item.boundingBox();
      await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
    } else {
      await item.click();
    }
    await page.waitForURL(new RegExp(`^${ORIGIN}/$`), { timeout: 8000 }).catch(() => {});
  }

  verifie(cas.nom, 'un POST /auth/deconnexion est parti', posts.includes('POST'));
  verifie(cas.nom, 'le navigateur atterrit sur /', page.url() === `${ORIGIN}/`);
  await ctx.close();
}

await navigateur.close();
console.log(echecs === 0 ? '\nTOUT PASSE' : `\n${echecs} ÉCHEC(S)`);
process.exit(echecs === 0 ? 0 : 1);
