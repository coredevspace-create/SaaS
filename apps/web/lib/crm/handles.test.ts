import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CAS_NORMALISATION } from './handles.cases.ts';
import { dedoublonner, normaliserHandle } from './handles.ts';

/** Ce que CHAQUE entrée de référence doit donner. null = pas un pseudo. */
const ATTENDU: Record<string, string | null> = {
  'mina.raconte': 'mina.raconte',
  'Mina.Raconte': 'mina.raconte',
  'MINA.RACONTE': 'mina.raconte',
  '@mina.raconte': 'mina.raconte',
  '@@mina.raconte': 'mina.raconte',
  '  @Mina.Raconte  ': 'mina.raconte',
  'https://www.tiktok.com/@mina.raconte': 'mina.raconte',
  'https://www.tiktok.com/@mina.raconte/': 'mina.raconte',
  'https://www.tiktok.com/@mina.raconte?lang=fr': 'mina.raconte',
  'https://www.tiktok.com/@mina.raconte?lang=fr&is_from_webapp=1': 'mina.raconte',
  'https://www.tiktok.com/@mina.raconte#section': 'mina.raconte',
  'www.tiktok.com/@Mina.Raconte': 'mina.raconte',
  'tiktok.com/@mina.raconte': 'mina.raconte',
  'https://m.tiktok.com/@mina.raconte': 'mina.raconte',
  'https://www.tiktok.com/@mina.raconte/video/7231338487075638570': 'mina.raconte',
  nom_avec_underscore: 'nom_avec_underscore',
  a: 'a',
  '012345678901234567890123': '012345678901234567890123',
  // Le pseudo n'est pas dans un lien court : le chercher demanderait une
  // requête vers TikTok, que ni l'import ni le bouton n'ont le droit de faire.
  'https://vm.tiktok.com/ZGabc123/': null,
  'https://www.instagram.com/mina': null,
  'pseudo-avec-tiret': null,
  'deux mots': null,
  accentué: null,
  '': null,
  '   ': null,
  '@': null,
  'https://www.tiktok.com/@': null,
  'https://www.tiktok.com/discover': null,
  'MINA@EXEMPLE.FR': null,
};

test('chaque entrée de référence donne le pseudo attendu, ou rien', () => {
  for (const entree of CAS_NORMALISATION) {
    assert.ok(entree in ATTENDU, `cas sans attendu : « ${entree} »`);
    assert.equal(normaliserHandle(entree), ATTENDU[entree], `« ${entree} »`);
  }
  assert.equal(Object.keys(ATTENDU).length, CAS_NORMALISATION.length, 'un attendu sans cas correspondant');
});

test('un pseudo de 25 caractères est refusé, 24 passent', () => {
  assert.equal(normaliserHandle('a'.repeat(24)), 'a'.repeat(24));
  assert.equal(normaliserHandle('a'.repeat(25)), null);
});

test('null et undefined ne font pas tomber la fonction', () => {
  assert.equal(normaliserHandle(null), null);
  assert.equal(normaliserHandle(undefined), null);
});

test('le dédoublonnage garde le premier et met l’illisible de côté', () => {
  const entrees = [
    { p: 'Leo.Faits', d: 'premier' },
    { p: '@leo.faits', d: 'deuxième' },
    { p: 'https://www.tiktok.com/@LEO.FAITS?lang=fr', d: 'troisième' },
    { p: 'nino.quiz', d: 'autre' },
    { p: 'deux mots', d: 'illisible' },
  ];
  const { retenus, illisibles } = dedoublonner(entrees, (e) => e.p);
  assert.deepEqual(retenus.map((r) => r.handle), ['leo.faits', 'nino.quiz']);
  assert.equal(retenus[0]!.entree.d, 'premier', 'le premier de la liste garde sa place');
  assert.equal(illisibles.length, 1);
});
