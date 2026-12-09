import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dimensions } from './dimensions.ts';

/* Les en-têtes sont fabriqués à la main : c'est exactement ce que la fonction
   lit, et ça évite de committer des images binaires pour tester deux nombres. */

function faireP(l: number, h: number): Uint8Array {
  const b = new Uint8Array(24);
  b.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0);
  b.set([0, 0, 0, 13], 8);
  b.set([0x49, 0x48, 0x44, 0x52], 12); // IHDR
  new DataView(b.buffer).setUint32(16, l);
  new DataView(b.buffer).setUint32(20, h);
  return b;
}

function faireJ(l: number, h: number): Uint8Array {
  // SOI, un segment APP0 quelconque, puis SOF0.
  const b = new Uint8Array(2 + 4 + 2 + 11);
  let i = 0;
  b[i++] = 0xff; b[i++] = 0xd8;
  b[i++] = 0xff; b[i++] = 0xe0; b[i++] = 0x00; b[i++] = 0x04; // APP0, longueur 4 (2 d'en-tête + 2)
  b[i++] = 0x00; b[i++] = 0x00;
  b[i++] = 0xff; b[i++] = 0xc0; b[i++] = 0x00; b[i++] = 0x11; // SOF0, longueur 17
  b[i++] = 0x08; // précision
  b[i++] = (h >> 8) & 0xff; b[i++] = h & 0xff;
  b[i++] = (l >> 8) & 0xff; b[i++] = l & 0xff;
  return b;
}

function faireWX(l: number, h: number): Uint8Array {
  const b = new Uint8Array(30);
  b.set([...'RIFF'].map((c) => c.charCodeAt(0)), 0);
  b.set([...'WEBP'].map((c) => c.charCodeAt(0)), 8);
  b.set([...'VP8X'].map((c) => c.charCodeAt(0)), 12);
  const L = l - 1, H = h - 1;
  b[24] = L & 0xff; b[25] = (L >> 8) & 0xff; b[26] = (L >> 16) & 0xff;
  b[27] = H & 0xff; b[28] = (H >> 8) & 0xff; b[29] = (H >> 16) & 0xff;
  return b;
}

test('PNG', () => {
  assert.deepEqual(dimensions(faireP(900, 1200)), { largeur: 900, hauteur: 1200, format: 'png' });
});

test('JPEG, en sautant un segment avant la trame', () => {
  assert.deepEqual(dimensions(faireJ(900, 1200)), { largeur: 900, hauteur: 1200, format: 'jpeg' });
});

test('WebP étendu', () => {
  assert.deepEqual(dimensions(faireWX(900, 1200)), { largeur: 900, hauteur: 1200, format: 'webp' });
});

test('un fichier qui n’est pas une image rend null', () => {
  assert.equal(dimensions(new TextEncoder().encode('Bonjour, je ne suis pas une image du tout.')), null);
  assert.equal(dimensions(new Uint8Array(0)), null);
  // Un PNG tronqué : la signature est là, l'en-tête non.
  assert.equal(dimensions(faireP(900, 1200).subarray(0, 15)), null);
});

test('le rapport 3:4 se calcule sur ce qui est lu', () => {
  const d = dimensions(faireP(900, 1200))!;
  assert.equal(d.largeur / d.hauteur, 0.75);
});
