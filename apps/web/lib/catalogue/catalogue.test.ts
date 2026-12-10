import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { AGES, GENRES } from './types.ts';

/**
 * Les douze personnages de départ sont écrits à TROIS endroits :
 *   · la migration, qui les insère en base ;
 *   · les données d'aperçu, qui montrent l'écran sans Supabase ;
 *   · docs/images-a-fournir.md, que Yacine suit pour produire les images.
 *
 * Trois listes qui doivent dire la même chose, et que rien n'oblige à rester
 * d'accord. C'est exactement le genre d'écart qu'on ne voit pas en relisant,
 * et qu'on découvre quand une image déposée ne trouve pas sa fiche.
 *
 * Les trois fichiers sont lus comme du TEXTE : les données d'aperçu importent
 * un JSON que le lanceur de tests ne sait pas charger, et le document est du
 * markdown. Une lecture par expression régulière est ici plus fidèle qu'un
 * import, parce qu'elle vérifie ce qui est réellement écrit dans le fichier.
 */

const lire = (chemin: string) => readFileSync(new URL(chemin, import.meta.url), 'utf8');

const SQL = lire('../../../../supabase/migrations/20261209000004_catalogue_depart.sql');
const FIXTURES = lire('../data/fixtures.ts');
/* Le document couvre maintenant DEUX bibliothèques. Les tableaux des décors
   ont exactement la même forme markdown que ceux des personnages : sans cette
   coupe, « salle-de-classe » comptait pour un treizième personnage. On ne lit
   donc que la partie I. */
const DOC = lire('../../../../docs/images-a-fournir.md').split('# Partie II')[0]!;

