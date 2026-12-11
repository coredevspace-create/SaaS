/**
 * Bout en bout SANS clé Anthropic : une vraie vidéo, avec le plan de tournage
 * écrit à la main.
 *
 * CE QUI EST RÉEL : Postgres avec les migrations du dépôt, la file de tâches,
 * l'appel OpenAI qui écrit le script, l'appel ElevenLabs qui dit le texte, le
 * rendu Remotion, et TOUTES les validations — schéma Zod du script, schéma du
 * plan de tournage, contrôle croisé contre le catalogue, calage des plans sur
 * les timings mot à mot.
 *
 * CE QUI NE L'EST PAS : les deux appels à Claude. La MODÉRATION est remplacée
 * par un verdict écrit dans le fichier de plan, et la MISE EN SCÈNE par un
 * plan de tournage écrit à la main dans ce même fichier. Autrement dit :
 * l'étape « Claude fait la vidéo » n'est pas exercée ici, elle est jouée par
 * un humain qui lit le même prompt système et subit les mêmes validations.
 * Ce script ne remplace donc pas un vrai bout en bout — il permet de VOIR le
 * résultat avant d'avoir la clé.
 *
 * DEUX TEMPS.
 *
 *   1. `--preparer` : sème la base, appelle OpenAI pour de vrai, enregistre
 *      sa réponse brute, et écrit dans le dossier de sortie la consigne
 *      exacte que recevrait le metteur en scène (prompt système + message).
 *      À ce stade, on lit le script et on écrit `plan-de-tournage.json`.
 *
 *   2. `--rendre` : rejoue la réponse OpenAI enregistrée (même script, mêmes
 *      index de ligne), sert le plan écrit à la main, et laisse le vrai
 *      pipeline faire le reste jusqu'au MP4.
 *
 *   DB=$(PGDIR=/var/lib/postgresql/spike apps/worker/scripts/test-db.sh)
 *   cd apps/worker
 *   TEST_DATABASE_URL=$DB OPENAI_API_KEY=proxy NODE_USE_ENV_PROXY=1 \
 *     REMOTION_BROWSER_EXECUTABLE=/opt/pw-browsers/chromium \
 *     node --experimental-strip-types scripts/e2e-plan-manuel.ts --preparer out/v1
 *   # … écrire out/v1/plan-de-tournage.json …
 *   TEST_DATABASE_URL=$DB … node --experimental-strip-types scripts/e2e-plan-manuel.ts --rendre out/v1
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { TONES, characterStyleSchema, moderationSchema, stagingWireSchema, type ProjectInput } from '@storybloc/shared';
import type Anthropic from '@anthropic-ai/sdk';
import { z } from 'zod';
import { config } from '../src/config.ts';
import { connect } from '../src/db.ts';
import { MODERATION_SYSTEM } from '../src/moderation.ts';
import { openaiSend, type AskOpenAI, type OpenAIResponse } from '../src/openai.ts';
import { STAGING_SYSTEM, stagingUserMessage } from '../src/prompts.ts';
import { renderVideo } from '../src/render.ts';
import { runOnce } from '../src/runner.ts';
import { writeScript } from '../src/steps.ts';
import { LocalStorage } from '../src/storage.ts';
import type { Deps } from '../src/tasks.ts';
import { synthesize } from '../src/voice.ts';

const mode = process.argv[2];
const out = resolve(process.argv[3] ?? 'out/plan-manuel');
if (mode !== '--preparer' && mode !== '--rendre') {
  console.error('usage : e2e-plan-manuel.ts --preparer|--rendre <dossier>');
  process.exit(2);
}
mkdirSync(out, { recursive: true });

const F = {
  openai: join(out, 'openai.json'),
  script: join(out, 'script.json'),
  consigne: join(out, 'consigne-mise-en-scene.txt'),
  plan: join(out, 'plan-de-tournage.json'),
};

/* L'histoire. Elle vit ici et non dans la base : c'est l'entrée du test, et
   on doit pouvoir la changer d'une ligne. */
const IDEE = process.env.IDEE ?? "Le jour où j'ai dit à toute la classe que j'avais un cheval.";
const TON = (process.env.TON ?? 'drole') as (typeof TONES)[number];
const DUREE = Number(process.env.DUREE ?? 30) as ProjectInput['durationS'];
const VOIX = process.env.VOIX ?? 'N6vE6dp4ouYqQlMCBL5j';

const U = '0e2e0000-0000-4000-8000-000000000001';
const P = '0e2e0000-0000-4000-8000-0000000000a1';

const db = connect(process.env.TEST_DATABASE_URL);
const q = async (sql: string, p: unknown[] = []) => (await db.query(sql, p)).rows[0];

