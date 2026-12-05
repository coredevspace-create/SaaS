/**
 * Régénère le fond de l'emplacement de la vidéo de présentation.
 *
 *   public/examples/editeur-fond.jpg — une vue de l'éditeur, servie floutée
 *                                      derrière le lecteur (vsl-screen.tsx)
 *
 * La section « L'éditeur » de la landing a été retirée : ses deux captures
 * pleine taille (editeur.jpg, editeur-mobile.jpg) n'avaient plus d'emploi et
 * ont été supprimées avec elle.
 *
 * Serveur en mode aperçu requis :  STORYBLOC_FIXTURES=1 tests/serve.sh
 * ORIGIN=http://127.0.0.1:3000 pour viser un autre serveur.
 *
 * L'app n'a plus de thème sombre : la capture est donc claire, et c'est
 * voulu. Elle est floutée à 14 px et couverte d'un dégradé noir à
 * l'affichage — ce qu'on en voit, c'est une lueur, pas une image.
 *
 * JPEG et non PNG : l'image est servie telle quelle, sans passer par
 * l'optimiseur de next/image. En PNG elle pesait 730 ko.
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

// --- Le fond flouté de l'emplacement VSL. ---
// La même vue que l'éditeur, mais rendue à moitié d'échelle puis floutée à
// 14 px et couverte d'un dégradé noir à l'affichage. Inutile d'en servir
// 330 ko : elle est dans la première hauteur d'écran, donc téléchargée tout de
// suite, sur téléphone compris.
{
  const q = await b.newPage({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 0.5, reducedMotion: 'reduce', locale: 'fr-FR' });
  await q.goto(ORIGIN + PROJET, { waitUntil: 'load' });
  await q.getByText(SCENE).first().click();
  await q.waitForTimeout(600);
  await q.screenshot({
    path: join(OUT, 'editeur-fond.jpg'),
    type: 'jpeg',
    quality: 70,
    clip: { x: 0, y: await bandeau(q), width: 1440, height: 900 },
  });
  await q.close();
}

await b.close();
console.log('editeur-fond.jpg');