/** ('ado-fille-01', 'Léa', 'fille', 'ado', '{…}', 1) */
const enSql = [...SQL.matchAll(/\(\s*'([a-z0-9-]+)',\s*'([^']+)',\s*'(\w+)',\s*'(\w+)',\s*'(\{[^']*\})',\s*(\d+)\)/g)].map((m) => ({
  slug: m[1]!,
  nom: m[2]!,
  genre: m[3]!,
  age: m[4]!,
  style: JSON.parse(m[5]!) as Record<string, unknown>,
  position: Number(m[6]),
}));

/** modele('ado-fille-01', 'Léa', 'fille', 'ado', { … }, 1) */
const enFixtures = [...FIXTURES.matchAll(/modele\('([a-z0-9-]+)',\s*'([^']+)',\s*'(\w+)',\s*'(\w+)',\s*(\{[^}]*\}),\s*(\d+)\)/g)].map((m) => ({
  slug: m[1]!,
  nom: m[2]!,
  genre: m[3]!,
  age: m[4]!,
  style: JSON.parse(m[5]!.replace(/(\w+):/g, '"$1":').replace(/'/g, '"')) as Record<string, unknown>,
  position: Number(m[6]),
}));

/** | `ado-fille-01` | Léa | Fille | Ado | … | */
const enDoc = [...DOC.matchAll(/^\| `([a-z0-9-]+)` \| ([^|]+?) \|/gm)].map((m) => ({ slug: m[1]!, nom: m[2]!.trim() }));

test('la migration insère bien douze personnages', () => {
  assert.equal(enSql.length, 12);
});

test('l’aperçu montre exactement les mêmes', () => {
  assert.equal(enFixtures.length, 12, 'les données d’aperçu n’ont pas douze modèles');
  assert.deepEqual(
    enFixtures.map((m) => ({ slug: m.slug, nom: m.nom, genre: m.genre, age: m.age, position: m.position })),
    enSql.map((m) => ({ slug: m.slug, nom: m.nom, genre: m.genre, age: m.age, position: m.position })),
  );
});

test('les réglages du moteur sont identiques des deux côtés', () => {
  for (const [i, m] of enSql.entries()) {
    assert.deepEqual(enFixtures[i]!.style, m.style, `réglages différents pour ${m.slug}`);
  }
});

test('le document décrit les mêmes douze, sous les mêmes noms', () => {
  /* Le document contient deux tableaux par identifiant (la liste, puis les
     descriptions à coller) : on compare les ensembles, pas les longueurs. */
  const slugsDoc = [...new Set(enDoc.map((d) => d.slug))].sort();
  assert.deepEqual(slugsDoc, enSql.map((m) => m.slug).sort());
  /* Le deuxième tableau rejoue les mêmes identifiants avec les descriptions
     anglaises : on garde la PREMIÈRE occurrence, celle de la liste. */
  const nomsDoc = new Map<string, string>();
  for (const d of enDoc) if (!nomsDoc.has(d.slug)) nomsDoc.set(d.slug, d.nom);
  for (const m of enSql) {
    assert.equal(nomsDoc.get(m.slug), m.nom, `nom différent dans le document pour ${m.slug}`);
  }
});

test('le document donne une description à coller pour chacun', () => {
  for (const m of enSql) {
    const ligne = new RegExp(`^\\| \`${m.slug}\` \\| a[n]? [^|]{10,} \\|$`, 'm');
    assert.match(DOC, ligne, `pas de description à coller pour ${m.slug}`);
  }
});

test('genres et âges appartiennent aux valeurs permises', () => {
  for (const m of enSql) {
    assert.ok((GENRES as readonly string[]).includes(m.genre), `genre inconnu : ${m.genre}`);
    assert.ok((AGES as readonly string[]).includes(m.age), `âge inconnu : ${m.age}`);
  }
});

test('les réglages sont complets et bien formés', () => {
  const hex = /^#[0-9a-f]{6}$/i;
  for (const m of enSql) {
    assert.match(String(m.style.skin), hex, `${m.slug} : peau`);
    assert.match(String(m.style.hairColor), hex, `${m.slug} : cheveux`);
    assert.match(String(m.style.outfitColor), hex, `${m.slug} : haut`);
    assert.ok(['short', 'bob', 'ponytail', 'buzz', 'curly'].includes(String(m.style.hair)), `${m.slug} : coiffure`);
    assert.equal(typeof m.style.glasses, 'boolean', `${m.slug} : lunettes`);
  }
});

test('les douze ne se ressemblent pas tous', () => {
  /* Une bibliothèque de douze personnes identiques est une bibliothèque de
     un. On vérifie qu'il y a de la variété là où elle se voit : la peau, la
     coiffure et la couleur du haut. */
  const peaux = new Set(enSql.map((m) => m.style.skin));
  const coiffures = new Set(enSql.map((m) => m.style.hair));
  const hauts = new Set(enSql.map((m) => m.style.outfitColor));
  assert.ok(peaux.size >= 3, `seulement ${peaux.size} teintes de peau`);
  assert.ok(coiffures.size >= 4, `seulement ${coiffures.size} coiffures`);
  assert.equal(hauts.size, 12, 'deux personnages portent la même couleur de haut');
});

test('le prompt du document est bien celui du code', () => {
  /* Si le style maître change dans le code sans changer dans le document,
     les images produites n'appartiennent plus au même monde que le reste. */
  const style = lire('../characters/style.ts');
  for (const phrase of [
    'Character reference sheet for a 3D animated short.',
    'Plain flat light grey background (#f2f2f4), no scenery, no props, no floor line, no shadow cast on the background.',
    'Style: friendly stylised 3D cartoon render, smooth matte surfaces, simple rounded block-like shapes, slightly oversized head, simplified hands, flat saturated colours, clean silhouette, no texture detail, no fabric weave, no skin pores.',
  ]) {
    assert.ok(style.includes(phrase), `absente du code : ${phrase.slice(0, 40)}…`);
    assert.ok(DOC.includes(phrase), `absente du document : ${phrase.slice(0, 40)}…`);
  }
});
