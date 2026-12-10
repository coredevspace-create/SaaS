import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CATEGORIES_DECOR } from './types.ts';

/**
 * Les quatre décors de départ sont écrits à QUATRE endroits :
 *   · packages/shared/src/catalog.ts, qui dit ce que le moteur sait dessiner ;
 *   · la migration, qui crée les fiches en base ;
 *   · les données d'aperçu, qui montrent l'écran sans Supabase ;
 *   · docs/images-a-fournir.md, que Yacine suit pour produire les rendus.
 *
 * Quatre listes qui doivent dire la même chose, et que rien n'oblige à rester
 * d'accord. Même raisonnement que pour les personnages (catalogue.test.ts) :
 * ce sont les écarts qu'on ne voit pas en relisant, et qu'on découvre le jour
 * où une image déposée ne trouve pas sa fiche.
 *
 * Les fichiers sont lus comme du TEXTE. Une lecture par expression régulière
 * vérifie ce qui est réellement écrit, là où un import vérifierait ce que
 * TypeScript a bien voulu en faire.
 */

const lire = (chemin: string) => readFileSync(new URL(chemin, import.meta.url), 'utf8');

const CATALOGUE = lire('../../../../packages/shared/src/catalog.ts');
const SQL = lire('../../../../supabase/migrations/20261210000003_catalogue_decors.sql');
const FIXTURES = lire('../data/fixtures.ts');
/* Symétrique de catalogue.test.ts : on ne lit que la partie II, pour que les
   douze personnages ne viennent pas se mêler aux quatre décors. */
const DOC = lire('../../../../docs/images-a-fournir.md').split('# Partie II')[1] ?? '';

/** ('salle-de-classe', 'Salle de classe', 'classroom_day', 'ecole', '…', 1) */
const enSql = [
  ...SQL.matchAll(/\(\s*'([a-z0-9-]+)',\s*'([^']+)',\s*'(\w+)',\s*'(\w+)',\s*'([^']*)',\s*(\d+)\)/g),
].map((m) => ({ slug: m[1]!, nom: m[2]!, set: m[3]!, categorie: m[4]!, legende: m[5]!, position: Number(m[6]) }));

/** decor('salle-de-classe', 'Salle de classe', 'classroom_day', 'ecole', '…', 1, …) */
const enFixtures = [
  ...FIXTURES.matchAll(/\n\s*decor\('([a-z0-9-]+)', '([^']+)', '(\w+)', '(\w+)', '([^']*)', (\d+)/g),
].map((m) => ({ slug: m[1]!, nom: m[2]!, set: m[3]!, categorie: m[4]!, legende: m[5]!, position: Number(m[6]) }));

/** | `salle-de-classe` | Salle de classe | `classroom_day` | École | **Oui** | */
const enDoc = [
  ...DOC.matchAll(/^\| `([a-z0-9-]+)` \| ([^|]+?) \| `(\w+)` \| ([^|]+?) \| ([^|]+?) \|$/gm),
].map((m) => ({ slug: m[1]!, nom: m[2]!, set: m[3]!, categorie: m[4]!, dessine: m[5]! }));

/** Les décors du moteur, dans l'ordre où le code les déclare. */
const SETS_MOTEUR = (CATALOGUE.match(/export const SETS = \[([\s\S]*?)\] as const;/)?.[1] ?? '')
  .split(',')
  .map((s) => s.trim().replace(/^'|'$/g, ''))
  .filter(Boolean);

/** Les décors que le moteur dessine : `rendered: true` dans SET_INFO. */
const DESSINES = SETS_MOTEUR.filter((s) =>
  new RegExp(`${s}:\\s*\\{[\\s\\S]*?rendered:\\s*true`).test(CATALOGUE),
);

test('la migration crée une fiche par décor du moteur', () => {
  assert.equal(enSql.length, 4);
  assert.deepEqual(enSql.map((d) => d.set).sort(), [...SETS_MOTEUR].sort());
});

test('aucune fiche n’invente un décor que le moteur ne connaît pas', () => {
  for (const d of enSql) assert.ok(SETS_MOTEUR.includes(d.set), `décor inconnu : ${d.set}`);
});

test('l’aperçu montre exactement les mêmes fiches', () => {
  assert.equal(enFixtures.length, enSql.length);
  for (const [i, f] of enFixtures.entries()) {
    const s = enSql[i]!;
    assert.deepEqual(
      { slug: f.slug, nom: f.nom, set: f.set, categorie: f.categorie, position: f.position },
      { slug: s.slug, nom: s.nom, set: s.set, categorie: s.categorie, position: s.position },
      `fiche ${i + 1} : aperçu et migration divergent`,
    );
    assert.equal(f.legende, s.legende, `légende de ${f.slug}`);
  }
});

test('le document décrit les mêmes quatre, sous les mêmes noms', () => {
  assert.equal(enDoc.length, 4);
  for (const [i, d] of enDoc.entries()) {
    const s = enSql[i]!;
    assert.equal(d.slug, s.slug);
    assert.equal(d.nom.trim(), s.nom);
    assert.equal(d.set, s.set);
  }
});

test('le document dit la vérité sur ce que le moteur dessine', () => {
  for (const d of enDoc) {
    const annonce = d.dessine.includes('Oui');
    assert.equal(
      annonce,
      DESSINES.includes(d.set),
      `${d.slug} : le document annonce « ${d.dessine.trim()} », SET_INFO dit ${DESSINES.includes(d.set)}`,
    );
  }
});

test('les catégories appartiennent aux valeurs permises', () => {
  for (const d of enSql) {
    assert.ok((CATEGORIES_DECOR as readonly string[]).includes(d.categorie), `catégorie inconnue : ${d.categorie}`);
  }
});

test('la contrainte SQL des catégories couvre exactement la liste du code', () => {
  /* Deux endroits écrivent la même énumération : le `check` de la migration
     et CATEGORIES_DECOR. Une catégorie ajoutée d'un seul côté donne soit un
     bouton qui échoue à l'enregistrement, soit une valeur en base que
     l'écran ne sait pas nommer. */
  const check = SQL.match(/category\s+text not null check \(category in \(([^)]*)\)\)/)?.[1] ?? '';
  const enBase = [...check.matchAll(/'(\w+)'/g)].map((m) => m[1]!);
  assert.deepEqual([...enBase].sort(), [...CATEGORIES_DECOR].sort());
});

test('la contrainte SQL des décors couvre exactement les SETS du moteur', () => {
  const check = SQL.match(/engine_set\s+text not null check \(engine_set in \(([^)]*)\)\)/)?.[1] ?? '';
  const enBase = [...check.matchAll(/'(\w+)'/g)].map((m) => m[1]!);
  assert.deepEqual([...enBase].sort(), [...SETS_MOTEUR].sort());
});

test('les positions sont distinctes : l’ordre d’affichage est déterminé', () => {
  const positions = enSql.map((d) => d.position);
  assert.equal(new Set(positions).size, positions.length);
});

test('le script qui produit les rendus existe, et le document donne la bonne commande', () => {
  const script = lire('../../../../packages/renderer/scripts/decor.mjs');
  assert.match(script, /renderStill/);
  // Aucun personnage : c'est la promesse de la vignette.
  assert.match(script, /characters: \[\]/);
  assert.match(DOC, /node packages\/renderer\/scripts\/decor\.mjs classroom_day/);
});
