import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HAIRSTYLES } from '@storybloc/shared';
import { deduireParametres } from './deduire.ts';
import type { Envoyer } from '../anthropic.ts';

/**
 * Pourquoi ce module compte : c'est lui qui empêche la bibliothèque d'être un
 * trompe-l'œil. Si la déduction laissait passer n'importe quoi, l'écran
 * montrerait un personnage et la vidéo en montrerait un autre.
 */

const BON = JSON.stringify({ skin: '#e8b89b', hair: 'curly', hairColor: '#6b4423', outfitColor: '#e8573f', glasses: false });

test('une réponse valide donne les six paramètres du moteur', async () => {
  const p = await deduireParametres('un ado aux cheveux bouclés châtains, en sweat rouge', async () => BON);
  assert.deepEqual(p, { skin: '#e8b89b', hair: 'curly', hairColor: '#6b4423', outfitColor: '#e8573f', glasses: false });
});

test('une coiffure inventée est REJETÉE, pas corrigée en silence', async () => {
  const p = await deduireParametres('x', async () =>
    JSON.stringify({ skin: '#e8b89b', hair: 'dreadlocks', hairColor: '#000000', outfitColor: '#ffffff', glasses: false }),
  );
  assert.equal(p, null);
});

test('une couleur qui n’est pas hexadécimale est rejetée', async () => {
  const p = await deduireParametres('x', async () =>
    JSON.stringify({ skin: 'beige', hair: 'short', hairColor: '#000000', outfitColor: '#ffffff', glasses: false }),
  );
  assert.equal(p, null);
});

test('un échec ou une réponse illisible renvoie null, jamais des valeurs inventées', async () => {
  assert.equal(await deduireParametres('x', async () => 'bonjour'), null);
  assert.equal(
    await deduireParametres('x', async () => {
      throw new Error('503');
    }),
    null,
  );
});

test('la consigne énumère les coiffures réellement dessinables', async () => {
  let consigne = '';
  const espion: Envoyer = async (corps) => {
    consigne = String((corps as { system: string }).system);
    return BON;
  };
  await deduireParametres('x', espion);
  for (const h of HAIRSTYLES) assert.ok(consigne.includes(h), `${h} absent de la consigne`);
});

test('la description est tronquée avant l’envoi', async () => {
  let envoye = '';
  await deduireParametres('a'.repeat(900), async (corps) => {
    envoye = String((corps as { messages: { content: string }[] }).messages[0]!.content);
    return BON;
  });
  assert.equal(envoye.length, 600);
});
