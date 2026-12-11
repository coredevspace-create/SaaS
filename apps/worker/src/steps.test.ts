import { test } from 'node:test';
import assert from 'node:assert/strict';
import type Anthropic from '@anthropic-ai/sdk';
import { countWords, type StagingWire } from '@storybloc/shared';
import { GOOD_STAGING, INPUT, LINES, SCRIPT, shot } from './fixtures.ts';
import type { Send } from './claude.ts';
import { InvalidOutputError, RefusalError } from './ia.ts';
import type { AskOpenAI, OpenAIRequest } from './openai.ts';
import { stageScript, writeScript } from './steps.ts';

type Params = Anthropic.Beta.Messages.MessageCreateParamsNonStreaming;

/**
 * Fausse API OpenAI : même principe que `fake` pour Claude, dans la forme de
 * l'API Responses. `{ refusal }` simule un refus de modération,
 * `{ truncated: true }` une sortie coupée au plafond de jetons.
 */
function fakeOpenAI(...replies: (object | { refusal: string } | { truncated: true })[]) {
  const calls: OpenAIRequest[] = [];
  const ask: AskOpenAI = async (params) => {
    calls.push({ ...params, input: [...params.input] });
    const r = replies.shift();
    if (!r) throw new Error('plus de réponse simulée');
    const usage = { input_tokens: 1200, output_tokens: 400, input_tokens_details: { cached_tokens: 200 } };
    if ('truncated' in r) return { model: params.model, incomplete_details: { reason: 'max_output_tokens' }, usage };
    const content =
      'refusal' in r
        ? [{ type: 'refusal', refusal: r.refusal }]
        : [{ type: 'output_text', text: JSON.stringify(r) }];
    return { model: params.model, status: 'completed', output: [{ type: 'message', content }], usage };
  };
  return { ask, calls };
}

const lastOpenAIText = (p: OpenAIRequest) => p.input[p.input.length - 1]!.content;

/** Claude n'écrit plus : les étapes d'écriture reçoivent un `send` qui crie. */
const NO_CLAUDE: Send = async () => {
  throw new Error('Claude ne doit pas être appelé pour écrire le script');
};
/** …et symétriquement, OpenAI ne met pas en scène. */
const NO_OPENAI: AskOpenAI = async () => {
  throw new Error('OpenAI ne doit pas être appelé pour la mise en scène');
};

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

test("étape 1 : un script valide passe du premier coup, et c'est OpenAI qui l'écrit", async () => {
  const api = fakeOpenAI(SCRIPT);
  const r = await writeScript(INPUT, { send: NO_CLAUDE, ask: api.ask });
  assert.equal(r.attempts, 1);
  assert.equal(r.script.title, SCRIPT.title);
  const p = api.calls[0]!;
  assert.equal(p.model, 'gpt-6.2-sol');
  assert.equal(r.usage[0]!.provider, 'openai');
  // Sortie structurée stricte : c'est elle qui garantit du JSON bien formé.
  assert.equal(p.text.format.type, 'json_schema');
  assert.equal(p.text.format.strict, true);
  // Rien du projet dans le prompt système, sinon le cache ne sert jamais.
  assert.ok(!p.instructions.includes('finit par le croire'));
  assert.ok(lastOpenAIText(p).includes('82 à 98 mots'));
  // 1200 jetons d'entrée dont 200 lus en cache, 400 en sortie, tarif sol.
  assert.equal(r.usage[0]!.cost_usd, (1000 * 2 + 200 * 0.1 + 400 * 10) / 1e6);
});

test('étape 1 : le schéma envoyé à OpenAI tient dans le sous-ensemble strict', async () => {
  const api = fakeOpenAI(SCRIPT);
  await writeScript(INPUT, { send: NO_CLAUDE, ask: api.ask });
  const schema = api.calls[0]!.text.format.schema;
  const texte = JSON.stringify(schema);
  // Les mots-clés que le mode strict refuse ne doivent plus y être…
  for (const interdit of ['minLength', 'maxLength', 'pattern', 'minItems', 'maxItems', '$schema']) {
    assert.ok(!texte.includes(`"${interdit}"`), `${interdit} ne doit pas être envoyé en mode strict`);
  }
  // …mais la contrainte reste dite au modèle, en toutes lettres.
  assert.match(texte, /au plus 80 caractère/);
  assert.match(texte, /au moins 3 élément/);
  // Tout objet est fermé et déclare toutes ses propriétés obligatoires.
  const racine = schema as { additionalProperties: boolean; required: string[] };
  assert.equal(racine.additionalProperties, false);
  assert.deepEqual(racine.required, ['title', 'lines', 'characters', 'description', 'hashtags']);
});

