/**
 * Pipeline complet en ligne de commande, en attendant la file de jobs Supabase.
 *
 *   pnpm --filter @storybloc/worker generate --idea "…" --duration 60 --tone drole
 *
 * Options :
 *   --quality            les modèles phares des deux fournisseurs (option « qualité max »)
 *   --recurring <json>   personnages récurrents (tableau de { ref, role, style })
 *   --script <json>      saute l'étape 1 (script fourni par l'utilisateur ou repris)
 *   --staging <json>     saute aussi l'étape 2 ({ cast, specs })
 *   --no-voice           s'arrête avant la voix (aucun appel ElevenLabs)
 *   --out <dossier>      dossier du run (défaut : apps/worker/out/<horodatage>)
 *
 * Chaque étape écrit son fichier dans le dossier du run, si bien qu'on peut
 * reprendre à partir de n'importe laquelle — c'est le comportement attendu de
 * « régénérer cette scène » dans l'éditeur.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { projectInputSchema, scriptSchema, type CharacterStyle, type Script, type ShotSpec } from '@storybloc/shared';
import { anthropicSend, InvalidOutputError, RefusalError, type CallUsage } from './claude.ts';
import { openaiSend } from './openai.ts';
import { stageScript, writeScript } from './steps.ts';
import { synthesize } from './voice.ts';
import { assembleTimeline, narrationText, timelineDurationMs } from './timeline.ts';

const { values: a } = parseArgs({
  options: {
    idea: { type: 'string' },
    duration: { type: 'string', default: '60' },
    tone: { type: 'string', default: 'drole' },
    quality: { type: 'boolean', default: false },
    recurring: { type: 'string' },
    script: { type: 'string' },
    staging: { type: 'string' },
    'no-voice': { type: 'boolean', default: false },
    out: { type: 'string' },
  },
});

const readJson = (p: string) => JSON.parse(readFileSync(resolve(p), 'utf8'));
const HERE = dirname(fileURLToPath(import.meta.url));
const out = resolve(a.out ?? join(HERE, '../out', new Date().toISOString().replace(/[:.]/g, '-')));
mkdirSync(out, { recursive: true });
const save = (name: string, data: unknown) => writeFileSync(join(out, name), JSON.stringify(data, null, 2));

const input = projectInputSchema.parse({
  idea: a.idea ?? (a.script ? 'idée reprise depuis un script existant' : undefined),
  durationS: Number(a.duration),
  tone: a.tone,
  recurring: a.recurring ? readJson(a.recurring) : [],
});
save('input.json', input);

const usage: CallUsage[] = [];
const step = (n: string) => process.stdout.write(`${n}… `);
const t0 = Date.now();

try {
  // --- Étape 1
  let script: Script;
  if (a.script) {
    script = scriptSchema.parse(readJson(a.script));
    console.log('script repris');
  } else {
    step('1. script');
    const r = await writeScript(input, { send: anthropicSend(), ask: openaiSend(), quality: a.quality });
    usage.push(...r.usage);
    script = r.script;
    console.log(`${script.lines.length} lignes, ${r.attempts} essai(s)`);
  }
  save('script.json', script);

  // --- Étape 2
  let staging: { cast: Record<string, CharacterStyle>; specs: ShotSpec[] };
  if (a.staging) {
    staging = readJson(a.staging);
    console.log('mise en scène reprise');
  } else {
    step('2. mise en scène');
    const r = await stageScript(script, input, { send: anthropicSend(), ask: openaiSend(), quality: a.quality });
    usage.push(...r.usage);
    staging = { cast: r.cast, specs: r.specs };
    console.log(`${r.specs.length} plans, ${r.attempts} essai(s)`);
  }
  save('staging.json', staging);

  // --- Étapes 3 à 5
  if (!a['no-voice']) {
    step('3. voix');
    const voice = await synthesize(narrationText(script));
    writeFileSync(join(out, 'narration.mp3'), voice.audio);
    save('words.json', { model: voice.model, voiceId: voice.voiceId, characters: voice.characters, words: voice.words });
    console.log(`${(voice.durationMs / 1000).toFixed(1)} s, ${voice.words.length} mots, ${voice.characters} caractères`);

    step('5. timeline');
    const timeline = assembleTimeline(staging.cast, staging.specs, voice.words, 'narration.mp3');
    save('timeline.json', timeline);
    const ms = timelineDurationMs(timeline);
    console.log(`${timeline.shots.length} plans sur ${(ms / 1000).toFixed(1)} s, ${(ms / 1000 / timeline.shots.length).toFixed(2)} s/plan`);
    // Critère d'acceptation du §13 : durée cible ± 5 s.
    const drift = ms / 1000 - input.durationS;
    if (Math.abs(drift) > 5) {
      console.warn(`⚠ durée ${(ms / 1000).toFixed(1)} s pour ${input.durationS} s visés (${drift > 0 ? '+' : ''}${drift.toFixed(1)} s) : hors du ± 5 s du §13`);
    }
  }
} catch (e) {
  if (e instanceof RefusalError) {
    usage.push(...e.usage);
    console.error(`\nRefusé (${e.category ?? 'sans catégorie'}) : l'idée ne peut pas être traitée.`);
  } else if (e instanceof InvalidOutputError) {
    usage.push(...e.usage);
    console.error(`\n${e.message}`);
  } else {
    throw e;
  }
  process.exitCode = 1;
} finally {
  save('usage.json', usage);
  const cost = usage.reduce((s, u) => s + (u.cost_usd ?? 0), 0);
  if (usage.length) console.log(`Claude : ${usage.length} appel(s), ~${cost.toFixed(3)} $`);
  console.log(`${((Date.now() - t0) / 1000).toFixed(0)} s → ${out}`);
}
