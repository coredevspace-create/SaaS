/**
 * Rend une timeline produite par le pipeline (apps/worker) en MP4 1080×1920.
 *
 *   node packages/renderer/scripts/render.mjs <dossier-du-run>
 *
 * Le dossier doit contenir timeline.json et, s'il y a une voix, narration.mp3.
 * Même configuration que Remotion Lambda (gl: 'swangle', sans GPU), pour que
 * le temps mesuré ici reste une estimation honnête du coût cloud.
 */
import { bundle } from '@remotion/bundler';
import { selectComposition, renderMedia } from '@remotion/renderer';
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const run = resolve(process.argv[2] ?? '');
if (!existsSync(join(run, 'timeline.json'))) {
  console.error('usage : render.mjs <dossier contenant timeline.json>');
  process.exit(1);
}

const timeline = JSON.parse(readFileSync(join(run, 'timeline.json'), 'utf8'));

// L'audio doit être servi par le bundle : on le copie dans public/ le temps du rendu.
const PUBLIC_RUN = join(HERE, '../public/run');
rmSync(PUBLIC_RUN, { recursive: true, force: true });
if (existsSync(join(run, 'narration.mp3'))) {
  mkdirSync(PUBLIC_RUN, { recursive: true });
  copyFileSync(join(run, 'narration.mp3'), join(PUBLIC_RUN, 'narration.mp3'));
  timeline.audio = 'run/narration.mp3';
} else {
  timeline.audio = null;
}

const inputProps = {
  timeline,
  kind: 'lambert',
  shadows: true,
  extrasMode: 'instanced',
  antialias: false,
  captionStyle: process.env.CAPTION_STYLE ?? 'reference',
};

const t0 = Date.now();
const serveUrl = await bundle({ entryPoint: join(HERE, '../src/index.ts'), onProgress: () => {} });
const composition = await selectComposition({ serveUrl, id: 'story', inputProps, browserExecutable: '/opt/pw-browsers/chromium' });
const out = join(run, 'video.mp4');
let last = -1;
await renderMedia({
  serveUrl,
  composition,
  inputProps,
  codec: 'h264',
  audioCodec: 'aac',
  outputLocation: out,
  browserExecutable: '/opt/pw-browsers/chromium',
  chromiumOptions: { gl: 'swangle' },
  concurrency: Number(process.env.CONCURRENCY ?? 4),
  onProgress: ({ progress }) => {
    const p = Math.floor(progress * 10);
    if (p !== last) { last = p; process.stdout.write(`${p * 10}% `); }
  },
});
rmSync(PUBLIC_RUN, { recursive: true, force: true });
console.log(`\n${basename(run)}/video.mp4 · ${composition.durationInFrames} images · ${((Date.now() - t0) / 1000).toFixed(0)} s`);
