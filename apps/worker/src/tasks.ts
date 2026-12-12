import Anthropic from '@anthropic-ai/sdk';
import type pg from 'pg';
import { z } from 'zod';
import {
  TONES,
  buildTimeline,
  characterStyleSchema,
  estimateLineMs,
  scriptSchema,
  shotSpecSchema,
  timelineSchema,
  type CharacterStyle,
  type ProjectInput,
  type Script,
  type ShotSpec,
  type TimelineShot,
  type Word,
} from '@storybloc/shared';
import type { Send } from './claude.ts';
import { EUR_PER_USD, RENDER_EUR_PER_SECOND, VOICE_USD_PER_CHAR, config } from './config.ts';
import { tx, type Db, type TaskRow } from './db.ts';
import { InvalidOutputError, MissingKeyError, RefusalError, type CallUsage } from './ia.ts';
import { moderate, moderateScript } from './moderation.ts';
import { OpenAIHttpError, type AskOpenAI } from './openai.ts';
import type { RenderVideo } from './render.ts';
import { toSrt } from './srt.ts';
import { stageScript, structureUserScript, writeScript } from './steps.ts';
import type { Storage } from './storage.ts';
import { narrationText } from './timeline.ts';
import { VoiceError, type Narration } from './voice.ts';

export interface Deps {
  db: Db;
  storage: Storage;
  /** Claude : mise en scène et modération. */
  send: Send;
  /** OpenAI : écriture de l'intrigue et du script. */
  ask: AskOpenAI;
  /** `voiceId` : la voix choisie par l'utilisateur (`projects.voice`). */
  synthesize: (text: string, voiceId?: string) => Promise<Narration>;
  renderVideo: RenderVideo;
  log?: (msg: string) => void;
}

/**
 * Échec définitif, avec un message destiné à l'UTILISATEUR (il le lit dans
 * pipeline_tasks.error). Tout le reste est considéré comme passager et la
 * tâche est rejouée tant qu'il reste des essais.
 */
export class FinalError extends Error {}

/** Passager (réseau, surcharge, 5xx) ou définitif ? */
export function isRetryable(e: unknown): boolean {
  if (e instanceof FinalError || e instanceof RefusalError || e instanceof InvalidOutputError) return false;
  // Clé absente ou refusée : relancer ne pose pas la variable d'environnement.
  if (e instanceof MissingKeyError) return false;
  if (e instanceof VoiceError) return !e.final;
  if (e instanceof OpenAIHttpError) return e.status === 408 || e.status === 409 || e.status === 429 || e.status >= 500;
  if (e instanceof Anthropic.APIError) return e.status === undefined || e.status === 408 || e.status === 409 || e.status === 429 || e.status >= 500;
  return true;
}

/** Message montré à l'utilisateur pour une erreur qui n'en porte pas un. */
export function userMessage(e: unknown, kind: TaskRow['kind']): string {
  if (e instanceof FinalError) return e.message;
  /* Pas de clé : ce n'est pas une panne, c'est une étape pas encore ouverte.
     L'utilisateur lit « bientôt disponible », jamais le nom de la variable. */
  if (e instanceof MissingKeyError) return 'Cette étape est bientôt disponible. Ton projet est enregistré.';
  if (e instanceof VoiceError) return e.message;
  if (e instanceof RefusalError) return 'Cette histoire ne peut pas être traitée. Reformule ton idée.';
  return kind === 'render'
    ? 'Le rendu a échoué. Tes crédits ont été rendus ; tu peux relancer.'
    : 'La génération a échoué. Réessaie dans un instant.';
}

// ---------------------------------------------------------------- lectures

interface ProjectRow {
  id: string;
  user_id: string;
  title: string | null;
  idea: string;
  duration_s: number;
  tone: string;
  voice: string;
  caption_style: string;
  status: string;
  quality: boolean;
  catalog_version: number;
  cast_styles: Record<string, CharacterStyle & { role?: string }>;
}

async function project(c: pg.PoolClient | Db, id: string): Promise<ProjectRow> {
  const { rows } = await c.query<ProjectRow>('select * from projects where id = $1', [id]);
  if (!rows[0]) throw new FinalError('Projet introuvable.');
  return rows[0];
}