async function semer() {
  await db.query(`insert into auth.users (id, email) values ($1, 'e2e@local') on conflict do nothing`, [U]);
  await db.query(`update profiles set plan = 'createur' where id = $1`, [U]);
  await db.query(`insert into credit_ledger (user_id, delta, reason) values ($1, 100000, 'pack')`, [U]);
  await db.query(
    `insert into characters (user_id, name, skin, hair, hair_color, outfit_color)
     values ($1, 'Moi', '#e8b89b', 'short', '#3a2a22', '#3f7fe8') on conflict do nothing`,
    [U],
  );
  await db.query(
    `insert into projects (id, user_id, idea, duration_s, tone, voice) values ($1,$2,$3,$4,$5,$6)
     on conflict (id) do update set idea = excluded.idea, duration_s = excluded.duration_s, tone = excluded.tone, voice = excluded.voice`,
    [P, U, IDEE, DUREE, TON, VOIX],
  );
  return (await q(`select id from characters where user_id = $1`, [U])) as { id: string };
}

/** Les personnages récurrents, construits comme la tâche storyboard le fait. */
async function entree(): Promise<ProjectInput> {
  const { rows } = await db.query<{ name: string; skin: string; hair: string; hair_color: string; outfit_color: string; glasses: boolean }>(
    'select * from characters where user_id = $1',
    [U],
  );
  const recurring = rows.flatMap((ch) => {
    const style = characterStyleSchema.safeParse({
      name: ch.name, skin: ch.skin, hair: ch.hair, hairColor: ch.hair_color, outfitColor: ch.outfit_color, glasses: ch.glasses,
    });
    return style.success ? [{ ref: 'moi', role: `personnage récurrent : ${ch.name}`, style: style.data }] : [];
  });
  return { idea: IDEE, durationS: DUREE, tone: z.enum(TONES).catch('drole').parse(TON), language: 'fr', recurring };
}

// ---------------------------------------------------------------- OpenAI

/** Un échange OpenAI enregistré : on rejoue la réponse telle qu'elle est venue. */
interface Echange {
  model: string;
  instructions: string;
  input: { role: string; content: string }[];
  reponse: OpenAIResponse;
}

function askEnregistrant(journal: Echange[]): AskOpenAI {
  const vrai = openaiSend();
  return async (params) => {
    const reponse = await vrai(params);
    journal.push({ model: params.model, instructions: params.instructions, input: params.input, reponse });
    return reponse;
  };
}

function askRejouant(journal: Echange[]): AskOpenAI {
  let i = 0;
  return async () => {
    const e = journal[i++];
    if (!e) throw new Error(`OpenAI : appel ${i} non enregistré. Relance --preparer.`);
    return e.reponse;
  };
}

// ----------------------------------------------------------------- Claude

/**
 * Ce que ce fichier remplace : le verdict de modération et le plan de
 * tournage. Les deux sont écrits à la main, et passent ensuite par les mêmes
 * validations que si Claude les avait produits.
 */
const planManuelSchema = z.object({
  moderation: moderationSchema,
  moderation_script: moderationSchema,
  staging: stagingWireSchema,
});

function sendManuel(plan: z.infer<typeof planManuelSchema>): Deps['send'] {
  return async (params) => {
    const system = JSON.stringify(params.system);
    const estModeration = system.includes(MODERATION_SYSTEM.slice(0, 60));
    const user = params.messages[0]?.content;
    const estScript = typeof user === 'string' && user.includes('\n') && user.length > 400;
    const corps = estModeration ? (estScript ? plan.moderation_script : plan.moderation) : plan.staging;
    return {
      id: 'manuel', type: 'message', role: 'assistant', model: params.model,
      stop_reason: 'end_turn', stop_details: null, stop_sequence: null,
      content: [{ type: 'text', text: JSON.stringify(corps), citations: null }],
      /* Zéro jeton, zéro euro : aucun appel n'a eu lieu. Mieux vaut une ligne
         à zéro dans api_usage qu'un coût inventé. */
      usage: { input_tokens: 0, output_tokens: 0, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 },
    } as unknown as Anthropic.Beta.Messages.BetaMessage;
  };
}

// ------------------------------------------------------------------ temps 1

