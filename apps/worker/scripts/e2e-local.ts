/**
 * Bout en bout LOCAL, sans projet Supabase : vrai Postgres (migrations du
 * dépôt), vraie file de tâches, VRAIE voix ElevenLabs, VRAI rendu Remotion.
 * Seul Claude est remplacé par le jeu de données de test (pas de clé ici) :
 * modération acceptée, script et mise en scène de src/fixtures.ts.
 *
 *   DB=$(PGDIR=/tmp/storybloc-pg scripts/test-db.sh)
 *   TEST_DATABASE_URL=$DB NODE_USE_ENV_PROXY=1 REMOTION_BROWSER_EXECUTABLE=/opt/pw-browsers/chromium \
 *     node --experimental-strip-types scripts/e2e-local.ts out/e2e
 */
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import type Anthropic from '@anthropic-ai/sdk';
import { connect } from '../src/db.ts';
import { GOOD_STAGING, SCRIPT } from '../src/fixtures.ts';
import { MODERATION_SYSTEM } from '../src/moderation.ts';
import { SCRIPT_SYSTEM } from '../src/prompts.ts';
import { renderVideo } from '../src/render.ts';
import { runOnce } from '../src/runner.ts';
import { LocalStorage } from '../src/storage.ts';
import type { Deps } from '../src/tasks.ts';
import { synthesize } from '../src/voice.ts';

const out = resolve(process.argv[2] ?? 'out/e2e');
mkdirSync(out, { recursive: true });
const db = connect(process.env.TEST_DATABASE_URL);

const fixtureClaude: Deps['send'] = async (params) => {
  const system = JSON.stringify(params.system);
  const body = system.includes(MODERATION_SYSTEM.slice(0, 40))
    ? { verdict: 'allowed', categories: [], reason: '' }
    : system.includes(SCRIPT_SYSTEM.slice(0, 40))
      ? SCRIPT
      : GOOD_STAGING;
  return {
    id: 'fixture', type: 'message', role: 'assistant', model: params.model, stop_reason: 'end_turn', stop_details: null, stop_sequence: null,
    content: [{ type: 'text', text: JSON.stringify(body), citations: null }],
    usage: { input_tokens: 0, output_tokens: 0, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 },
  } as unknown as Anthropic.Beta.Messages.BetaMessage;
};

const deps: Deps = { db, storage: new LocalStorage(out), send: fixtureClaude, synthesize: (t) => synthesize(t), renderVideo, log: (m) => console.log('  worker │', m) };
const U = '0e2e0000-0000-4000-8000-000000000001';
const P = '0e2e0000-0000-4000-8000-0000000000a1';

async function asUser(sql: string, params: unknown[]) {
  const c = await db.connect();
  try {
    await c.query('begin');
    await c.query(`select set_config('request.jwt.claim.sub', $1, true)`, [U]);
    await c.query('set local role authenticated');
    const r = await c.query(sql, params);
    await c.query('commit');
    return r.rows;
  } finally {
    c.release();
  }
}
const q = async (sql: string, p: unknown[] = []) => (await db.query(sql, p)).rows[0];

await db.query(`insert into auth.users (id, email) values ($1, 'e2e@local') on conflict do nothing`, [U]);
await db.query(`update profiles set plan = 'createur' where id = $1`, [U]);
await db.query(`insert into credit_ledger (user_id, delta, reason) values ($1, 10, 'pack')`, [U]);
await db.query(`insert into characters (user_id, name, skin, hair, hair_color, outfit_color) values ($1, 'Moi', '#e8b89b', 'short', '#3a2a22', '#3f7fe8')`, [U]);
const ch = await q(`select id from characters where user_id = $1`, [U]);
await db.query(`insert into projects (id, user_id, idea, duration_s, tone, voice) values ($1, $2, $3, 30, 'drole', 'N6vE6dp4ouYqQlMCBL5j')`, [P, U, "Un élève ment en disant qu'il a un cheval."]);

let t0 = Date.now();
console.log('1. l’utilisateur demande le storyboard (request_storyboard)');
await asUser('select request_storyboard($1, $2)', [P, JSON.stringify({ characterIds: [ch.id] })]);
console.log('   le worker prend la tâche :', (await runOnce(deps, 'e2e'))?.outcome, `(${((Date.now() - t0) / 1000).toFixed(1)} s)`);
const sb = await q(`select p.status, count(s.*)::int shots, max(s.end_ms) dur from projects p join shots s on s.project_id = p.id where p.id = $1 group by p.status`, [P]);
console.log(`   projet : ${sb.status}, ${sb.shots} plans, ${(sb.dur / 1000).toFixed(1)} s calés sur la vraie voix`);

t0 = Date.now();
console.log('2. l’utilisateur lance le rendu (request_render)');
const [job] = await asUser('select * from request_render($1)', [P]);
console.log(`   ${job.credits} crédit(s) réservé(s), solde ${(await q('select credit_balance($1) b', [U])).b}`);
console.log('   le worker rend la vidéo :', (await runOnce(deps, 'e2e'))?.outcome, `(${((Date.now() - t0) / 1000).toFixed(0)} s)`);
const j = await q('select stage, progress, output_url, srt_url, thumbnail_url, error from render_jobs where id = $1', [job.job_id]);
console.log('   render_job :', j);
console.log('   projet :', (await q('select status from projects where id = $1', [P])).status);
console.log(`   fichiers dans ${out}`);
await db.end();
