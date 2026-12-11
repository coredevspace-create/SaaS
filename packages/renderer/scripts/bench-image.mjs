/**
 * Coût de rendu PAR IMAGE, mesuré sur un plan de tournage réel.
 *
 * Sert à chiffrer ce que coûte un changement de qualité d'image — ombres
 * douces, occlusion ambiante, profondeur de champ — avant de le décider. Le
 * temps total d'une vidéo ne suffit pas : il dépend de la durée de la voix,
 * qui change à chaque essai. Ici la fenêtre d'images est fixe, donc deux
 * mesures se comparent.
 *
 * Le bundle Webpack et le lancement du navigateur sont faits AVANT le
 * chronomètre : ils coûtent une dizaine de secondes qui ne dépendent pas de
 * la qualité d'image et qui, sur une vidéo entière, sont amorties.
 *
 *   node packages/renderer/scripts/bench-image.mjs <plan.json> [images] [concurrence]
 */
import { bundle } from '@remotion/bundler';
import { renderMedia, selectComposition } from '@remotion/renderer';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const SHOT_MS = 2000;

const planPath = process.argv[2];
if (!planPath) {
  console.error('usage: bench-image.mjs <plan.json> [images] [concurrence]');
  process.exit(2);
}
const images = Number(process.argv[3] ?? 90);
const concurrency = Number(process.argv[4] ?? 2);

const raw = JSON.parse(readFileSync(resolve(planPath), 'utf8'));
const staging = raw.staging ?? raw;
const specs = staging.shots;

const cast = {};
for (const c of staging.cast) cast[c.ref] = { name: c.ref, ...c };
for (const s of specs)
  for (const c of s.characters)
    if (!cast[c.ref])
      cast[c.ref] = { name: c.ref, skin: '#f0cdb0', hair: 'short', hairColor: '#4a3426', outfitColor: '#3f7fe8', glasses: false };

const timeline = {
  catalogVersion: raw.catalogVersion ?? 1,
  fps: 30,
  width: 1080,
  height: 1920,
  cast,
  shots: specs.map((spec, i) => ({
    spec: { shot_id: `s${String(i + 1).padStart(2, '0')}`, ...spec },
    startMs: i * SHOT_MS,
    endMs: (i + 1) * SHOT_MS,
  })),
  words: [],
  audio: null,
};

const browserExecutable = '/opt/pw-browsers/chromium';
const inputProps = { timeline, kind: 'lambert', shadows: true, extrasMode: 'instanced', antialias: false, captionStyle: 'reference' };

const serveUrl = await bundle({ entryPoint: join(HERE, '../src/index.ts'), onProgress: () => {} });
const composition = await selectComposition({ serveUrl, id: 'story', inputProps, browserExecutable });
const dir = mkdtempSync(join(tmpdir(), 'storybloc-bench-'));

try {
  // Tour de chauffe : la première image paie la compilation des shaders.
  await renderMedia({
    serveUrl, composition, inputProps, codec: 'h264',
    outputLocation: join(dir, 'chauffe.mp4'),
    frameRange: [0, 9], concurrency, browserExecutable, chromiumOptions: { gl: 'swangle' },
  });

  const t0 = Date.now();
  await renderMedia({
    serveUrl, composition, inputProps, codec: 'h264',
    outputLocation: join(dir, 'bench.mp4'),
    frameRange: [0, images - 1], concurrency, browserExecutable, chromiumOptions: { gl: 'swangle' },
  });
  const ms = Date.now() - t0;
  console.log(JSON.stringify({
    images,
    concurrence: concurrency,
    total_s: +(ms / 1000).toFixed(1),
    ms_par_image: Math.round(ms / images),
    s_par_seconde_de_video: +((ms / images) * 30 / 1000).toFixed(2),
  }));
} finally {
  rmSync(dir, { recursive: true, force: true });
}