test('étape 1 : une sortie invalide est renvoyée à OpenAI avec le problème, puis acceptée', async () => {
  const tooShort = { ...SCRIPT, lines: LINES.slice(0, 4) };
  const api = fakeOpenAI(tooShort, SCRIPT);
  const r = await writeScript(INPUT, { send: NO_CLAUDE, ask: api.ask });
  assert.equal(r.attempts, 2);
  assert.equal(r.usage.length, 2);
  const retry = api.calls[1]!;
  // La relance garde la conversation : question, réponse fautive, correction.
  assert.equal(retry.input.length, 3);
  assert.equal(retry.input[1]!.role, 'assistant');
  assert.match(lastOpenAIText(retry), /le script fait \d+ mots/);
  assert.match(lastOpenAIText(retry), /aucune chute/);
});

test('étape 1 : du JSON illisible est aussi renvoyé pour correction', async () => {
  const api = fakeOpenAI(SCRIPT);
  // On force une réponse hors schéma : un objet qui n'est pas un script.
  const casse = fakeOpenAI({ pas: 'un script' }, SCRIPT);
  const r = await writeScript(INPUT, { send: NO_CLAUDE, ask: casse.ask });
  assert.equal(r.attempts, 2);
  assert.match(lastOpenAIText(casse.calls[1]!), /title/);
  assert.equal(api.calls.length, 0);
});

test('étape 1 : abandon après 2 relances', async () => {
  const bad = { ...SCRIPT, lines: LINES.slice(0, 3) };
  const api = fakeOpenAI(bad, bad, bad);
  await assert.rejects(writeScript(INPUT, { send: NO_CLAUDE, ask: api.ask }), InvalidOutputError);
  assert.equal(api.calls.length, 3);
});

test('étape 1 : un refus de modération ne déclenche aucune relance', async () => {
  const api = fakeOpenAI({ refusal: 'contenu inapproprié impliquant des mineurs' });
  await assert.rejects(writeScript(INPUT, { send: NO_CLAUDE, ask: api.ask }), (e: unknown) => {
    assert.ok(e instanceof RefusalError);
    assert.match(e.category ?? '', /mineurs/);
    return true;
  });
  assert.equal(api.calls.length, 1);
});

test('étape 1 : une sortie tronquée échoue sans relance (relancer la retronquerait)', async () => {
  const api = fakeOpenAI({ truncated: true }, SCRIPT);
  await assert.rejects(writeScript(INPUT, { send: NO_CLAUDE, ask: api.ask }), InvalidOutputError);
  assert.equal(api.calls.length, 1);
});

test('option qualité max : le modèle phare d’OpenAI', async () => {
  const api = fakeOpenAI(SCRIPT);
  await writeScript(INPUT, { send: NO_CLAUDE, ask: api.ask, quality: true });
  assert.equal(api.calls[0]!.model, 'gpt-6.2-astra');
});

// ---------------------------------------------------------------------------

test('étape 2 : plan de tournage valide, ids et texte remplis côté serveur, récurrent intact', async () => {
  const api = fake(GOOD_STAGING);
  const r = await stageScript(SCRIPT, INPUT, { send: api.send, ask: NO_OPENAI });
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
  const r = await stageScript(SCRIPT, INPUT, { send: api.send, ask: NO_OPENAI });
  assert.equal(r.attempts, 2);
  const msg = lastUserText(api.calls[1]!);
  for (const expected of [/line 0 n'a aucun plan/, /pas de siège/, /"kevin" n'est pas dans le script/, /anchor 9 inexistant/, /line 5 après line 7/]) {
    assert.match(msg, expected);
  }
});

