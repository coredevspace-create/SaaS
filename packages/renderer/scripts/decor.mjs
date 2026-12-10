/**
 * Rend l'image d'un DÉCOR VIDE, au format de la vidéo (1080 × 1920).
 *
 * C'est l'outil qui produit les vignettes de la bibliothèque de décors
 * (/admin/catalogue/decors, cf. docs/images-a-fournir.md §9). Il passe par le
 * moteur lui-même, et non par un dessin fait à côté : la vignette montre donc
 * très exactement ce que l'utilisateur verra derrière ses personnages, au
 * cadrage près.
 *
 * Aucun personnage, aucun figurant, aucun sous-titre : la timeline ne contient
 * qu'un plan, un casting vide et aucun mot. Le schéma l'accepte — rien n'exige
 * qu'un plan soit habité — et c'est précisément ce qu'on veut montrer : un
 * lieu, pas une scène.
 *
 *   node packages/renderer/scripts/decor.mjs classroom_day out/salle-de-classe.png
 */
import { bundle } from '@remotion/bundler';
import { renderStill, selectComposition } from '@remotion/renderer';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { RENDERED_SETS } from '@storybloc/shared';

const HERE = dirname(fileURLToPath(import.meta.url));
const set = process.argv[2] ?? RENDERED_SETS[0];
const output = resolve(process.argv[3] ?? join(HERE, `../out/decor-${set}.png`));
const browserExecutable = process.env.REMOTION_BROWSER_EXECUTABLE ?? '/opt/pw-browsers/chromium';

if (!RENDERED_SETS.includes(set)) {
  console.error(
    `Décor inconnu ou pas encore dessiné : « ${set} ». Le moteur rend aujourd'hui : ${RENDERED_SETS.join(', ')}.`,
  );
  process.exit(1);
}

/** Une timeline d'un seul plan, large, sans personne dedans. */
const timeline = {
  catalogVersion: 1,
  fps: 30,
  width: 1080,
  height: 1920,
  cast: {},
  shots: [
    {
      startMs: 0,
      endMs: 2000,
      spec: {
        line: '',
        set,
        /* Plan large sur la pièce. Essayé avec `board` : la caméra se colle
           au tableau et l'image n'est plus qu'un rectangle vert — on ne
           reconnaît pas la salle. `room` montre le lieu entier, ce qu'une
           vignette doit faire. */
        camera: { type: 'wide', target: 'room', move: 'static' },
        characters: [],
        extras: 0,
        board: null,
        annotations: [],
        fx: null,
      },
    },
  ],
  words: [],
  audio: null,
};

const serveUrl = await bundle({ entryPoint: join(HERE, '../src/index.ts'), onProgress: () => {} });
const composition = await selectComposition({
  serveUrl,
  id: 'story',
  browserExecutable,
  inputProps: { timeline },
});
await renderStill({
  serveUrl,
  composition,
  // La caméra bouge sur certains plans ; `static` ne bouge pas, mais on prend
  // tout de même une image un peu après le début pour laisser la scène se
  // poser (chargement des géométries, première frame de l'éclairage).
  frame: 20,
  output,
  browserExecutable,
  inputProps: { timeline },
  chromiumOptions: { gl: 'swangle' },
});
console.log(output);