async function latestScript(c: pg.PoolClient | Db, projectId: string) {
  const { rows } = await c.query<{ id: string; version: number; lines: unknown; audio_path: string | null; words: Word[] | null; description: string | null; hashtags: string[] | null }>(
    'select id, version, lines, audio_path, words, description, hashtags from scripts where project_id = $1 order by version desc limit 1',
    [projectId],
  );
  const s = rows[0];
  if (!s) throw new FinalError('Le storyboard n’existe pas encore.');
  const lines = scriptSchema.shape.lines.safeParse(s.lines);
  if (!lines.success) throw new FinalError('Le script enregistré est illisible.');
  return { ...s, lines: lines.data };
}

async function shotSpecs(c: pg.PoolClient | Db, projectId: string): Promise<{ id: string; spec: ShotSpec }[]> {
  const { rows } = await c.query<{ id: string; spec: unknown }>('select id, spec from shots where project_id = $1 order by idx', [projectId]);
  return rows.map((r) => ({ id: r.id, spec: shotSpecSchema.parse(r.spec) }));
}

/** Ref stable d'un personnage récurrent, dérivée de son nom (« Mme Roux » → « mme_roux »). */
export const refOf = (name: string) =>
  name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .replace(/^(?![a-z])/, 'p_')
    .slice(0, 24) || 'perso';

// ---------------------------------------------------------------- écritures

async function recordUsage(c: pg.PoolClient, userId: string, jobId: string | null, usage: CallUsage[]) {
  for (const u of usage) {
    await c.query('insert into api_usage (job_id, user_id, provider, model, units, cost_eur) values ($1,$2,$3,$4,$5,$6)', [
      jobId,
      userId,
      u.provider,
      u.model,
      u.input_tokens + u.output_tokens + u.cache_read_input_tokens + u.cache_creation_input_tokens,
      ((u.cost_usd ?? 0) * EUR_PER_USD).toFixed(5),
    ]);
  }
}

async function recordVoice(c: pg.PoolClient, userId: string, n: Narration) {
  await c.query('insert into api_usage (job_id, user_id, provider, model, units, cost_eur) values (null,$1,$2,$3,$4,$5)', [
    userId,
    'elevenlabs',
    n.model,
    n.characters,
    (n.characters * VOICE_USD_PER_CHAR * EUR_PER_USD).toFixed(5),
  ]);
}

/** Réécrit tous les plans du projet (ordre, timings). Les ids changent : les aperçus sont à refaire. */
async function rewriteShots(c: pg.PoolClient, projectId: string, shots: TimelineShot[]) {
  await c.query('delete from shots where project_id = $1', [projectId]);
  for (const [i, s] of shots.entries()) {
    await c.query('insert into shots (project_id, idx, start_ms, end_ms, spec) values ($1,$2,$3,$4,$5)', [projectId, i, s.startMs, s.endMs, JSON.stringify(s.spec)]);
  }
}

/** Timeline des plans : calée sur la voix si elle existe, estimée sinon. */
function timeShots(specs: ShotSpec[], words: Word[] | null): TimelineShot[] {
  if (words?.length) {
    const shots = buildTimeline(specs, words);
    const last = shots.at(-1);
    if (last) last.endMs = Math.max(last.endMs, words.at(-1)!.endMs + 600);
    return shots;
  }
  let t = 0;
  return specs.map((spec) => {
    const n = specs.filter((s) => s.line === spec.line).length;
    const d = Math.max(900, Math.round(estimateLineMs(spec.line) / n));
    const shot = { spec, startMs: t, endMs: t + d };
    t += d;
    return shot;
  });
}

async function synthAndStore(d: Deps, projectId: string, script: Pick<Script, 'lines'>, voiceId: string) {
  const n = await d.synthesize(narrationText(script as Script), voiceId);
  const ref = `audio/${projectId}/${Date.now()}.mp3`;
  await d.storage.put(ref, n.audio, 'audio/mpeg');
  return { narration: n, ref };
}

// ---------------------------------------------------------------- tâches

const storyboardPayload = z.object({
  quality: z.boolean().optional(),
  script: z.string().max(4000).optional(),
  characterIds: z.array(z.string()).max(6).default([]),
});

