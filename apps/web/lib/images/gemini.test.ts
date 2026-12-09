import { test } from 'node:test';
import assert from 'node:assert/strict';
import { coutEur, genererImage } from './gemini.ts';

/**
 * Aucun de ces tests ne touche l'API : `fetch` est remplacé.
 *
 * Ce qu'on vérifie, c'est ce qui coûte cher à découvrir en production : la
 * forme exacte du corps envoyé, et la traduction de CHAQUE erreur en un
 * message qu'un utilisateur peut lire. Un 429 mal interprété, c'est « notre
 * réserve est épuisée » affiché à quelqu'un qui a juste cliqué deux fois.
 */

const PIXEL = Buffer.from([0x89, 0x50, 0x4e, 0x47]);

function faux(reponse: { status?: number; corps?: unknown; texte?: string }) {
  const appels: { url: string; body: Record<string, unknown> }[] = [];
  const f = async (url: string | URL | Request, init?: RequestInit) => {
    appels.push({ url: String(url), body: JSON.parse(String(init?.body)) });
    const status = reponse.status ?? 200;
    return {
      ok: status >= 200 && status < 300,
      status,
      json: async () => reponse.corps,
      text: async () => reponse.texte ?? '',
    } as unknown as Response;
  };
  return { f, appels };
}

const AVEC_IMAGE = {
  candidates: [{ content: { parts: [{ inlineData: { mimeType: 'image/png', data: PIXEL.toString('base64') } }] } }],
  usageMetadata: { candidatesTokenCount: 1120 },
};

test('une image renvoyée est décodée, avec son modèle et ses tokens', async (t) => {
  const { f, appels } = faux({ corps: AVEC_IMAGE });
  t.mock.method(globalThis, 'fetch', f);

  const res = await genererImage('un ado en sweat rouge', { ratio: '3:4' });
  assert.ok(res.ok);
  assert.deepEqual(res.valeur.donnees, PIXEL);
  assert.equal(res.valeur.mime, 'image/png');
  assert.equal(res.valeur.tokens, 1120);

  // Le corps envoyé : c'est lui qui décide du format de l'image.
  const body = appels[0]!.body as {
    contents: { parts: { text?: string }[] }[];
    generationConfig: { responseModalities: string[]; imageConfig: { aspectRatio: string; imageSize: string } };
  };
  assert.deepEqual(body.generationConfig.responseModalities, ['IMAGE']);
  assert.equal(body.generationConfig.imageConfig.aspectRatio, '3:4');
  assert.match(body.generationConfig.imageConfig.imageSize, /^\d+K$/);
  assert.equal(body.contents[0]!.parts.at(-1)!.text, 'un ado en sweat rouge');
});

test('une retouche envoie l’image AVANT le texte', async (t) => {
  const { f, appels } = faux({ corps: AVEC_IMAGE });
  t.mock.method(globalThis, 'fetch', f);

  await genererImage('mets-lui une casquette', { sources: [{ donnees: PIXEL, mime: 'image/png' }] });
  const parts = (appels[0]!.body as { contents: { parts: { text?: string; inlineData?: { data: string } }[] }[] }).contents[0]!.parts;
  assert.equal(parts.length, 2);
  assert.equal(parts[0]!.inlineData?.data, PIXEL.toString('base64'));
  assert.equal(parts[1]!.text, 'mets-lui une casquette');
});

test('429 : quota épuisé et cadence trop rapide ne disent pas la même chose', async (t) => {
  const quota = faux({ status: 429, texte: 'You exceeded your current quota' });
  t.mock.method(globalThis, 'fetch', quota.f);
  const a = await genererImage('x');
  assert.equal(a.ok, false);
  assert.equal(a.ok === false && a.code, 'quota');

  t.mock.restoreAll();
  const cadence = faux({ status: 429, texte: 'Too many requests, slow down' });
  t.mock.method(globalThis, 'fetch', cadence.f);
  const b = await genererImage('x');
  assert.equal(b.ok === false && b.code, 'limite');
});

test('une clé refusée ne révèle rien à l’utilisateur', async (t) => {
  const { f } = faux({ status: 403, texte: 'PERMISSION_DENIED' });
  t.mock.method(globalThis, 'fetch', f);
  const res = await genererImage('x');
  assert.equal(res.ok === false && res.code, 'cle');
  // Le message parle de nous, pas de sa demande : ce n'est pas sa faute.
  assert.match(res.ok === false ? res.message : '', /de notre côté/);
});

test('un refus des filtres de sécurité demande une reformulation', async (t) => {
  const { f } = faux({ corps: { candidates: [{ finishReason: 'SAFETY', content: { parts: [] } }] } });
  t.mock.method(globalThis, 'fetch', f);
  const res = await genererImage('x');
  assert.equal(res.ok === false && res.code, 'refus');
});

test('une réponse sans image n’est pas confondue avec un refus', async (t) => {
  const { f } = faux({ corps: { candidates: [{ content: { parts: [{ text: 'je ne peux pas' }] } }] } });
  t.mock.method(globalThis, 'fetch', f);
  const res = await genererImage('x');
  assert.equal(res.ok === false && res.code, 'vide');
});

test('une panne réseau est une erreur, pas une exception qui remonte', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => {
    throw new Error('ECONNRESET');
  });
  const res = await genererImage('x');
  assert.equal(res.ok === false && res.code, 'reseau');
});

test('le coût est proportionnel et jamais négatif', () => {
  assert.equal(coutEur(0), 0);
  assert.ok(coutEur(1) > 0);
  assert.ok(Math.abs(coutEur(10) - 10 * coutEur(1)) < 1e-12);
});
