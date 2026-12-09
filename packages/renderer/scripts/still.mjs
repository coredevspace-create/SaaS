/**
 * Rend une image fixe de la composition de démo, pour vérifier un décor ou un
 * asset sans rendre une vidéo entière.
 *
 *   node packages/renderer/scripts/still.mjs <image> [sortie.png]
 */
import { bundle } from '@remotion/bundler';
import { renderStill, selectComposition } from '@remotion/renderer';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const frame = Number(process.argv[2] ?? 0);
const output = resolve(process.argv[3] ?? join(HERE, `../out/still-${frame}.png`));
const browserExecutable = '/opt/pw-browsers/chromium';

const serveUrl = await bundle({ entryPoint: join(HERE, '../src/index.ts'), onProgress: () => {} });
const composition = await selectComposition({ serveUrl, id: 'story', browserExecutable });
await renderStill({ serveUrl, composition, frame, output, browserExecutable, chromiumOptions: { gl: 'swangle' } });
console.log(output);