/** Étapes 0 à 3 : modération, script, mise en scène, voix ; puis timeline. */
async function storyboard(t: TaskRow, d: Deps) {
  const p = await project(d.db, t.project_id);
  const payload = storyboardPayload.parse(t.payload);
  const tone = z.enum(TONES).catch('drole').parse(p.tone);

  const { rows: chars } = payload.characterIds.length
    ? await d.db.query<{ name: string; skin: string; hair: string; hair_color: string; outfit_color: string; glasses: boolean; outfit: string; accessory: string; lashes: boolean; lipstick: boolean }>(
        'select * from characters where user_id = $1 and id = any($2::uuid[])',
        [p.user_id, payload.characterIds],
      )
    : { rows: [] };
  const recurring = chars.flatMap((ch) => {
    const style = characterStyleSchema.safeParse({
      name: ch.name,
      skin: ch.skin,
      hair: ch.hair,
      hairColor: ch.hair_color,
      outfitColor: ch.outfit_color,
      glasses: ch.glasses,
      outfit: ch.outfit,
      accessory: ch.accessory,
      lashes: ch.lashes,
      lipstick: ch.lipstick,
    });
    return style.success ? [{ ref: refOf(ch.name), role: `personnage récurrent : ${ch.name}`, style: style.data }] : [];
  });
  const durationS = [30, 60, 90, 120].includes(p.duration_s) ? (p.duration_s as ProjectInput['durationS']) : 60;
  const input: ProjectInput = { idea: p.idea, durationS, tone, language: 'fr', recurring };

  // 0. Modération AVANT tout appel coûteux (§10).
  const text = payload.script ?? p.idea;
  const mod = await moderate(text, d.send);
  await d.db.query(
    'insert into moderation_logs (user_id, project_id, surface, verdict, categories, excerpt, model) values ($1,$2,$3,$4,$5,$6,$7)',
    [p.user_id, p.id, 'idea', mod.result.verdict, mod.result.categories, text.slice(0, 200), mod.model],
  );
  if (mod.result.verdict === 'refused') throw new FinalError(`Idée refusée : ${mod.result.reason}`);

  // 1. Script, écrit par OpenAI.
  const opts = { send: d.send, ask: d.ask, quality: p.quality };
  const s = payload.script ? await structureUserScript(payload.script, input, opts) : await writeScript(input, opts);

  /* 1 bis. Relecture du script par Claude, AVANT de l'enregistrer. L'idée de
     départ a déjà été jugée ; c'est le texte produit qui sera mis en voix et
     publié, et ce n'est pas le même texte. Relu par l'autre fournisseur :
     un modèle juge mal sa propre sortie. */
  const modScript = await moderateScript(s.script, d.send);
  await d.db.query(
    'insert into moderation_logs (user_id, project_id, surface, verdict, categories, excerpt, model) values ($1,$2,$3,$4,$5,$6,$7)',
    [p.user_id, p.id, 'script', modScript.result.verdict, modScript.result.categories, s.script.lines.map((l) => l.text).join(' ').slice(0, 200), modScript.model],
  );
  if (modScript.result.verdict === 'refused') {
    throw new FinalError(`Le script écrit n'a pas passé la relecture : ${modScript.result.reason} Reformule ton idée.`);
  }

  // 2. Mise en scène, par Claude.
  const staged = await stageScript(s.script, input, opts);

  // 3. Voix et timings, puis timeline.
  const { narration, ref } = await synthAndStore(d, p.id, s.script, p.voice);
  const shots = timeShots(staged.specs, narration.words);

  const roles = new Map(s.script.characters.map((ch) => [ch.ref, ch.role]));
  const cast = Object.fromEntries(Object.entries(staged.cast).map(([k, v]) => [k, { ...v, role: roles.get(k) ?? '' }]));
  const usage = [...mod.usage, ...s.usage, ...modScript.usage, ...staged.usage];

  await tx(d.db, async (c) => {
    const { rows } = await c.query<{ v: number }>('select coalesce(max(version), 0) + 1 as v from scripts where project_id = $1', [p.id]);
    const tokensIn = usage.reduce((n, u) => n + u.input_tokens + u.cache_read_input_tokens + u.cache_creation_input_tokens, 0);
    await c.query(
      `insert into scripts (project_id, version, lines, hook, description, hashtags, model, voice_model, tokens_in, tokens_out, audio_path, words)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
      [
        p.id, rows[0]!.v, JSON.stringify(s.script.lines), s.script.lines[0]?.text ?? null, s.script.description, s.script.hashtags,
        s.usage[0]?.model ?? config.openaiScriptModel, narration.model, tokensIn, usage.reduce((n, u) => n + u.output_tokens, 0), ref, JSON.stringify(narration.words),
      ],
    );
    await rewriteShots(c, p.id, shots);
    await c.query(`update projects set title = coalesce(title, $2), cast_styles = $3, status = 'storyboard' where id = $1`, [p.id, s.script.title, JSON.stringify(cast)]);
    await recordUsage(c, p.user_id, null, usage);
    await recordVoice(c, p.user_id, narration);
  });
  d.log?.(`storyboard ${p.id} : ${s.script.lines.length} lignes, ${shots.length} plans, ${(narration.durationMs / 1000).toFixed(1)} s`);
}

const regenPayload = z.object({ shotId: z.string(), instruction: z.string().nullish() });

/** Refait la mise en scène d'UNE ligne, sans toucher aux autres. */
async function regenerateScene(t: TaskRow, d: Deps) {
  const p = await project(d.db, t.project_id);
  const { shotId, instruction } = regenPayload.parse(t.payload);
  const script = await latestScript(d.db, p.id);
  const shots = await shotSpecs(d.db, p.id);
  const target = shots.find((s) => s.id === shotId);
  if (!target) throw new FinalError('Cette scène n’existe plus. Recharge la page.');
  const lineIdx = script.lines.findIndex((l) => l.text === target.spec.line);
  if (lineIdx < 0) throw new FinalError('Le texte de cette scène a changé : enregistre et régénère la voix d’abord.');

  // Le casting existant est passé comme « récurrent » : l'apparence ne bouge pas.
  const cast = Object.entries(p.cast_styles).flatMap(([ref, st]) => {
    const style = characterStyleSchema.safeParse(st);
    return style.success ? [{ ref, role: st.role || 'personnage de l’histoire', style: style.data }] : [];
  });
  const sub: Script = {
    title: p.title ?? 'Sans titre',
    lines: [script.lines[lineIdx]!],
    characters: cast.map((c) => ({ ref: c.ref, name: c.style.name, role: c.role.slice(0, 160) || 'personnage' })),
    description: script.description ?? 'description',
    hashtags: script.hashtags?.length ? script.hashtags : ['histoire', 'animation', 'storytime'],
  };
  const current = shots.filter((s) => s.spec.line === target.spec.line).map((s) => s.spec.camera.type).join(', ');
  const extra =
    `Tu régénères la mise en scène de cette seule ligne (line 0) dans une vidéo plus longue. ` +
    `Plans actuels de cette ligne : ${current}. Propose une mise en scène nettement différente.` +
    (instruction ? `\nConsigne de l'utilisateur : ${instruction}` : '');
  const staged = await stageScript(sub, { recurring: cast }, { send: d.send, ask: d.ask, quality: p.quality, extra });

  // Les nouveaux plans remplacent ceux de la ligne, à la même place.
  const specs: ShotSpec[] = [];
  let inserted = false;
  for (const s of shots) {
    if (s.spec.line !== target.spec.line) specs.push(s.spec);
    else if (!inserted) {
      specs.push(...staged.specs.map((x) => ({ ...x, line: target.spec.line })));
      inserted = true;
    }
  }
  const timed = timeShots(specs, script.words);
  await tx(d.db, async (c) => {
    await rewriteShots(c, p.id, timed);
    await recordUsage(c, p.user_id, null, staged.usage);
  });
  d.log?.(`scène régénérée ${p.id} ligne ${lineIdx}`);
}

/** Régénère la voix sur le DERNIER script (après modification du texte). */
async function voice(t: TaskRow, d: Deps) {
  const p = await project(d.db, t.project_id);
  const script = await latestScript(d.db, p.id);
  const shots = await shotSpecs(d.db, p.id);
  const { narration, ref } = await synthAndStore(d, p.id, script, p.voice);
  const timed = timeShots(
    shots.map((s) => s.spec),
    narration.words,
  );
  await tx(d.db, async (c) => {
    await c.query('update scripts set audio_path = $2, words = $3, voice_model = $4 where id = $1', [script.id, ref, JSON.stringify(narration.words), narration.model]);
    await rewriteShots(c, p.id, timed);
    await recordVoice(c, p.user_id, narration);
  });
  d.log?.(`voix ${p.id} : ${(narration.durationMs / 1000).toFixed(1)} s`);
}

/** Rendu final : timeline → MP4 + SRT + vignette, avancement publié dans render_jobs. */
async function render(t: TaskRow, d: Deps) {
  const jobId = t.render_job_id;
  if (!jobId) throw new FinalError('Tâche de rendu sans job.');
  const stage = (s: string, progress: number) =>
    d.db.query('update render_jobs set stage = $2, progress = $3, started_at = coalesce(started_at, now()), attempt = $4 where id = $1', [jobId, s, progress, t.attempts]);

  const p = await project(d.db, t.project_id);
  const { rows: prof } = await d.db.query<{ plan: string }>('select plan from profiles where id = $1', [p.user_id]);

  await stage('voice', 3);
  const script = await latestScript(d.db, p.id);
  if (!script.audio_path || !script.words?.length) throw new FinalError('La voix n’est pas générée : régénère-la avant le rendu.');

  await stage('shots', 8);
  const specs = (await shotSpecs(d.db, p.id)).map((s) => s.spec);
  const cast = Object.fromEntries(Object.entries(p.cast_styles).map(([k, v]) => [k, characterStyleSchema.parse(v)]));
  const timeline = timelineSchema.parse({
    catalogVersion: p.catalog_version,
    fps: 30,
    width: 1080,
    height: 1920,
    cast,
    shots: timeShots(specs, script.words),
    words: script.words,
    audio: await d.storage.readUrl(script.audio_path, 'audio/mpeg'),
  });

  await stage('render', 10);
  let last = 10;
  const out = await d.renderVideo({
    timeline,
    captionStyle: p.caption_style === 'karaoke' ? 'karaoke' : 'reference',
    // Offre Essai : 720p (§9).
    scale: prof[0]?.plan === 'free' ? 2 / 3 : 1,
    onProgress: (f) => {
      const pct = Math.round(10 + f * 80);
      if (pct >= last + 5) {
        last = pct;
        d.db.query('update render_jobs set progress = $2 where id = $1', [jobId, pct]).catch(() => {});
      }
    },
  });

  const base = `${p.id}/${jobId}`;
  await d.storage.put(`renders/${base}.mp4`, out.mp4, 'video/mp4');
  await d.storage.put(`renders/${base}.srt`, Buffer.from(toSrt(script.words), 'utf8'), 'application/x-subrip');
  await d.storage.put(`thumbnails/${base}.jpg`, out.thumbnail, 'image/jpeg');

  await tx(d.db, async (c) => {
    await c.query(
      `update render_jobs set stage = 'done', progress = 100, output_url = $2, srt_url = $3, thumbnail_url = $4, finished_at = now() where id = $1`,
      [jobId, `renders/${base}.mp4`, `renders/${base}.srt`, `thumbnails/${base}.jpg`],
    );
    await c.query(`update projects set status = 'ready' where id = $1`, [p.id]);
    await c.query('insert into api_usage (job_id, user_id, provider, model, units, cost_eur) values ($1,$2,$3,$4,$5,$6)', [
      jobId,
      p.user_id,
      'render',
      'remotion-local',
      // L'unité facturée est la SECONDE DE VIDÉO, pas la seconde de machine.
      out.videoSeconds.toFixed(2),
      (out.videoSeconds * RENDER_EUR_PER_SECOND).toFixed(5),
    ]);
  });
  d.log?.(`rendu ${p.id} : ${out.videoSeconds.toFixed(1)} s de vidéo, ${(out.mp4.length / 1e6).toFixed(1)} Mo, calculés en ${out.seconds.toFixed(0)} s`);
}

export const HANDLERS: Record<TaskRow['kind'], (t: TaskRow, d: Deps) => Promise<void>> = {
  storyboard,
  regenerate_scene: regenerateScene,
  voice,
  render,
};
