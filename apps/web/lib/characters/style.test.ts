import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HAIRSTYLES } from '@storybloc/shared';
import { DESCRIPTION_MIN, OPTIONS, RATIO_FICHE, STYLE_VERSION, descriptionDepuisOptions, promptPersonnage, promptRetouche } from './style.ts';

/**
 * Ce qu'on protège ici : l'UNITÉ de la bibliothèque. Si la description d'un
 * utilisateur pouvait emporter le cadrage ou le style, deux fiches n'auraient
 * plus rien à voir — et c'est tout l'intérêt d'une bibliothèque qui tombe.
 */

test('la description de l’utilisateur est encadrée, et le style a le dernier mot', () => {
  const p = promptPersonnage('un ado en sweat rouge');
  assert.ok(p.includes('un ado en sweat rouge'));
  // Le socle est AVANT, le rendu APRÈS : la description ne termine jamais le prompt.
  assert.ok(p.indexOf('front view') < p.indexOf('un ado en sweat rouge'));
  assert.ok(p.indexOf('un ado en sweat rouge') < p.indexOf('stylised 3D cartoon'));
});

test('une description trop longue est tronquée, pas refusée', () => {
  const p = promptPersonnage('a'.repeat(900));
  assert.ok(p.includes('a'.repeat(600)));
  assert.ok(!p.includes('a'.repeat(601)));
});

test('une retouche redonne le cadrage ET l’instruction', () => {
  const p = promptRetouche('un ado en sweat rouge', 'mets-lui une casquette bleue');
  assert.ok(p.includes('mets-lui une casquette bleue'));
  assert.ok(p.includes('un ado en sweat rouge'));
  assert.ok(p.includes('front view'));
  assert.match(p, /Keep everything else identical/);
});

test('le prompt interdit explicitement texte, logo et vues multiples', () => {
  for (const interdit of ['No text', 'no logo', 'no multiple views']) {
    assert.ok(promptPersonnage('x').includes(interdit), interdit);
  }
});

test('les options écrivent une phrase française lisible', () => {
  assert.equal(descriptionDepuisOptions({}), 'un personnage');
  assert.equal(descriptionDepuisOptions({ age: 'ado' }), 'un ado');
  assert.equal(
    descriptionDepuisOptions({ age: 'ado', silhouette: 'mince', tenue: 'sport' }),
    'un ado, mince, en tenue de sport',
  );
  // Une option inconnue est ignorée, elle ne casse pas la phrase.
  assert.equal(descriptionDepuisOptions({ age: 'inexistant' }), 'un personnage');
});

test('toute phrase produite par les options passe le minimum du formulaire', () => {
  for (const a of OPTIONS.age) {
    const d = descriptionDepuisOptions({ age: a.id });
    assert.ok(d.length >= DESCRIPTION_MIN, `« ${d} » est trop court pour le champ description`);
  }
});

test('la version du style et le ratio sont ceux écrits en base', () => {
  assert.equal(typeof STYLE_VERSION, 'number');
  assert.ok(STYLE_VERSION >= 1);
  assert.equal(RATIO_FICHE, '3:4');
});

test('aucune option ne promet une coiffure que le moteur ne sait pas dessiner', () => {
  /* Garde-fou indirect : les options parlent d'âge, de silhouette et de
     tenue, jamais de coiffure — parce que la coiffure, elle, est un
     ensemble FERMÉ côté moteur. Si quelqu'un ajoute « coiffure » aux
     options un jour, ce test le forcera à la mapper sur HAIRSTYLES. */
  assert.deepEqual(Object.keys(OPTIONS), ['age', 'silhouette', 'tenue']);
  assert.ok(HAIRSTYLES.length > 0);
});
