import { test } from 'node:test';
import assert from 'node:assert/strict';
import { moderer } from './moderation.ts';
import type { Envoyer } from './anthropic.ts';

const ACCEPTE: Envoyer = async () => JSON.stringify({ verdict: 'allowed', categories: [], reason: '' });
const REFUSE: Envoyer = async () =>
  JSON.stringify({
    verdict: 'refused',
    categories: ['personne_reelle'],
    reason: 'Ta description vise une personne réelle. Décris un personnage inventé.',
  });

test('une description banale passe', async () => {
  const v = await moderer('un ado aux cheveux bouclés, en sweat rouge', 'character', ACCEPTE);
  assert.equal(v.ok, true);
});

test('un refus remonte SA raison, pas une phrase générique', async () => {
  const v = await moderer('le personnage doit ressembler à un président connu', 'character', REFUSE);
  assert.equal(v.ok, false);
  assert.equal(v.ok === false && v.refuse, true);
  assert.match(v.ok === false ? v.message : '', /personne réelle/);
  assert.deepEqual(v.ok === false ? v.categories : [], ['personne_reelle']);
});

/* Les trois tests suivants sont LE point du module : échouer fermé.
   Un filtre qui laisse passer quand il tombe en panne n'est pas un filtre. */

test('une réponse illisible REFUSE la génération', async () => {
  const v = await moderer('x', 'character', async () => 'je ne sais pas trop');
  assert.equal(v.ok, false);
  // Ce n'est pas un refus de contenu : l'utilisateur n'a rien fait de mal.
  assert.equal(v.ok === false && v.refuse, false);
});

test('une panne de l’API REFUSE la génération', async () => {
  const v = await moderer('x', 'character', async () => {
    throw new Error('503');
  });
  assert.equal(v.ok, false);
  assert.equal(v.ok === false && v.refuse, false);
});

test('un verdict hors schéma REFUSE la génération', async () => {
  const v = await moderer('x', 'character', async () => JSON.stringify({ verdict: 'peut-être' }));
  assert.equal(v.ok, false);
});

test('un refus sans raison reçoit quand même une phrase utile', async () => {
  const v = await moderer('x', 'character', async () =>
    JSON.stringify({ verdict: 'refused', categories: ['marque'], reason: '   ' }),
  );
  assert.equal(v.ok, false);
  assert.ok((v.ok === false ? v.message : '').length > 20);
});

test('la consigne change selon la surface, les règles non', async () => {
  const vues: string[] = [];
  const espion: Envoyer = async (corps) => {
    vues.push(String((corps as { system: string }).system));
    return JSON.stringify({ verdict: 'allowed', categories: [], reason: '' });
  };
  await moderer('x', 'character', espion);
  await moderer('x', 'background', espion);
  assert.match(vues[0]!, /PERSONNAGE/);
  assert.match(vues[1]!, /DÉCOR/);
  // Les règles communes sont présentes dans les deux.
  for (const v of vues) assert.match(v, /filtre de contenu/);
});
