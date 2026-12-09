/**
 * Banc de rendu GPU — piste B du §7.
 *
 *   node bench.mjs --out resultats.json [--frames 235] [--modes angle,egl,vulkan]
 *                  [--concurrency 1,2,4] [--full] [--allow-software]
 *
 * Mesure le même extrait de référence que le banc local (235 images, qualité
 * complète : ombres, décor meublé, props glTF) pour chaque combinaison de mode
 * `gl` et de concurrence, puis écrit un JSON.
 *
 * GARDE-FOU CENTRAL
 * Chrome retombe silencieusement sur SwiftShader quand le GPU n'est pas
 * utilisable : le rendu aboutit, les images sont justes, et on publie un
 * chiffre CPU en croyant mesurer du GPU. Chaque passage lit donc le pilote
 * réellement utilisé, dans le contexte WebGL qui dessine (composant GlProbe,
 * remonté par `onBrowserLog`), et ÉCHOUE si c'est du logiciel.
 *
 * `--allow-software` ne sert qu'à vérifier le garde-fou lui-même : il
 * n'enlève pas le refus, il le transforme en résultat attendu.
 */
import { bundle } from '@remotion/bundler';
import { selectComposition, renderMedia } from '@remotion/renderer';
import { execSync } from 'node:child_process';
import { mkdirSync, writeFileSync, statSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ENTRY = resolve(HERE, '../../src/index.ts');
const OUT = resolve(HERE, '../../out/bench-gpu');
mkdirSync(OUT, { recursive: true });

// ---------- arguments ----------
const argv = process.argv.slice(2);
const arg = (name, dflt) => {
  const i = argv.indexOf(`--${name}`);
  return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : dflt;
};
const flag = (name) => argv.includes(`--${name}`);

const FRAMES = Number(arg('frames', 235));
const MODES = arg('modes', 'angle,egl,vulkan,swangle').split(',').map((s) => s.trim()).filter(Boolean);
const CONCURRENCIES = arg('concurrency', '1,2,4').split(',').map(Number).filter((n) => n >= 1);
const OUT_JSON = resolve(arg('out', join(OUT, 'resultats.json')));
const FULL = flag('full');
const ALLOW_SOFTWARE = flag('allow-software');
const BROWSER = process.env.REMOTION_BROWSER_EXECUTABLE || undefined;

/** Qualité complète : la même que l'extrait de référence du banc local. */
const PROPS = {
  kind: 'lambert',
  shadows: true,
  extrasMode: 'instanced',
  antialias: false,
  canvasScale: 1,
  probeGl: true,
};

const SOFTWARE_MARKERS = ['swiftshader', 'llvmpipe', 'softpipe', 'software rasterizer'];

// ---------- environnement de la machine ----------
const sh = (cmd) => {
  try { return execSync(cmd, { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); }
  catch { return null; }
};

const machine = {
  date: new Date().toISOString(),
  vcpu: Number(sh('nproc') ?? 0),
  ramMo: Number((sh("awk '/MemTotal/ {print int($2/1024)}' /proc/meminfo") ?? 0)),
  kernel: sh('uname -r'),
  nvidiaSmi: sh('nvidia-smi --query-gpu=name,driver_version,memory.total --format=csv,noheader'),
  driDevices: sh('ls /dev/dri 2>/dev/null') ?? null,
  chrome: BROWSER ? sh(`${BROWSER} --version`) : null,
};

console.error('— machine —');
console.error(JSON.stringify(machine, null, 1));
if (!machine.nvidiaSmi && !machine.driDevices) {
  console.error('⚠ aucun GPU détecté (ni nvidia-smi, ni /dev/dri). Les passages GPU vont échouer, c’est attendu.');
}

// ---------- bundle ----------
console.error('\n— bundle —');
const t0 = Date.now();
const serveUrl = await bundle({ entryPoint: ENTRY, onProgress: () => {} });
const bundleMs = Date.now() - t0;
console.error(`bundle en ${(bundleMs / 1000).toFixed(1)} s`);

// ---------- un passage ----------
async function runOnce({ mode, concurrency, frames, label }) {
  const probes = [];
  const outPath = join(OUT, `${label}.mp4`);
  const started = Date.now();
  let error = null;

  try {
    const composition = await selectComposition({
      serveUrl, id: 'story', inputProps: PROPS, browserExecutable: BROWSER,
      chromiumOptions: { gl: mode },
    });
    await renderMedia({
      composition, serveUrl, codec: 'h264', audioCodec: 'aac',
      outputLocation: outPath, inputProps: PROPS,
      browserExecutable: BROWSER,
      chromiumOptions: { gl: mode, headless: true },
      concurrency,
      frameRange: [0, Math.min(frames, composition.durationInFrames) - 1],
      logLevel: 'error',
      // C'est ici que la sonde remonte : la ligne est écrite par le contexte
      // WebGL qui dessine réellement.
      onBrowserLog: ({ text }) => {
        const i = text.indexOf('[glprobe]');
        if (i >= 0) { try { probes.push(JSON.parse(text.slice(i + 9))); } catch { /* ligne tronquée */ } }
      },
    });
  } catch (e) {
    error = String(e && e.message ? e.message : e);
  }

  const wallMs = Date.now() - started;
  const probe = probes[0] ?? null;
  const rendererString = [probe?.unmaskedRenderer, probe?.renderer].filter(Boolean).join(' | ').toLowerCase();
  const isSoftware = SOFTWARE_MARKERS.some((m) => rendererString.includes(m));
  const noProbe = !probe;

  const ok = !error && !isSoftware && !noProbe;

  return {
    label, mode, concurrency, frames,
    ok,
    error,
    // Règle du banc : rien ne compte s'il n'a pas tourné comme annoncé. Un
    // passage rejeté garde son chrono pour le diagnostic, mais sous un nom
    // qu'on ne peut pas confondre avec une mesure.
    wallMs: ok ? wallMs : null,
    msPerFrame: ok ? wallMs / frames : null,
    fps: ok ? frames / (wallMs / 1000) : null,
    wallMsInexploitable: ok ? undefined : (error ? null : wallMs),
    sizeMo: !error && existsSync(outPath) ? +(statSync(outPath).size / 1048576).toFixed(2) : null,
    output: !error && existsSync(outPath) ? outPath : null,
    gl: probe,
    // Les trois motifs d'invalidation, explicites : un passage « rapide » dont
    // on ne sait pas sur quoi il a tourné ne vaut rien.
    rejected: error ? 'erreur de rendu'
      : noProbe ? 'sonde WebGL absente : impossible de savoir sur quoi ça a tourné'
      : isSoftware ? `rendu LOGICIEL détecté (${probe.unmaskedRenderer ?? probe.renderer})`
      : null,
  };
}

// ---------- premier tour : 235 images ----------
const results = [];
for (const mode of MODES) {
  for (const concurrency of CONCURRENCIES) {
    for (const pass of [1, 2, 3]) {
      const label = `t1_${mode}_c${concurrency}_p${pass}`;
      process.stderr.write(`\n▸ ${label} … `);
      const r = await runOnce({ mode, concurrency, frames: FRAMES, label });
      results.push({ ...r, tour: 1, pass });
      process.stderr.write(
        r.ok ? `${(r.wallMs / 1000).toFixed(1)} s · ${r.fps.toFixed(2)} img/s · ${r.gl.unmaskedRenderer ?? '?'}`
             : `REJETÉ — ${r.rejected}`,
      );
      // Un mode qui échoue au premier passage ne mérite pas trois essais.
      if (!r.ok && pass === 1) break;
    }
  }
}

// ---------- second tour : 60 s complètes ----------
// On ne l'ouvre qu'aux combinaisons valides, et on RÉALISE le rendu plutôt que
// d'extrapoler 60 s depuis 8 s.
const FULL_FRAMES = 60 * 30;
if (FULL) {
  const best = new Map();
  for (const r of results.filter((x) => x.ok)) {
    const key = `${r.mode}_c${r.concurrency}`;
    if (!best.has(key) || r.wallMs < best.get(key).wallMs) best.set(key, r);
  }
  for (const r of [...best.values()].sort((a, b) => a.wallMs - b.wallMs).slice(0, 3)) {
    const label = `t2_${r.mode}_c${r.concurrency}_60s`;
    process.stderr.write(`\n▸ ${label} (1800 images) … `);
    const full = await runOnce({ mode: r.mode, concurrency: r.concurrency, frames: FULL_FRAMES, label });
    results.push({ ...full, tour: 2 });
    process.stderr.write(full.ok ? `${(full.wallMs / 1000).toFixed(1)} s` : `REJETÉ — ${full.rejected}`);
  }
}

// ---------- verdict ----------
const valid = results.filter((r) => r.ok);
const software = results.filter((r) => r.rejected?.startsWith('rendu LOGICIEL'));

const report = {
  machine,
  bundleMs,
  reference: { frames: FRAMES, quality: PROPS, fullFrames: FULL ? FULL_FRAMES : null },
  results,
  resume: {
    passages: results.length,
    valides: valid.length,
    rejetesLogiciel: software.length,
    // Le seul chiffre à retenir du premier tour.
    meilleurMsParImage: valid.length ? Math.min(...valid.filter((r) => r.tour === 1).map((r) => r.msPerFrame)) : null,
    meilleur60s: valid.filter((r) => r.tour === 2).map((r) => ({ label: r.label, secondes: +(r.wallMs / 1000).toFixed(1) })),
  },
};

writeFileSync(OUT_JSON, JSON.stringify(report, null, 2));
console.error(`\n\n— résultats écrits dans ${OUT_JSON} —`);
console.error(`${valid.length} passage(s) valide(s), ${software.length} rejeté(s) pour rendu logiciel.`);

// Sortie en échec si AUCUN passage n'a tourné sur un vrai GPU : c'est le
// comportement attendu sur une machine sans GPU, et c'est ce qui empêche de
// publier un chiffre faux.
if (!valid.length) {
  console.error(
    software.length
      ? '\n✗ ÉCHEC : tous les passages ont tourné en rendu LOGICIEL. Le GPU n’est pas utilisable par Chrome.'
      : '\n✗ ÉCHEC : aucun passage valide.',
  );
  if (!ALLOW_SOFTWARE) process.exit(1);
  console.error('(--allow-software : échec attendu, on sort en 0 pour la vérification du garde-fou)');
}
