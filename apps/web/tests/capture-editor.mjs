/**
 * Capture de l'éditeur pour la démo de la landing (public/examples/editeur.png).
 * Serveur en mode aperçu requis : STORYBLOC_FIXTURES=1 tests/serve.sh
 */
import { createRequire } from 'node:module';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const HERE = dirname(fileURLToPath(import.meta.url));
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1440, height: 937 }, deviceScaleFactor: 1, reducedMotion: 'reduce', locale: 'fr-FR' });
await p.goto('http://localhost:3100/app/projets/p-cheval', { waitUntil: 'load' });
await p.click('text=J\'ai dessiné un cheval blanc');
await p.waitForTimeout(600);
// Sans le bandeau du mode aperçu : la landing affiche sa propre mention « Données d'exemple ».
const top = await p.evaluate(() => document.querySelector('[role=note]')?.getBoundingClientRect().height ?? 0);
await p.screenshot({ path: join(HERE, '../public/examples/editeur.png'), clip: { x: 0, y: top, width: 1440, height: 937 - top } });
await b.close();
console.log('editeur.png');
