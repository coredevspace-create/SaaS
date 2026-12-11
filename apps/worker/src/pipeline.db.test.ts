/**
 * Intégration du worker sur un VRAI Postgres (migrations du dépôt, file, fonctions
 * SQL). Claude, la voix et le moteur de rendu sont simulés ; tout le reste est réel :
 * demandes au nom de l'utilisateur, prise de tâche, écritures, remboursement.
 *
 *   TEST_DATABASE_URL=$(PGDIR=/tmp/storybloc-pg scripts/test-db.sh) pnpm test
 *
 * Sans TEST_DATABASE_URL, le fichier est ignoré.
 */
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type Anthropic from '@anthropic-ai/sdk';
import { connect, type Db } from './db.ts';
import { GOOD_STAGING, SCRIPT, shot } from './fixtures.ts';
import { MODERATION_SYSTEM } from './moderation.ts';
import { SCRIPT_SYSTEM } from './prompts.ts';
import type { RenderVideo } from './render.ts';
import { runOnce } from './runner.ts';
import { LocalStorage } from './storage.ts';
import type { Narration } from './voice.ts';
import type { Deps } from './tasks.ts';

const URL = process.env.TEST_DATABASE_URL;
const skip = !URL && 'TEST_DATABASE_URL absente';

const U = 'c0000000-0000-4000-8000-00000000000c';
const P = 'c1000000-0000-4000-8000-000000000001';
const CH = 'c2000000-0000-4000-8000-000000000002';

let db: Db;
const calls: string[] = [];
let refuse = false;

/** Fausse API Claude : répond selon le prompt système de l'appel. */
const send: Deps['send'] = async (params) => {
  const system = JSON.stringify(params.system);
  const user = JSON.stringify(params.messages);
  let body: object;
  if (system.includes(MODERATION_SYSTEM.slice(0, 40))) {
    calls.push('moderation');
    body = refuse ? { verdict: 'refused', categories: ['personne_reelle'], reason: 'Ton idée vise une personne réelle.' } : { verdict: 'allowed', categories: [], reason: '' };
  } else if (user.includes('Tu régénères')) {
    calls.push('regen');
    body = { cast: [], shots: [shot(0, { camera: { type: 'top_down', target: 'hero', move: 'static' } }), shot(0, { camera: { type: 'wide', target: 'room', move: 'pan' } })] };
  } else {
    calls.push('staging');
    body = GOOD_STAGING;
  }
  return {
    id: 'msg', type: 'message', role: 'assistant', model: params.model, stop_reason: 'end_turn', stop_details: null, stop_sequence: null,
    content: [{ type: 'text', text: JSON.stringify(body), citations: null }],
    usage: { input_tokens: 1000, output_tokens: 400, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 },
  } as unknown as Anthropic.Beta.Messages.BetaMessage;
};

/**
 * Fausse API OpenAI : c'est elle, et elle seule, qui écrit le script. Si un
 * jour l'écriture repartait chez Claude, la fausse API Claude ci-dessus
 * rangerait l'appel dans « staging » et la liste `calls` le dirait.
 */
const ask: Deps['ask'] = async (params) => {
  assert.ok(params.instructions.includes(SCRIPT_SYSTEM.slice(0, 40)), 'OpenAI reçoit le prompt d’écriture');
  calls.push('script');
  return {
    model: params.model,
    status: 'completed',
    output: [{ type: 'message', content: [{ type: 'output_text', text: JSON.stringify(SCRIPT) }] }],
    usage: { input_tokens: 1000, output_tokens: 400, input_tokens_details: { cached_tokens: 0 } },
  };
};

/** Fausse voix : 320 ms par mot, mêmes mots que le texte. */
const synthesize = async (text: string): Promise<Narration> => {
  const words = text.split(/\s+/).filter(Boolean).map((w, i) => ({ text: w, startMs: i * 320, endMs: i * 320 + 280 }));
  return { audio: Buffer.from('ID3fake'), words, model: 'fake-voice', voiceId: 'v', characters: text.length, durationMs: words.at(-1)!.endMs };
};

