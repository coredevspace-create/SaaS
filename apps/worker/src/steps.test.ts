import { test } from 'node:test';
import assert from 'node:assert/strict';
import type Anthropic from '@anthropic-ai/sdk';
import { countWords, type StagingWire } from '@storybloc/shared';
import { GOOD_STAGING, INPUT, LINES, SCRIPT, shot } from './fixtures.ts';
import { InvalidOutputError, RefusalError, type Send } from './claude.ts';
import { stageScript, writeScript } from './steps.ts';

type Params = Anthropic.Beta.Messages.MessageCreateParamsNonStreaming;

/** Fausse API : renvoie les réponses dans l'ordre et garde les requêtes reçues. */
function fake(...replies: (object | { stop: 'refusal' | 'max_tokens' })[]) {
  const calls: Params[] = [];
  const send: Send = async (params) => {
    // Copie de la liste : structuredCall la complète ensuite pour la relance.
    calls.push({ ...params, messages: [...params.messages] });
    const r = replies.shift();
    if (!r) throw new Error('plus de réponse simulée');
    const stop = 'stop' in r ? r.stop : 'end_turn';
    return {
      id: 'msg_test',
      type: 'message',
      role: 'assistant',
      model: params.model,
      content: 'stop' in r ? [] : [{ type: 'text', text: JSON.stringify(r), citations: null }],
      stop_reason: stop,
      stop_details: stop === 'refusal' ? { type: 'refusal', category: 'general_harms', explanation: null } : null,
      stop_sequence: null,
      usage: { input_tokens: 1000, output_tokens: 500, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 },
    } as unknown as Anthropic.Beta.Messages.BetaMessage;
  };
  return { send, calls };
}

const lastUserText = (p: Params) => {
  const m = p.messages[p.messages.length - 1]!;
  return typeof m.content === 'string' ? m.content : JSON.stringify(m.content);
};

test('le script fixture tombe bien dans la fourchette de 30 s', () => {
  const n = LINES.reduce((s, l) => s + countWords(l.text), 0);
  assert.ok(n >= 82 && n <= 98, `${n} mots`);
});

test('étape 1 : un script valide passe du premier coup, prompt en cache', async () => {
  const api = fake(SCRIPT);
  const r = await writeScript(INPUT, { send: api.send });
  assert.equal(r.attempts, 1);
  assert.equal(r.script.title, SCRIPT.title);
  const p = api.calls[0]!;
  assert.equal(p.model, 'claude-sonnet-5-5');
  assert.deepEqual((p.system as { cache_control?: unknown }[])[0]!.cache_control, { type: 'ephemeral' });
  assert.equal(p.fallbacks, 'default');
  // Rien du projet dans le prompt système, sinon le cache ne sert jamais.
  assert.ok(!JSON.stringify(p.system).includes("finit par le croire"));
  assert.ok(lastUserText(p).includes('82 à 98 mots'));
  assert.equal(r.usage[0]!.cost_usd, (1000 * 2 + 500 * 10) / 1e6);
});

test('étape 1 : un script trop court est renvoyé à Claude avec le problème, puis accepté', async () => {
  const tooShort = { ...SCRIPT, lines: LINES.slice(0, 4) };
  const api = fake(tooShort, SCRIPT);
  const r = await writeScript(INPUT, { send: api.send });
  assert.equal(r.attempts, 2);
  assert.equal(r.usage.length, 2);
  const retry = api.calls[1]!;
  // La relance garde la conversation : question, réponse fautive, correction.
  assert.equal(retry.messages.length, 3);
  assert.equal(retry.messages[1]!.role, 'assistant');
  assert.match(lastUserText(retry), /le script fait \d+ mots/);
  assert.match(lastUserText(retry), /aucune chute/);
});

test('étape 1 : abandon après 2 relances', async () => {
  const bad = { ...SCRIPT, lines: LINES.slice(0, 3) };
  const api = fake(bad, bad, bad);
  await assert.rejects(writeScript(INPUT, { send: api.send }), InvalidOutputError);
  assert.equal(api.calls.length, 3);
});

