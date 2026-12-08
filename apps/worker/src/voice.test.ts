import { test } from 'node:test';
import assert from 'node:assert/strict';
import { VoiceError, charsToWords, synthesize, voiceConfig } from './voice.ts';

/**
 * Deux choses sont vérifiées ici, et elles ont toutes deux coûté un bug :
 *
 *  — la voix utilisée est celle du PROJET, pas celle de l'environnement. Le
 *    worker synthétisait tout avec STORYBLOC_VOICE_ID : le choix de
 *    l'utilisateur n'atteignait jamais le rendu ;
 *  — un échec d'ElevenLabs est traduit avant d'arriver sous les yeux de
 *    l'utilisateur, et dit s'il sert à quelque chose de réessayer.
 */

const ALIGNMENT = {
  characters: ['S', 'a', 'l', 'u', 't', ' ', 't', 'o', 'i'],
  character_start_times_seconds: [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8],
  character_end_times_seconds: [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9],
};

/** Une réponse ElevenLabs minimale mais complète. */
const bonne = () =>
  new Response(JSON.stringify({ audio_base64: Buffer.from('mp3').toString('base64'), alignment: ALIGNMENT }), {
    status: 200,
    headers: { 'content-type': 'application/json' },
  });

test('la voix du projet est celle qui est appelée', async () => {
  const urls: string[] = [];
  const faux: typeof fetch = async (url) => {
    urls.push(String(url));
    return bonne();
  };
  const n = await synthesize('Salut toi', { fetch: faux, voiceId: 'VOIXduPROJET123' });
  assert.equal(n.voiceId, 'VOIXduPROJET123');
  assert.match(urls[0]!, /\/v1\/text-to-speech\/VOIXduPROJET123\/with-timestamps/);
  assert.equal(n.characters, 'Salut toi'.length);
});

test('sans voix transmise, on retombe sur celle de l’environnement', async () => {
  const faux: typeof fetch = async () => bonne();
  const n = await synthesize('Salut toi', { fetch: faux });
  assert.equal(n.voiceId, voiceConfig.voiceId);
});

test('une voix supprimée est un échec définitif, et le dit en français', async () => {
  const faux: typeof fetch = async () =>
    new Response(JSON.stringify({ detail: { status: 'voice_not_found', message: 'A voice with ID … was not found.' } }), { status: 400 });
  const e = await synthesize('Salut', { fetch: faux, voiceId: 'DISPARUE0000' }).catch((x: unknown) => x);
  assert.ok(e instanceof VoiceError);
  assert.equal(e.final, true);
  assert.match(e.message, /n’est plus disponible/);
});

test('un quota épuisé est définitif, une limite de débit ne l’est pas', async () => {
  const quota: typeof fetch = async () => new Response(JSON.stringify({ detail: { status: 'quota_exceeded' } }), { status: 401 });
  const e1 = await synthesize('Salut', { fetch: quota }).catch((x: unknown) => x);
  assert.ok(e1 instanceof VoiceError);
  assert.equal(e1.final, true);

  const limite: typeof fetch = async () => new Response('too many requests', { status: 429 });
  const e2 = await synthesize('Salut', { fetch: limite }).catch((x: unknown) => x);
  assert.ok(e2 instanceof VoiceError);
  assert.equal(e2.final, false);
});

test('les bornes par caractère deviennent des mots', () => {
  const mots = charsToWords(ALIGNMENT);
  assert.deepEqual(
    mots.map((m) => m.text),
    ['Salut', 'toi'],
  );
  assert.equal(mots[0]!.startMs, 0);
  assert.equal(mots[1]!.endMs, 900);
});
