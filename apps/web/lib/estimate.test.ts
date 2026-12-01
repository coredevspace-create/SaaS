import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { readRenderConfig } from '@storybloc/shared';
import { estimateRender, MIN_SAMPLES } from './estimate.ts';

const local = readRenderConfig({ RENDER_MODE: 'local', RENDER_CONCURRENCY: '4' });
const lambda = readRenderConfig({ RENDER_MODE: 'lambda', RENDER_CONCURRENCY: '20' });

test('en local, 60 s de vidéo dépassent 10 minutes', () => {
  // Le worker rend avec renderMedia sur une seule machine : annoncer « 2 min »
  // comme le ferait un modèle Lambda serait faux d'un facteur six.
  const e = estimateRender(60, null, local);
  assert.equal(e.mode, 'local');
  assert.equal(e.source, 'modelled');
  assert.ok(e.lowS > 600, `borne basse ${Math.round(e.lowS)} s, attendue > 600 s`);
  assert.ok(e.highS >= e.lowS);
});

test('la concurrence locale ne divise pas le temps', () => {
  // Mesuré au banc : concurrence 4 PLUS LENTE que concurrence 1, SwiftShader
  // saturant déjà les cœurs. Un modèle qui diviserait par la concurrence
  // mentirait dans le sens le plus dangereux.
  const c4 = estimateRender(60, null, readRenderConfig({ RENDER_MODE: 'local', RENDER_CONCURRENCY: '4' }));
  const c16 = estimateRender(60, null, readRenderConfig({ RENDER_MODE: 'local', RENDER_CONCURRENCY: '16' }));
  assert.equal(c4.lowS, c16.lowS);
});

test('le mode lambda donne une estimation bien plus courte', () => {
  const l = estimateRender(60, null, lambda);
  const loc = estimateRender(60, null, local);
  assert.equal(l.mode, 'lambda');
  assert.ok(l.lowS < loc.lowS / 4, 'Lambda doit être au moins quatre fois plus rapide');
});

test('readRenderConfig retombe sur local par défaut', () => {
  const c = readRenderConfig({});
  assert.equal(c.mode, 'local');
  assert.equal(c.concurrency, 4);
  // Une valeur absurde ne doit pas produire une estimation absurde.
  assert.equal(readRenderConfig({ RENDER_CONCURRENCY: '0' }).concurrency, 4);
  assert.equal(readRenderConfig({ RENDER_CONCURRENCY: 'abc' }).concurrency, 4);
});

test('les mesures réelles prennent le pas sur le modèle', () => {
  const stats = { p50: 3.2, p90: 5.1, n: 42 };
  const e = estimateRender(60, stats, local);
  assert.equal(e.source, 'measured');
  assert.equal(Math.round(e.lowS), 192);
  assert.equal(Math.round(e.highS), 306);
});

test('un historique trop court garde le modèle', () => {
  const e = estimateRender(60, { p50: 3.2, p90: 5.1, n: MIN_SAMPLES - 1 }, local);
  assert.equal(e.source, 'modelled');
  // Et un agrégat vide ne doit pas produire « 0 s ».
  assert.equal(estimateRender(60, { p50: 0, p90: 0, n: 0 }, local).source, 'modelled');
});

test('deux bornes identiques ne s’affichent qu’une fois', () => {
  const e = estimateRender(60, { p50: 2, p90: 2, n: 10 }, local);
  assert.ok(!e.label.includes(' à '), `libellé « ${e.label} » ne doit pas se répéter`);
});
