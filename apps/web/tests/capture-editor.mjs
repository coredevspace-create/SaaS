/**
 * Capture de l'éditeur pour la démo de la landing (public/examples/editeur.png).
 * Serveur en mode aperçu requis : STORYBLOC_FIXTURES=1 tests/serve.sh
 *
 * La capture est prise EN THÈME SOMBRE : posée au milieu de la landing noire,
 * la version claire faisait un trou de lumière. Le thème de l'app se lit dans
 * localStorage (clé sb-theme), d'où addInitScript avant la navigation.
 *
 * Cadre : 1440x900, soit le 16:10 attendu par MacFrame sur la landing.
 * ORIGIN=http://127.0.0.1:3000 pour viser un autre serveur.
 */
import { createRequire } from 'node:module';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const HERE = dirname(fileURLToPath(import.meta.url));
const b = await chromium.launch();
const ORIGIN = process.env.ORIGIN ?? 'http://127.0.0.1:3100';
const p = await b.newPage({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 2, reducedMotion: 'reduce', locale: 'fr-FR' });
await p.addInitScript(() => { try { localStorage.setItem('sb-theme', 'dark'); } catch { /* mode privé */ } });
await p.goto(`${ORIGIN}/app/projets/p-cheval`, { waitUntil: 'load' });
await p.click('text=J\'ai dessiné un cheval blanc');
await p.waitForTimeout(600);
// Sans le bandeau du mode aperçu : la landing affiche sa propre mention « Données d'exemple ».
const top = await p.evaluate(() => document.querySelector('[role=note]')?.getBoundingClientRect().height ?? 0);
await p.screenshot({ path: join(HERE, '../public/examples/editeur.png'), clip: { x: 0, y: top, width: 1440, height: 900 } });
await b.close();
console.log('editeur.png');
