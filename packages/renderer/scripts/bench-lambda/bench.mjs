/**
 * Banc Remotion Lambda — piste A du §7.
 *
 *   node bench.mjs --region eu-central-1 [--memory 2048,3008] [--fpl 20,45,90]
 *
 * ⚠ CE SCRIPT N'A JAMAIS ÉTÉ EXÉCUTÉ. Il a été écrit sans compte AWS : la
 * syntaxe est vérifiée, les appels ne le sont pas. Premier lancement à faire
 * avec --dry-run, puis un seul rendu, avant toute série.
 *
 * Déploie la fonction et le site, puis mesure, pour chaque couple
 * (mémoire, framesPerLambda), trois rendus à chaud et un à froid. Le froid
 * s'obtient en redéployant la fonction, seul moyen fiable de vider les
 * conteneurs chauds.
 *
 * Garde-fou dépense : s'arrête si le cumul estimé dépasse --budget (défaut 10 €).
 */
import {
  deployFunction, deploySite, getOrCreateBucket, renderMediaOnLambda,
  getRenderProgress, deleteFunction, getFunctions,
} from '@remotion/lambda';
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ENTRY = resolve(HERE, '../../src/index.ts');
const OUT = resolve(HERE, '../../out/bench-lambda');
mkdirSync(OUT, { recursive: true });

const argv = process.argv.slice(2);
const arg = (n, d) => { const i = argv.indexOf(`--${n}`); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : d; };
const flag = (n) => argv.includes(`--${n}`);

const REGION = arg('region', 'eu-central-1');
const MEMORIES = arg('memory', '2048,3008').split(',').map(Number);
const FPLS = arg('fpl', '20,45,90').split(',').map(Number);
const BUDGET_EUR = Number(arg('budget', '10'));
const DRY = flag('dry-run');
const USD_EUR = Number(arg('usd-eur', '0.92'));

// Région UE obligatoire : §10, données hébergées dans l'Union.
if (!REGION.startsWith('eu-')) {
  console.error(`✗ région « ${REGION} » hors UE. Le §10 impose un hébergement européen.`);
  process.exit(1);
}
for (const k of ['REMOTION_AWS_ACCESS_KEY_ID', 'REMOTION_AWS_SECRET_ACCESS_KEY']) {
  if (!process.env[k]) { console.error(`✗ variable manquante : ${k}`); process.exit(1); }
}

/** Qualité complète, identique au banc local et au banc GPU. */
const PROPS = { kind: 'lambert', shadows: true, extrasMode: 'instanced', antialias: false, canvasScale: 1 };

const results = [];
let spentEur = 0;

console.error(`région ${REGION} · mémoires ${MEMORIES.join(', ')} Mo · framesPerLambda ${FPLS.join(', ')}`);
if (DRY) { console.error('— dry-run : rien ne sera déployé ni rendu —'); process.exit(0); }

const { bucketName } = await getOrCreateBucket({ region: REGION });
console.error(`bucket : ${bucketName}`);

// Le site embarque les GLB de packages/assets : ils doivent partir dans le
// bundle, sinon les Lambdas n'ont rien à charger.
const { serveUrl } = await deploySite({
  bucketName, entryPoint: ENTRY, region: REGION,
  siteName: 'storybloc-bench',
  options: { onProgress: () => {} },
});
console.error(`site : ${serveUrl}`);

for (const memorySizeInMb of MEMORIES) {
  const { functionName } = await deployFunction({
    region: REGION, memorySizeInMb, timeoutInSeconds: 240,
    createCloudWatchLogGroup: true, diskSizeInMb: 10240,
  });
  console.error(`\nfonction ${functionName} (${memorySizeInMb} Mo)`);

  for (const framesPerLambda of FPLS) {
    // Passage 1 = à froid (fonction fraîchement déployée), 2 et 3 = à chaud.
    for (const pass of [1, 2, 3]) {
      if (spentEur > BUDGET_EUR) {
        console.error(`\n✗ budget de ${BUDGET_EUR} € atteint, arrêt.`);
        break;
      }
      const t0 = Date.now();
      const { renderId } = await renderMediaOnLambda({
        region: REGION, functionName, serveUrl, composition: 'story',
        inputProps: PROPS, codec: 'h264', audioCodec: 'aac',
        framesPerLambda, privacy: 'private', maxRetries: 1,
      });
      let progress;
      do {
        await new Promise((r) => setTimeout(r, 1500));
        progress = await getRenderProgress({ renderId, bucketName, functionName, region: REGION });
        if (progress.fatalErrorEncountered) break;
      } while (!progress.done);

      const wallMs = Date.now() - t0;
      const usd = progress.costs?.accruedSoFar ?? null;
      if (usd) spentEur += usd * USD_EUR;

      results.push({
        memorySizeInMb, framesPerLambda, pass,
        froid: pass === 1,
        ok: Boolean(progress.done && !progress.fatalErrorEncountered),
        wallMs: progress.done && !progress.fatalErrorEncountered ? wallMs : null,
        wallMsInexploitable: progress.done && !progress.fatalErrorEncountered ? undefined : wallMs,
        lambdasUtilisees: progress.lambdasInvoked ?? null,
        coutUsd: usd,
        coutEur: usd ? +(usd * USD_EUR).toFixed(4) : null,
        erreurs: progress.errors?.map((e) => e.message).slice(0, 3) ?? [],
        outputFile: progress.outputFile ?? null,
      });
      console.error(
        `  fpl ${framesPerLambda} passage ${pass}${pass === 1 ? ' (froid)' : ''} : ` +
        (progress.fatalErrorEncountered ? 'ÉCHEC' : `${(wallMs / 1000).toFixed(1)} s · ${progress.lambdasInvoked} Lambdas · ${usd ? (usd * USD_EUR).toFixed(4) + ' €' : '?'}`),
      );
    }
  }
}

const report = {
  avertissement: 'Script jamais exécuté avant ce run. Vérifier les chiffres avant publication.',
  region: REGION, bucketName, serveUrl,
  reference: { frames: 235, quality: PROPS },
  budgetEur: BUDGET_EUR, depenseEstimeeEur: +spentEur.toFixed(3),
  fonctions: (await getFunctions({ region: REGION, compatibleOnly: true })).map((f) => f.functionName),
  results,
};
const out = join(OUT, 'resultats.json');
writeFileSync(out, JSON.stringify(report, null, 2));
console.error(`\nrésultats : ${out}`);
console.error(`dépense estimée du banc : ${spentEur.toFixed(3)} €`);
console.error('Pense à supprimer fonctions et bucket quand le banc est terminé (remotion lambda functions rm / sites rm).');