test('étape 2 : trop de plans pour une ligne courte est refusé', async () => {
  const crowded: StagingWire = { ...GOOD_STAGING, shots: [...GOOD_STAGING.shots.slice(0, 2), shot(1), shot(1), shot(1), shot(1), ...GOOD_STAGING.shots.slice(3)] };
  const api = fake(crowded, GOOD_STAGING);
  await stageScript(SCRIPT, INPUT, { send: api.send, ask: NO_OPENAI });
  assert.match(lastUserText(api.calls[1]!), /line 1 a 4 plans/);
});

test('étape 2 : board refusé quand la caméra ne vise rien qui existe', async () => {
  const bad: StagingWire = {
    ...GOOD_STAGING,
    shots: GOOD_STAGING.shots.map((s, i) => (i === 2 ? { ...s, fx: { text: 'CE TEXTE EST BIEN TROP LONG', kind: 'shout' as const, x: 2, y: 0.3 } } : s)),
  };
  const api = fake(bad, GOOD_STAGING);
  await stageScript(SCRIPT, INPUT, { send: api.send, ask: NO_OPENAI });
  const msg = lastUserText(api.calls[1]!);
  assert.match(msg, /plan 2\.fx\.text/);
  assert.match(msg, /plan 2\.fx\.x/);
});

test('étape 2 : un plan sur un tableau vide est refusé', async () => {
  const bad: StagingWire = {
    ...GOOD_STAGING,
    shots: GOOD_STAGING.shots.map((s, i) =>
      i === 2 ? { ...s, camera: { type: 'wide' as const, target: 'board' as const, move: 'static' as const } } : s,
    ),
  };
  const api = fake(bad, GOOD_STAGING);
  await stageScript(SCRIPT, INPUT, { send: api.send, ask: NO_OPENAI });
  assert.match(lastUserText(api.calls[1]!), /plan 2\.camera\.target : plan sur le tableau alors que le tableau ne montre rien/);
});

test('étape 2 : un tableau que le moteur ne sait pas dessiner est refusé', async () => {
  const bad: StagingWire = {
    ...GOOD_STAGING,
    shots: GOOD_STAGING.shots.map((s, i) =>
      i === 4 ? { ...s, board: { illustration: 'une discussion animée entre deux philosophes', mode: 'svg' as const } } : s,
    ),
  };
  const api = fake(bad, GOOD_STAGING);
  await stageScript(SCRIPT, INPUT, { send: api.send, ask: NO_OPENAI });
  assert.match(lastUserText(api.calls[1]!), /plan 4\.board\.illustration : le moteur ne sait rien dessiner/);
});

test('étape 2 : le mot-clé est mis en capitales et limité à trois mots', async () => {
  const avec: StagingWire = {
    ...GOOD_STAGING,
    shots: GOOD_STAGING.shots.map((s, i) =>
      i === 0 ? { ...s, fx: null, headline: { text: 'le lendemain', color: 'yellow' as const } } : s,
    ),
  };
  const api = fake(avec);
  const r = await stageScript(SCRIPT, INPUT, { send: api.send, ask: NO_OPENAI });
  assert.deepEqual(r.specs[0]!.headline, { text: 'LE LENDEMAIN', color: 'yellow' });

  const trop: StagingWire = {
    ...GOOD_STAGING,
    shots: GOOD_STAGING.shots.map((s, i) =>
      i === 0 ? { ...s, fx: null, headline: { text: 'un deux trois quatre', color: 'white' as const } } : s,
    ),
  };
  const api2 = fake(trop, GOOD_STAGING);
  await stageScript(SCRIPT, INPUT, { send: api2.send, ask: NO_OPENAI });
  assert.match(lastUserText(api2.calls[1]!), /plan 0\.headline\.text : 1 à 3 mots/);
});

test('étape 2 : mot-clé et texte flottant sur le même plan sont refusés', async () => {
  const bad: StagingWire = {
    ...GOOD_STAGING,
    shots: GOOD_STAGING.shots.map((s, i) =>
      i === 0 ? { ...s, headline: { text: 'LUNDI', color: 'white' as const } } : s,
    ),
  };
  const api = fake(bad, GOOD_STAGING);
  await stageScript(SCRIPT, INPUT, { send: api.send, ask: NO_OPENAI });
  assert.match(lastUserText(api.calls[1]!), /plan 0\.headline : headline et fx sur le même plan/);
});
