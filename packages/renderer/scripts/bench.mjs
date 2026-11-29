/**
 * Banc de mesure du rendu — la question qui décide de l'architecture.
 *
 * Méthode : on rend la même timeline avec @remotion/renderer sur le Chrome
 * local, SANS GPU et avec `gl: 'swangle'` — c'est exactement la configuration
 * de Remotion Lambda. Les CPU-secondes par image mesurées ici se transposent
 * donc directement en coût Lambda.
 *
 *   concurrency 1 → CPU-s par image (le chiffre qui donne le coût Lambda)
 *   concurrency 4 → débit réel de cette machine (le chiffre du plan B VPS)
 */
import { bundle } from '@remotion/bundler';
import { selectComposition, renderMedia } from '@remotion/renderer';
import { readFileSync, mkdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ENTRY = join(HERE, '../src/index.ts');
const OUT = join(HERE, '../out');
mkdirSync(OUT, { recursive: true });

const CHROME = '/opt/pw-browsers/chromium';
const ONLY = process.argv.slice(2).filter((a) => !a.startsWith('-'));

/** Temps CPU total de la machine (jiffies occupés), pour isoler le coût réel. */
function cpuBusy() {
  const l = readFileSync('/proc/stat', 'utf8').split('\n')[0].trim().split(/\s+/).slice(1).map(Number);
  const idle = l[3] + (l[4] ?? 0);
  const total = l.reduce((a, b) => a + b, 0);
  return { busy: total - idle, total };
}

const VARIANTS = [
  { name: 'v2',              props: { kind: 'lambert', shadows: true,  extrasMode: 'instanced', antialias: false, canvasScale: 1 }, concurrency: 1 },
  { name: 'TEMOIN sans 3D',  props: {}, concurrency: 1, compId: 'control' },
  { name: 'canvas 100%',     props: { kind: 'lambert', shadows: false, extrasMode: 'instanced', antialias: false, canvasScale: 1 },     concurrency: 1 },
  { name: 'canvas 67%',      props: { kind: 'lambert', shadows: false, extrasMode: 'instanced', antialias: false, canvasScale: 2 / 3 }, concurrency: 1 },
  { name: 'canvas 50%',      props: { kind: 'lambert', shadows: false, extrasMode: 'instanced', antialias: false, canvasScale: 0.5 },   concurrency: 1 },
  { name: 'canvas 33%',      props: { kind: 'lambert', shadows: false, extrasMode: 'instanced', antialias: false, canvasScale: 1 / 3 }, concurrency: 1 },
  { name: 'baseline',        props: { kind: 'lambert',  shadows: false, extrasMode: 'instanced', antialias: false }, concurrency: 1 },
  { name: 'baseline-c4',     props: { kind: 'lambert',  shadows: false, extrasMode: 'instanced', antialias: false }, concurrency: 4 },
  { name: '+antialias',      props: { kind: 'lambert',  shadows: false, extrasMode: 'instanced', antialias: true  }, concurrency: 1 },
  { name: '+ombres',         props: { kind: 'lambert',  shadows: true,  extrasMode: 'instanced', antialias: false }, concurrency: 1 },
  { name: 'standard(PBR)',   props: { kind: 'standard', shadows: false, extrasMode: 'instanced', antialias: false }, concurrency: 1 },
  { name: 'extras naifs',    props: { kind: 'lambert',  shadows: false, extrasMode: 'naive',     antialias: false }, concurrency: 1 },
  { name: 'basic(sans lum.)',props: { kind: 'basic',    shadows: false, extrasMode: 'instanced', antialias: false }, concurrency: 1 },
];

console.log('Bundling…');
const t0 = Date.now();
const serveUrl = await bundle({
  entryPoint: ENTRY,
  onProgress: () => {},
  webpackOverride: (c) => c,
});
console.log(`Bundle en ${((Date.now() - t0) / 1000).toFixed(1)} s\n`);

const rows = [];

for (const v of VARIANTS) {
  if (ONLY.length && !ONLY.includes(v.name)) continue;

  const composition = await selectComposition({
    browserExecutable: CHROME,
    serveUrl,
    id: v.compId ?? 'story',
    inputProps: v.props,
  });
  const frames = composition.durationInFrames;

  const c0 = cpuBusy();
  const w0 = Date.now();
  let rendered = 0;

  const outPath = join(OUT, `${v.name.replace(/[^a-z0-9]+/gi, '_')}.mp4`);
  await renderMedia({
    composition,
    serveUrl,
    codec: 'h264',
    audioCodec: 'aac',
    outputLocation: outPath,
    inputProps: v.props,
    browserExecutable: CHROME,
    // La configuration de Lambda, à l'identique : pas de GPU, SwiftShader/ANGLE.
    chromiumOptions: { gl: 'swangle', headless: true },
    concurrency: v.concurrency,
    jpegQuality: 90,
    scale: v.scale ?? 1,
    onProgress: ({ renderedFrames }) => { rendered = renderedFrames; },
    logLevel: 'error',
  });

  const wallMs = Date.now() - w0;
  const c1 = cpuBusy();
  // 1 jiffy = 10 ms sur Linux ; on convertit en secondes-CPU.
  const cpuS = (c1.busy - c0.busy) / 100;
  const size = statSync(outPath).size;

  const row = {
    name: v.name,
    conc: v.concurrency,
    frames,
    wallS: wallMs / 1000,
    fps: frames / (wallMs / 1000),
    msPerFrame: wallMs / frames,
    cpuSPerFrame: cpuS / frames,
    mb: size / 1024 / 1024,
  };
  rows.push(row);
  console.log(
    `${v.name.padEnd(18)} c=${v.concurrency}  ${row.wallS.toFixed(1).padStart(6)} s  ` +
    `${row.fps.toFixed(2).padStart(5)} img/s  ${row.msPerFrame.toFixed(0).padStart(5)} ms/img  ` +
    `${row.cpuSPerFrame.toFixed(3)} CPU-s/img  ${row.mb.toFixed(1)} Mo`,
  );
}

// ---- Extrapolation ----
const base = rows.find((r) => r.name === 'baseline');
if (base) {
  const F60 = 60 * 30; // 1800 images pour 60 s
  const cpuS60 = base.cpuSPerFrame * F60;

  // Lambda x86, 2048 Mo : 0,0000166667 $/Go-s. Lambda alloue ~1 vCPU à 1769 Mo,
  // donc à 2048 Mo une seconde-CPU coûte ~1 seconde de facturation.
  const GB = 2;
  const lambdaUsd = cpuS60 * GB * 0.0000166667;

  // g4dn.xlarge spot ~0,16 $/h ; même code, mais GPU réel.
  console.log('\n--- Extrapolation pour une vidéo de 60 s (1800 images) ---');
  console.log(`CPU nécessaires        : ${cpuS60.toFixed(0)} CPU-s`);
  console.log(`Coût Lambda (2 Go)     : ${lambdaUsd.toFixed(4)} $  (~${(lambdaUsd * 0.92).toFixed(3)} €) hors invocations`);
  for (const conc of [20, 50, 100, 200]) {
    const wall = cpuS60 / conc;
    console.log(`  à ${String(conc).padStart(3)} Lambdas en //  → ${wall.toFixed(0)} s de rendu` + (conc >= 100 ? '   (⚠ plafond compte AWS = 1000 exécutions)' : ''));
  }
  const vpsWallS = cpuS60 / 4; // cette machine, 4 vCPU, sans GPU
  console.log(`\nCette machine (4 vCPU, sans GPU) : ${(vpsWallS / 60).toFixed(1)} min pour 60 s de vidéo`);
}
