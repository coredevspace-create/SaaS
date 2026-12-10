/**
 * Point d'entrée du worker.
 *
 *   pnpm --filter @storybloc/worker start     boucle (déploiement)
 *   pnpm --filter @storybloc/worker once      une tâche puis sortie (débogage)
 *
 * Variables : DATABASE_URL ; SUPABASE_URL + SUPABASE_SECRET_KEY (stockage) ou
 * STORYBLOC_LOCAL_STORAGE ; OPENAI_API_KEY (écriture) ; ANTHROPIC_API_KEY
 * (mise en scène et modération) ; ELEVENLABS_API_KEY ou un proxy qui
 * l'injecte ; REMOTION_BROWSER_EXECUTABLE au besoin.
 */
import { hostname } from 'node:os';
import { anthropicSend } from './claude.ts';
import { openaiSend } from './openai.ts';
import { connect } from './db.ts';
import { renderVideo } from './render.ts';
import { runLoop, runOnce } from './runner.ts';
import { storageFromEnv } from './storage.ts';
import { synthesize } from './voice.ts';

const worker = `${hostname()}-${process.pid}`;
const db = connect();
const deps = {
  db,
  storage: storageFromEnv(),
  send: anthropicSend(),
  ask: openaiSend(),
  synthesize: (text: string, voiceId?: string) => synthesize(text, { voiceId }),
  renderVideo,
  log: (m: string) => console.log(new Date().toISOString(), m),
};

if (process.argv.includes('--once')) {
  const r = await runOnce(deps, worker);
  console.log(r ? `${r.task.kind} : ${r.outcome}` : 'file vide');
  await db.end();
} else {
  const ac = new AbortController();
  // Arrêt propre : la tâche en cours se termine, aucune nouvelle n'est prise.
  for (const sig of ['SIGTERM', 'SIGINT'] as const) process.on(sig, () => ac.abort());
  console.log(`worker ${worker} prêt`);
  await runLoop(deps, worker, { signal: ac.signal });
  await db.end();
}
