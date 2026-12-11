/**
 * Images fixes d'un PLAN DE TOURNAGE, une par plan, sans voix ni sous-titres.
 *
 * Pourquoi cet outil : juger la direction artistique en rendant la vidéo
 * entière coûte quatre minutes par essai. Ici le bundle Webpack est construit
 * une fois et sert toutes les images demandées, ce qui ramène un aller-retour
 * à quelques secondes par plan. C'est la boucle de travail du rendu.
 *
 * Les durées sont factices (2 s par plan) : on ne regarde que l'image, et la
 * timeline réelle vient de la voix, qui n'a rien à voir avec l'apparence d'un
 * plan.
 *
 *   node packages/renderer/scripts/apercu.mjs <plan.json> <dossier> [plans…]
 *
 * Sans liste de plans, tous sont rendus. Les index commencent à 0 et suivent
 * l'ordre du tableau `staging.shots`.
 *
 * Variable d'environnement SOUS_TITRES=1 : pose un mot factice au milieu de
 * chaque plan, pour juger la taille et la position des sous-titres — et
 * surtout vérifier qu'ils ne se posent pas sur un visage. Sans elle, l'image
 * est nue, ce qui est préférable pour juger le décor et les personnages.
 */
import { bundle } from '@remotion/bundler';
import { renderStill, selectComposition } from '@remotion/renderer';
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const SHOT_MS = 2000;
const MOTS_TEMOINS = ['cheval', 'Non', 'extraordinaire', 'garage', 'promis', 'vraiment', 'Mathis', 'incroyablement'];

const planPath = process.argv[2];
const outDir = process.argv[3];
if (!planPath || !outDir) {
  console.error('usage: apercu.mjs <plan.json> <dossier> [index…]');
  process.exit(2);
}

const raw = JSON.parse(readFileSync(resolve(planPath), 'utf8'));
// Accepte le fichier complet du script e2e (moderation + staging) ou le seul
// bloc de mise en scène.
const staging = raw.staging ?? raw;
const specs = staging.shots;
const wanted = process.argv.slice(4).map(Number);
const indices = wanted.length ? wanted : specs.map((_, i) => i);

/**
 * Le casting d'un plan de tournage ne contient que les personnages inventés
 * par la mise en scène ; le héros vient du projet. Pour un aperçu on le
 * fabrique, avec un style neutre : on regarde le décor et la facture, pas la
 * ressemblance.
 */
const cast = {};
for (const c of staging.cast) cast[c.ref] = { name: c.ref, ...c };
for (const s of specs)
  for (const c of s.characters)
    if (!cast[c.ref])
      cast[c.ref] = {
        name: c.ref,
        skin: '#f0cdb0',
        hair: 'short',
        hairColor: '#4a3426',
        outfitColor: '#3f7fe8',
        glasses: false,
      };

const timeline = {
  catalogVersion: raw.catalogVersion ?? 1,
  fps: 30,
  width: 1080,
  height: 1920,
  cast,
  // `shot_id` est posé par l'étape de mise en scène, pas par le modèle : le
  // fichier brut n'en a pas. Il sert de graine aux figurants, donc il doit
  // être le même qu'en production pour que l'aperçu montre la même foule.
  shots: specs.map((spec, i) => ({
    spec: { shot_id: `s${String(i + 1).padStart(2, '0')}`, ...spec },
    startMs: i * SHOT_MS,
    endMs: (i + 1) * SHOT_MS,
  })),
  // Mot factice par plan quand on veut juger les sous-titres. La liste
  // couvre les longueurs usuelles du français, du monosyllabe au mot long :
  // c'est la longueur qui décide de la taille, donc du débordement.
  words: process.env.SOUS_TITRES
    ? specs.map((_, i) => ({
        text: MOTS_TEMOINS[i % MOTS_TEMOINS.length],
        startMs: i * SHOT_MS + 200,
        endMs: (i + 1) * SHOT_MS - 200,
      }))
    : [],
  audio: null,
};

const browserExecutable = '/opt/pw-browsers/chromium';
const inputProps = {
  timeline,
  kind: 'lambert',
  shadows: true,
  extrasMode: 'instanced',
  antialias: false,
  captionStyle: 'reference',
};

mkdirSync(resolve(outDir), { recursive: true });
const serveUrl = await bundle({ entryPoint: join(HERE, '../src/index.ts'), onProgress: () => {} });
const composition = await selectComposition({ serveUrl, id: 'story', inputProps, browserExecutable });

for (const i of indices) {
  if (!specs[i]) {
    console.error(`plan ${i} inexistant (0..${specs.length - 1})`);
    continue;
  }
  // Milieu du plan : les mouvements de caméra sont à mi-course, donc on voit
  // le cadrage moyen plutôt qu'une extrémité.
  const frame = Math.round(((i + 0.5) * SHOT_MS * 30) / 1000);
  const output = resolve(outDir, `plan-${String(i).padStart(2, '0')}.png`);
  await renderStill({ serveUrl, composition, inputProps, frame, output, browserExecutable, chromiumOptions: { gl: 'swangle' } });
  console.log(output);
}
