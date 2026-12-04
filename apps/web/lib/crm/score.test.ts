import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lireNote, noterProfil, type Envoyer } from './score.ts';
import type { TikTokProfile } from './tiktok.ts';

const PROFIL: TikTokProfile = {
  handle: 'mina.raconte',
  url: 'https://www.tiktok.com/@mina.raconte',
  displayName: 'Mina',
  bio: 'Histoires vraies, une par jour.',
  avatarUrl: null,
  followers: 128400,
  videos: 212,
  likes: 4100000,
  email: null,
  instagram: null,
  links: [{ label: 'linktr.ee', url: 'https://linktr.ee/mina' }],
};

const BONNE = JSON.stringify({
  niche: 'storytime',
  resume: 'Raconte des histoires vraies en voix off, sans se montrer.',
  score: 88,
  raison: 'Format sans visage et publication quotidienne : très proche de Storybloc.',
});

/* ------------------------------------------------------------------ */
/*  Lecture de la réponse                                             */
/* ------------------------------------------------------------------ */

test('lit la réponse même entourée de texte ou d’un bloc de code', () => {
  for (const texte of [BONNE, `Voici :\n\`\`\`json\n${BONNE}\n\`\`\`\nVoilà.`, `   ${BONNE}   `]) {
    const n = lireNote(texte);
    assert.equal(n?.score, 88);
    assert.equal(n?.niche, 'storytime');
  }
});

test('refuse une réponse hors forme plutôt que de deviner', () => {
  const mauvaises = [
    '',
    'je ne peux pas évaluer ce profil',
    '{ pas du json }',
    JSON.stringify({ niche: 'storytime', resume: 'trop court', score: 88 }), // raison absente
    JSON.stringify({ niche: 'storytime', resume: 'Raconte des histoires vraies.', score: 140, raison: 'au-dessus de 100 donc refusé' }),
    JSON.stringify({ niche: 'storytime', resume: 'Raconte des histoires vraies.', score: 88.5, raison: 'un score doit être entier' }),
    JSON.stringify({ niche: 'storytime', resume: 'Raconte des histoires vraies.', score: '88', raison: 'un score doit être un nombre' }),
  ];
  for (const m of mauvaises) assert.equal(lireNote(m), null, `aurait dû être refusé : ${m}`);
});

/* ------------------------------------------------------------------ */
/*  Notation                                                          */
/* ------------------------------------------------------------------ */

test('la consigne envoyée ne contient que les données récupérées', async () => {
  let corps: Record<string, unknown> = {};
  const envoyer: Envoyer = async (c) => {
    corps = c as Record<string, unknown>;
    return BONNE;
  };
  const n = await noterProfil(PROFIL, envoyer);
  assert.equal(n?.score, 88);
  assert.ok(typeof n?.model === 'string' && n.model.length > 0, 'le modèle utilisé est consigné');

  const message = (corps.messages as { content: string }[])[0]!.content;
  assert.match(message, /@mina\.raconte/);
  assert.match(message, /128\s?400/, 'les abonnés sont transmis tels quels');
  assert.match(message, /Histoires vraies/);
  assert.ok(!/null|undefined/.test(message), 'aucun champ vide ne part dans la consigne');
  assert.match(String(corps.system), /N’invente aucun chiffre|N'invente aucun chiffre/);
});

test('un profil presque vide est annoncé comme tel au modèle', async () => {
  let message = '';
  const envoyer: Envoyer = async (c) => {
    message = ((c as { messages: { content: string }[] }).messages)[0]!.content;
    return BONNE;
  };
  await noterProfil({ ...PROFIL, displayName: null, bio: null, followers: null, videos: null, likes: null, links: [] }, envoyer);
  assert.match(message, /aucune autre information/);
});

test('une erreur du modèle ne produit pas de score de repli', async () => {
  const envoyer: Envoyer = async () => {
    throw new Error('503');
  };
  assert.equal(await noterProfil(PROFIL, envoyer), null);
});

test('une réponse hors forme ne produit pas de score de repli', async () => {
  const envoyer: Envoyer = async () => 'Désolé, je ne peux pas.';
  assert.equal(await noterProfil(PROFIL, envoyer), null);
});

test('sans clé API, rien n’est appelé et il n’y a pas de score', async () => {
  const avant = process.env.ANTHROPIC_API_KEY;
  delete process.env.ANTHROPIC_API_KEY;
  const vrai = globalThis.fetch;
  let appels = 0;
  globalThis.fetch = async () => {
    appels += 1;
    return new Response('{}', { status: 200 });
  };
  try {
    assert.equal(await noterProfil(PROFIL), null);
    assert.equal(appels, 0, 'aucun appel réseau sans clé');
  } finally {
    globalThis.fetch = vrai;
    if (avant !== undefined) process.env.ANTHROPIC_API_KEY = avant;
  }
});
