#!/usr/bin/env node
/**
 * Refuse les dossiers et fichiers qui ne doivent pas exister dans ce dépôt.
 *
 * POURQUOI CE SCRIPT EXISTE. Un merge fait depuis l'interface GitHub
 * (5739ec0) a réintroduit `apps/web/src/` — l'ancien front, 18 fichiers
 * abandonnés quand l'application est passée à l'App Router de Next. Le
 * déploiement de production a échoué, et rien n'avait prévenu avant :
 * l'erreur n'apparaissait qu'à la construction, chez Vercel.
 *
 * Ce script-là échoue en CI ET en local, avant le déploiement, en nommant le
 * chemin fautif. C'est la différence entre « Vercel est rouge, cherche » et
 * « apps/web/src/ est revenu, supprime-le ».
 *
 * Il ne regarde PAS le disque mais ce que git suit : un dossier ignoré ou un
 * résidu local n'est pas une erreur, un fichier commité l'est.
 */
import { execFileSync } from 'node:child_process';

/** Chaque règle : un motif de chemin interdit, et la raison, affichée telle quelle. */
const INTERDITS = [
  {
    motif: /^apps\/web\/src\//,
    raison:
      "L'ancien front (pages, composants et styles d'avant l'App Router). " +
      'Tout le code de l\'application vit dans apps/web/app/, apps/web/lib/ et ' +
      'apps/web/components/. Ce dossier ne compile plus et casse le déploiement.',
  },
];

const suivis = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' }).split('\0').filter(Boolean);

let fautes = 0;
for (const { motif, raison } of INTERDITS) {
  const touches = suivis.filter((f) => motif.test(f));
  if (touches.length === 0) continue;
  fautes += touches.length;
  console.error(`\n✗ ${touches.length} fichier(s) interdit(s) correspondant à ${motif} :\n`);
  for (const f of touches.slice(0, 20)) console.error(`    ${f}`);
  if (touches.length > 20) console.error(`    … et ${touches.length - 20} autres`);
  console.error(`\n  ${raison}`);
  console.error(`\n  Pour corriger : git rm -r --cached <dossier> puis commiter la suppression.`);
}

if (fautes > 0) {
  console.error(`\n✗ arborescence refusée : ${fautes} fichier(s) interdit(s).\n`);
  process.exit(1);
}

console.log(`✓ arborescence : aucun chemin interdit (${suivis.length} fichiers suivis, ${INTERDITS.length} règle(s)).`);