if (mode === '--preparer') {
  await semer();
  const input = await entree();
  console.log(`idée   : ${IDEE}`);
  console.log(`réglages : ${DUREE} s, ton « ${TON} », voix ${VOIX}`);
  console.log(`modèle : ${config.openaiScriptModel}\n`);

  const journal: Echange[] = [];
  const t0 = Date.now();
  const { script, attempts, usage } = await writeScript(input, { send: null as never, ask: askEnregistrant(journal) });
  console.log(`OpenAI a écrit le script en ${((Date.now() - t0) / 1000).toFixed(1)} s, ${attempts} essai(s).`);
  for (const u of usage) console.log(`  ${u.model} : ${u.input_tokens} jetons d'entrée, ${u.output_tokens} de sortie, ${u.cost_usd === null ? 'coût inconnu' : `${(u.cost_usd * 100).toFixed(3)} ¢`}`);

  writeFileSync(F.openai, JSON.stringify(journal, null, 2));
  writeFileSync(F.script, JSON.stringify(script, null, 2));
  writeFileSync(F.consigne, `${STAGING_SYSTEM}\n\n${'='.repeat(72)}\n\n${stagingUserMessage(script, input)}\n`);

  console.log(`\n« ${script.title} »`);
  script.lines.forEach((l, i) => console.log(`  ${i}. [${l.beat}] ${l.text}`));
  console.log(`\npersonnages : ${script.characters.map((c) => `${c.ref} (${c.name})`).join(', ')}`);
  console.log(`description : ${script.description}`);
  console.log(`hashtags    : ${script.hashtags.join(', ')}`);
  console.log(`\nconsigne du metteur en scène → ${F.consigne}`);
  console.log(`plan à écrire                → ${F.plan}`);
  await db.end();
  process.exit(0);
}

// ------------------------------------------------------------------ temps 2

if (!existsSync(F.openai)) {
  console.error(`${F.openai} manque : lance d'abord --preparer.`);
  process.exit(2);
}
if (!existsSync(F.plan)) {
  console.error(`${F.plan} manque : écris le plan de tournage d'après ${F.consigne}.`);
  process.exit(2);
}
const journal = JSON.parse(readFileSync(F.openai, 'utf8')) as Echange[];
const plan = planManuelSchema.parse(JSON.parse(readFileSync(F.plan, 'utf8')));

await semer();
const ch = await q(`select id from characters where user_id = $1`, [U]) as { id: string };

const deps: Deps = {
  db,
  storage: new LocalStorage(out),
  send: sendManuel(plan),
  ask: askRejouant(journal),
  synthesize: (t, voiceId) => synthesize(t, { voiceId }),
  renderVideo,
  log: (m) => console.log('  worker │', m),
};

async function enTantQuUtilisateur(sql: string, params: unknown[]) {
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

await db.query('delete from pipeline_tasks where project_id = $1', [P]);
await db.query('delete from shots where project_id = $1', [P]);
await db.query('delete from scripts where project_id = $1', [P]);
await db.query('delete from render_jobs where project_id = $1', [P]);
await db.query(`update projects set status = 'draft', title = null where id = $1`, [P]);

let t0 = Date.now();
console.log('1. storyboard — script OpenAI rejoué, mise en scène manuelle, voix ElevenLabs réelle');
await enTantQuUtilisateur('select request_storyboard($1, $2)', [P, JSON.stringify({ characterIds: [ch.id] })]);
const r1 = await runOnce(deps, 'manuel');
console.log(`   ${r1?.outcome} (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
if (r1?.outcome !== 'done') {
  console.error('   erreur :', (await q('select error from pipeline_tasks where project_id = $1 order by id desc', [P]))?.error);
  await db.end();
  process.exit(1);
}
const sb = await q(
  `select p.status, p.title, count(s.*)::int shots, max(s.end_ms) dur
   from projects p join shots s on s.project_id = p.id where p.id = $1 group by p.status, p.title`,
  [P],
);
console.log(`   « ${sb.title} » — ${sb.shots} plans, ${(sb.dur / 1000).toFixed(1)} s calés sur la vraie voix`);

t0 = Date.now();
console.log('2. rendu Remotion');
const [job] = await enTantQuUtilisateur('select * from request_render($1)', [P]);
console.log(`   ${job.credits} crédits réservés`);
const r2 = await runOnce(deps, 'manuel');
console.log(`   ${r2?.outcome} (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
const j = await q('select stage, progress, output_url, srt_url, thumbnail_url, error from render_jobs where id = $1', [job.job_id]);
console.log('   ', j);

const { rows: couts } = await db.query<{ provider: string; model: string; units: string; cost_eur: string }>(
  'select provider, model, units, cost_eur from api_usage where user_id = $1 order by id',
  [U],
);
console.log('\ncoûts enregistrés (anthropic à zéro : aucun appel n’a eu lieu)');
for (const c of couts) console.log(`  ${c.provider.padEnd(11)} ${c.model.padEnd(24)} ${String(c.units).padStart(10)}  ${c.cost_eur} €`);
console.log(`\nfichiers dans ${out}`);
await db.end();
