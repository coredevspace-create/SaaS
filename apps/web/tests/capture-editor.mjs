/**
 * Captures de l'éditeur pour la démo de la landing.
 *   public/examples/editeur.jpg        — bureau, 1440x900 (16:10, cadre MacFrame)
 *   public/examples/editeur-mobile.jpg — téléphone, 390x845 (9:19.5, cadre PhoneFrame)
 *   public/examples/editeur-fond.jpg   — la même, minuscule : le fond flouté
 *                                        de l'emplacement VSL (vsl-screen.tsx)
 *
 * Serveur en mode aperçu requis :  STORYBLOC_FIXTURES=1 tests/serve.sh
 * ORIGIN=http://127.0.0.1:3000 pour viser un autre serveur.
 *
 * Captures EN THÈME SOMBRE : posée au milieu de la landing noire, la version
 * claire faisait un trou de lumière. Le thème de l'app se lit dans
 * localStorage (clé sb-theme), d'où addInitScript avant la navigation.
 *
 * JPEG et non PNG : ces deux images sont servies telles quelles par <picture>
 * (voir editor-demo.tsx), sans passer par l'optimiseur de next/image, qui ne
 * sait pas faire d'art direction. En PNG, la capture de bureau pesait 730 ko.
 */
import { createRequire } from 'node:module';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT = join(HERE, '../public/examples');
const ORIGIN = process.env.ORIGIN ?? 'http://127.0.0.1:3100';
const PROJET = '/app/projets/p-cheval';
const SCENE = "J'ai dessiné un cheval blanc";

const b = await chromium.launch();

/** Hauteur du bandeau « mode aperçu » : la landing a sa propre mention. */
const bandeau = (p) => p.evaluate(() => document.querySelector('[role=note]')?.getBoundingClientRect().height ?? 0);

/** Bas de l'en-tête collant de l'app. */
const enTete = (p) => p.evaluate(() => document.querySelector('header')?.getBoundingClientRect().bottom ?? 0);

// --- Bureau : les trois colonnes, scène 5 sélectionnée. ---
{
  const p = await b.newPage({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 2, reducedMotion: 'reduce', locale: 'fr-FR' });
  await p.addInitScript(() => { try { localStorage.setItem('sb-theme', 'dark'); } catch { /* mode privé */ } });
  await p.goto(ORIGIN + PROJET, { waitUntil: 'load' });
  await p.getByText(SCENE).first().click();
  await p.waitForTimeout(600);
  const cadre = { x: 0, y: await bandeau(p), width: 1440, height: 900 };
  await p.screenshot({ path: join(OUT, 'editeur.jpg'), type: 'jpeg', quality: 88, clip: cadre });
  await p.close();

  // Fond de l'emplacement VSL : la même image, mais floutée à 14 px et
  // couverte d'un dégradé noir. Inutile d'en servir 330 ko — surtout qu'elle
  // est dans le héros, donc téléchargée tout de suite, et sur téléphone aussi.
  const q = await b.newPage({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 0.5, reducedMotion: 'reduce', locale: 'fr-FR' });
  await q.addInitScript(() => { try { localStorage.setItem('sb-theme', 'dark'); } catch { /* mode privé */ } });
  await q.goto(ORIGIN + PROJET, { waitUntil: 'load' });
  await q.waitForTimeout(600);
  await q.screenshot({ path: join(OUT, 'editeur-fond.jpg'), type: 'jpeg', quality: 70, clip: cadre });
  await q.close();
}

// --- Téléphone : l'onglet Aperçu, qui porte le 9:16 et l'identité de la scène. ---
{
  // 845 = 390 x 19.5/9, le format de PhoneFrame. La FENÊTRE, elle, est plus
  // haute : la barre d'action collante (voix, « Générer ») se cale en bas de
  // la fenêtre, donc hors du recadrage, où elle recouvrirait le sous-titre et
  // la ligne « Scène 5 · … » — justement ce qu'on veut montrer.
  const H = 845;
  const ctx = await b.newContext({ viewport: { width: 390, height: 1100 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, reducedMotion: 'reduce', locale: 'fr-FR' });
  await ctx.addInitScript(() => { try { localStorage.setItem('sb-theme', 'dark'); } catch { /* mode privé */ } });
  const p = await ctx.newPage();
  await p.goto(ORIGIN + PROJET, { waitUntil: 'load' });
  await p.getByText(SCENE).first().click();
  await p.waitForTimeout(400);
  await p.getByRole('radio', { name: /Aperçu/ }).click();
  await p.waitForTimeout(700);
  // Recadrage SOUS l'en-tête de l'app : l'îlot de PhoneFrame se pose sur les
  // 26 premiers pixels du cadre. Posé sur l'en-tête, il coupait le badge des
  // crédits en deux ; posé sur le fond, il fait ce qu'il fait sur un vrai
  // téléphone, où c'est la barre d'état qui occupe cette bande.
  await p.screenshot({ path: join(OUT, 'editeur-mobile.jpg'), type: 'jpeg', quality: 88, clip: { x: 0, y: await enTete(p), width: 390, height: H } });
  await ctx.close();
}

await b.close();
console.log('editeur.jpg + editeur-mobile.jpg + editeur-fond.jpg');