test('étape 1 : un refus ne déclenche aucune relance', async () => {
  const api = fake({ stop: 'refusal' });
  await assert.rejects(writeScript(INPUT, { send: api.send }), (e: unknown) => {
    assert.ok(e instanceof RefusalError);
    assert.equal(e.category, 'general_harms');
    return true;
  });
  assert.equal(api.calls.length, 1);
});

test('option qualité max : Opus', async () => {
  const api = fake(SCRIPT);
  await writeScript(INPUT, { send: api.send, quality: true });
  assert.equal(api.calls[0]!.model, 'claude-opus-5-5');
});

// ---------------------------------------------------------------------------

test('étape 2 : plan de tournage valide, ids et texte remplis côté serveur, récurrent intact', async () => {
  const api = fake(GOOD_STAGING);
  const r = await stageScript(SCRIPT, INPUT, { send: api.send });
  assert.equal(r.attempts, 1);
  assert.deepEqual(r.specs.map((s) => s.shot_id), ['s01', 's02', 's03', 's04', 's05', 's06', 's07', 's08', 's09', 's10', 's11']);
  assert.equal(r.specs[0]!.line, LINES[0]!.text);
  assert.equal(r.specs[1]!.line, LINES[0]!.text);
  assert.equal(r.cast.moi!.outfitColor, '#3f7fe8');
  assert.equal(r.cast.la_prof!.name, 'Mme Roux');
  // Le prompt utilisateur annonce le plafond de plans par ligne.
  assert.match(lastUserText(api.calls[0]!), /0\. \[accroche\] \(max \d plans?\)/);
});

test('étape 2 : chaque écart au catalogue devient une phrase renvoyée à Claude', async () => {
  const bad: StagingWire = {
    ...GOOD_STAGING,
    shots: [
      // ligne 0 sautée → non couverte
      shot(1, { characters: [{ ref: 'moi', pose: 'seated', expression: 'neutral', anchor: 3 }] }), // pas de siège
      shot(2, { characters: [{ ref: 'kevin', pose: 'standing', expression: 'neutral', anchor: 1 }] }), // inconnu
      shot(3, { characters: [{ ref: 'moi', pose: 'standing', expression: 'neutral', anchor: 9 }] }), // anchor
      ...[4, 5, 6, 7].map((l) => shot(l)),
      shot(5), // retour en arrière
    ],
  };
  const api = fake(bad, GOOD_STAGING);
  const r = await stageScript(SCRIPT, INPUT, { send: api.send });
  assert.equal(r.attempts, 2);
  const msg = lastUserText(api.calls[1]!);
  for (const expected of [/line 0 n'a aucun plan/, /pas de siège/, /"kevin" n'est pas dans le script/, /anchor 9 inexistant/, /line 5 après line 7/]) {
    assert.match(msg, expected);
  }
});

test('étape 2 : trop de plans pour une ligne courte est refusé', async () => {
  const crowded: StagingWire = { ...GOOD_STAGING, shots: [...GOOD_STAGING.shots.slice(0, 2), shot(1), shot(1), shot(1), shot(1), ...GOOD_STAGING.shots.slice(3)] };
  const api = fake(crowded, GOOD_STAGING);
  await stageScript(SCRIPT, INPUT, { send: api.send });
  assert.match(lastUserText(api.calls[1]!), /line 1 a 4 plans/);
});

test('étape 2 : board refusé quand la caméra ne vise rien qui existe', async () => {
  const bad: StagingWire = {
    ...GOOD_STAGING,
    shots: GOOD_STAGING.shots.map((s, i) => (i === 2 ? { ...s, fx: { text: 'CE TEXTE EST BIEN TROP LONG', kind: 'shout' as const, x: 2, y: 0.3 } } : s)),
  };
  const api = fake(bad, GOOD_STAGING);
  await stageScript(SCRIPT, INPUT, { send: api.send });
  const msg = lastUserText(api.calls[1]!);
  assert.match(msg, /plan 2\.fx\.text/);
  assert.match(msg, /plan 2\.fx\.x/);
});
