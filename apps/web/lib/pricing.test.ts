import assert from 'node:assert/strict';
import { test } from 'node:test';
// `@/` ne se résout pas sous `node --experimental-strip-types` : import
// relatif, extension comprise.
import {
  CREDITS_PER_BLOCK,
  LOW_CREDITS,
  PLANS,
  SECONDS_PER_BLOCK,
  blocksFor,
  creditsFor,
  formatCredits,
  videos60For,
} from './pricing.ts';

/**
 * L'ÉCHELLE DES CRÉDITS. Ces tests disent ce qu'un client paie. Ils doivent
 * tomber si quelqu'un touche à l'échelle sans toucher à la base : la même
 * formule existe en SQL (`credits_for_project`) et les deux doivent rendre le
 * même nombre — vérifié de son côté par supabase/tests/14_credits_x100.sql.
 */

test('100 crédits = 30 s de vidéo', () => {
  assert.equal(CREDITS_PER_BLOCK, 100);
  assert.equal(SECONDS_PER_BLOCK, 30);
  assert.equal(creditsFor(30), 100);
});

test('une vidéo de 60 s coûte 200 crédits', () => {
  assert.equal(creditsFor(60), 200);
});

test('une vidéo de 120 s coûte 400 crédits', () => {
  assert.equal(creditsFor(120), 400);
});

test('toute tranche de 30 s entamée est due : 45 s coûte 200, pas 150', () => {
  // Le test qui mord. Pousser le × 100 dans le Math.ceil donnerait 150 :
  // une baisse de prix déguisée en changement d'échelle.
  assert.equal(creditsFor(45), 200);
  assert.equal(blocksFor(45), 2);
});

test('la qualité max coûte 1,5 fois plus, arrondie au bloc', () => {
  assert.equal(creditsFor(60, true), 300);
  assert.equal(creditsFor(30, true), 200, '1,5 bloc arrondi à 2 blocs');
});

test('les crédits de chaque offre sont à l’échelle, et collent aux vidéos annoncées', () => {
  for (const p of PLANS) {
    assert.equal(p.credits % CREDITS_PER_BLOCK, 0, `${p.name} : crédits hors échelle`);
    assert.equal(
      videos60For(p.credits),
      p.videos60,
      `${p.name} : ${p.credits} crédits ne font pas ${p.videos60} vidéos de 60 s`,
    );
  }
  assert.deepEqual(
    PLANS.map((p) => p.credits),
    [2000, 6000, 10000],
  );
});

test('le seuil d’alerte vaut deux vidéos de 60 s', () => {
  assert.equal(LOW_CREDITS, 400);
  assert.equal(videos60For(LOW_CREDITS), 2);
});

test('un nombre de crédits est écrit à la française', () => {
  // Espace insécable étroit (U+202F) : c'est ce qu'Intl produit en fr-FR.
  assert.equal(formatCredits(4000).replace(/ | /g, ' '), '4 000');
  assert.equal(formatCredits(200), '200');
});

test('l’équivalent concret ne promet pas une vidéo qu’on ne peut pas payer', () => {
  assert.equal(videos60For(199), 0);
  assert.equal(videos60For(200), 1);
  assert.equal(videos60For(399), 1);
});