let renderFails = false;
const renderVideo: RenderVideo = async ({ timeline, onProgress }) => {
  assert.match(timeline.audio ?? '', /^http:\/\/127\.0\.0\.1:\d+\/audio\//, 'la narration est servie au moteur par HTTP');
  if (renderFails) throw new Error('Chrome a planté');
  onProgress?.(0.5);
  onProgress?.(1);
  return { mp4: Buffer.from('mp4'), thumbnail: Buffer.from('jpg'), seconds: 12, videoSeconds: 30 };
};

const root = mkdtempSync(join(tmpdir(), 'storybloc-store-'));
const deps = (): Deps => ({ db, storage: new LocalStorage(root), send, ask, synthesize, renderVideo });

/** Appel d'une fonction SQL AU NOM d'Alice, comme le ferait le web via PostgREST. */
async function asUser<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T[]> {
  const c = await db.connect();
  try {
    await c.query('begin');
    await c.query(`select set_config('request.jwt.claim.sub', $1, true)`, [U]);
    await c.query('set local role authenticated');
    const r = await c.query(sql, params);
    await c.query('commit');
    return r.rows as T[];
  } catch (e) {
    await c.query('rollback');
    throw e;
  } finally {
    c.release();
  }
}
const one = async <T,>(sql: string, p: unknown[] = []) => (await db.query(sql, p)).rows[0] as T;

before(async () => {
  if (!URL) return;
  db = connect(URL);
  await db.query(`insert into auth.users (id, email) values ($1, 'worker@test')`, [U]);
  await db.query(`insert into characters (id, user_id, name, skin, hair, hair_color, outfit_color) values ($1, $2, 'Moi', '#e8b89b', 'short', '#3a2a22', '#3f7fe8')`, [CH, U]);
  await db.query(`insert into projects (id, user_id, idea, duration_s, tone, voice) values ($1, $2, $3, 30, 'drole', 'v')`, [P, U, "Un élève ment en disant qu'il a un cheval."]);
});
after(async () => db?.end());

test('storyboard : modération, script, relecture, mise en scène, voix, en une transaction', { skip }, async () => {
  await asUser('select request_storyboard($1, $2)', [P, JSON.stringify({ characterIds: [CH] })]);
  const r = await runOnce(deps(), 'w-test');
  assert.equal(r?.outcome, 'done');
  /* Deux modérations : l'idée en entrée, puis le script écrit par OpenAI,
     avant enregistrement. Toutes deux par Claude. */
  assert.deepEqual(calls.splice(0), ['moderation', 'script', 'moderation', 'staging']);

  const p = await one<{ status: string; title: string; cast_styles: Record<string, { outfitColor: string }> }>('select * from projects where id = $1', [P]);
  assert.equal(p.status, 'storyboard');
  assert.equal(p.title, SCRIPT.title);
  assert.equal(p.cast_styles.moi!.outfitColor, '#3f7fe8', 'le personnage récurrent garde son apparence');
  const s = await one<{ audio_path: string; words: unknown[] }>('select * from scripts where project_id = $1', [P]);
  assert.ok(existsSync(join(root, s.audio_path)), 'narration stockée');
  assert.ok(s.words.length > 50);
  const shots = await one<{ n: number; gaps: number }>(
    `select count(*)::int n, count(*) filter (where start_ms <> coalesce(prev, start_ms))::int gaps
       from (select start_ms, lag(end_ms) over (order by idx) prev from shots where project_id = $1) x`, [P]);
  assert.equal(shots.n, GOOD_STAGING.shots.length);
  assert.equal(shots.gaps, 0, 'plans contigus, calés sur la voix');
  assert.equal((await one<{ n: number }>(`select count(*)::int n from moderation_logs where project_id = $1 and verdict = 'allowed'`, [P])).n, 2);
  assert.deepEqual(
    (await db.query(`select surface from moderation_logs where project_id = $1 order by created_at`, [P])).rows.map((r) => r.surface),
    ['idea', 'script'],
  );
  assert.equal((await one<{ n: number }>(`select count(*)::int n from api_usage where user_id = $1`, [U])).n, 5, '3 Claude + 1 OpenAI + 1 voix');
  // Chaque fournisseur est facturé sous son nom : c'est ce qui sépare les
  // coûts dans l'espace d'administration.
  assert.deepEqual(
    (await db.query(`select provider, count(*)::int n from api_usage where user_id = $1 group by provider order by provider`, [U])).rows,
    [{ provider: 'anthropic', n: 3 }, { provider: 'elevenlabs', n: 1 }, { provider: 'openai', n: 1 }],
  );
});

test('régénération : seule la ligne visée change, le compteur avance', { skip }, async () => {
  const first = await one<{ id: string; line: string }>(`select id, spec->>'line' as line from shots where project_id = $1 and idx = 0`, [P]);
  const before = await one<{ n: number }>(`select count(*)::int n from shots where project_id = $1 and spec->>'line' <> $2`, [P, first.line]);
  await asUser('select request_scene_regeneration($1, $2, $3)', [P, first.id, 'plus dramatique']);
  assert.equal((await runOnce(deps(), 'w-test'))?.outcome, 'done');
  assert.deepEqual(calls.splice(0), ['regen']);
  const types = (await db.query(`select spec->'camera'->>'type' t from shots where project_id = $1 and spec->>'line' = $2 order by idx`, [P, first.line])).rows.map((r) => r.t);
  assert.deepEqual(types, ['top_down', 'wide']);
  assert.equal((await one<{ n: number }>(`select count(*)::int n from shots where project_id = $1 and spec->>'line' <> $2`, [P, first.line])).n, before.n);
  assert.equal((await one<{ regenerations: number }>('select regenerations from projects where id = $1', [P])).regenerations, 1);
});

test('voix : nouvelle narration et nouveaux timings sur le dernier script', { skip }, async () => {
  const old = await one<{ audio_path: string }>('select audio_path from scripts where project_id = $1', [P]);
  await new Promise((r) => setTimeout(r, 5));
  await asUser('select request_voice($1)', [P]);
  assert.equal((await runOnce(deps(), 'w-test'))?.outcome, 'done');
  const s = await one<{ audio_path: string }>('select audio_path from scripts where project_id = $1', [P]);
  assert.notEqual(s.audio_path, old.audio_path);
});

test('rendu raté : crédits rendus, storyboard de nouveau modifiable', { skip }, async () => {
  await db.query(`insert into credit_ledger (user_id, delta, reason) values ($1, 500, 'pack')`, [U]);
  renderFails = true;
  const [job] = await asUser<{ job_id: string; credits: number }>('select * from request_render($1)', [P]);
  assert.equal(job!.credits, 100);
  // Erreur passagère : remise en file une fois, puis échec définitif.
  assert.equal((await runOnce(deps(), 'w-test'))?.outcome, 'queued');
  assert.equal((await runOnce(deps(), 'w-test'))?.outcome, 'failed');
  const j = await one<{ stage: string; error: string }>('select stage, error from render_jobs where id = $1', [job!.job_id]);
  assert.equal(j.stage, 'failed');
  assert.match(j.error, /crédits ont été rendus/);
  assert.equal((await one<{ b: number }>('select credit_balance($1) b', [U])).b, 500);
  assert.equal((await one<{ status: string }>('select status from projects where id = $1', [P])).status, 'storyboard');
});

test('rendu réussi : MP4, SRT, vignette, projet prêt', { skip }, async () => {
  renderFails = false;
  const [job] = await asUser<{ job_id: string }>('select * from request_render($1)', [P]);
  assert.equal((await runOnce(deps(), 'w-test'))?.outcome, 'done');
  const j = await one<{ stage: string; progress: string; output_url: string; srt_url: string; thumbnail_url: string }>('select * from render_jobs where id = $1', [job!.job_id]);
  assert.equal(j.stage, 'done');
  assert.equal(Number(j.progress), 100);
  for (const f of [j.output_url, j.srt_url, j.thumbnail_url]) assert.ok(existsSync(join(root, f)), f);
  assert.equal((await one<{ status: string }>('select status from projects where id = $1', [P])).status, 'ready');
  assert.equal((await one<{ b: number }>('select credit_balance($1) b', [U])).b, 400, '100 crédits débités pour 30 s');
});

test('modération : une idée refusée ne coûte aucun appel suivant', { skip }, async () => {
  const P2 = 'c3000000-0000-4000-8000-000000000003';
  await db.query(`insert into projects (id, user_id, idea, duration_s, tone, voice) values ($1, $2, 'Une histoire sur un vrai prof de mon collège', 30, 'drole', 'v')`, [P2, U]);
  refuse = true;
  await asUser('select request_storyboard($1)', [P2]);
  assert.equal((await runOnce(deps(), 'w-test'))?.outcome, 'failed');
  refuse = false;
  assert.deepEqual(calls.splice(0), ['moderation'], 'ni script ni mise en scène après un refus');
  const t = await one<{ error: string }>(`select error from pipeline_tasks where project_id = $1`, [P2]);
  assert.match(t.error, /personne réelle/);
  assert.equal((await one<{ status: string }>('select status from projects where id = $1', [P2])).status, 'draft');
});

test('file vide : rien à faire', { skip }, async () => {
  assert.equal(await runOnce(deps(), 'w-test'), null);
});
