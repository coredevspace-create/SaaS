import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LARGEUR_MIN, POIDS_MAX, REGLES_DECOR, controler } from './image-regles.ts';

/** Un en-tête PNG minimal : c'est tout ce que la vérification lit. */
function png(l: number, h: number): Uint8Array {
  const b = new Uint8Array(24);
  b.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0);
  b.set([0, 0, 0, 13], 8);
  b.set([0x49, 0x48, 0x44, 0x52], 12);
  const v = new DataView(b.buffer);
  v.setUint32(16, l);
  v.setUint32(20, h);
  return b;
}

test('un portrait 3:4 de bonne taille passe', () => {
  const r = controler(png(900, 1200), 120_000);
  assert.deepEqual(r, { ok: true, format: 'png', largeur: 900, hauteur: 1200 });
});

test('une image carrée est refusée, en disant ses dimensions', () => {
  const r = controler(png(1024, 1024), 120_000);
  assert.equal(r.ok, false);
  assert.match((r as { message: string }).message, /1024×1024/);
  assert.match((r as { message: string }).message, /3:4/);
});

test('les sorties habituelles des générateurs d’images', () => {
  /* 896×1152 (7:9 ≈ 0,778) est ce que rendent beaucoup de générateurs. On
     l'ACCEPTE : l'écart au 3:4 est de 0,028, la vignette le rattrape par un
     recadrage de moins de 4 % qui ne se voit pas. Refuser obligerait à
     repasser les douze images dans un éditeur pour rien. */
  assert.equal(controler(png(896, 1152), 120_000).ok, true);
  // 1024×1365 ≈ 0,750 : exactement le bon rapport.
  assert.equal(controler(png(1024, 1365), 120_000).ok, true);
  // 1024×1024, en revanche, est à 0,25 du compte : refusé.
  assert.equal(controler(png(1024, 1024), 120_000).ok, false);
});

test('une image trop petite est refusée', () => {
  const r = controler(png(LARGEUR_MIN - 1, Math.round((LARGEUR_MIN - 1) / 0.75)), 50_000);
  assert.equal(r.ok, false);
  assert.match((r as { message: string }).message, /trop petite/);
});

test('une image trop lourde est refusée avant même d’être lue', () => {
  // Octets vides : si le poids n'était pas vérifié en premier, le message
  // parlerait de format non reconnu.
  const r = controler(new Uint8Array(0), POIDS_MAX + 1);
  assert.equal(r.ok, false);
  assert.match((r as { message: string }).message, /trop lourde/);
});

test('un fichier qui n’est pas une image est refusé', () => {
  const r = controler(new TextEncoder().encode('<svg>pas un bitmap</svg>'), 1000);
  assert.equal(r.ok, false);
  assert.match((r as { message: string }).message, /Format non reconnu/);
});

test('le format annoncé est celui des octets, pas celui du nom', () => {
  /* Un vrai WebP produit par un encodeur, pour que le test porte sur des
     octets réels et pas seulement sur des en-têtes écrits à la main. */
  const chemin = new URL('../../public/mockups/portable.webp', import.meta.url);
  const r = controler(readFileSync(chemin), 100_000);
  // Celui-ci est en paysage : refusé, mais reconnu comme WebP au passage.
  assert.equal(r.ok, false);
  assert.match((r as { message: string }).message, /646×432/);
});

/* ------------------------------------------------------------------ */
/*  Les décors : 9:16, le format de la vidéo                           */
/* ------------------------------------------------------------------ */

test('un décor 1080×1920 passe', () => {
  const r = controler(png(1080, 1920), 300_000, REGLES_DECOR);
  assert.deepEqual(r, { ok: true, format: 'png', largeur: 1080, hauteur: 1920 });
});

test('un décor au format portrait 3:4 est refusé : ce n’est pas le cadrage de la vidéo', () => {
  const r = controler(png(900, 1200), 120_000, REGLES_DECOR);
  assert.equal(r.ok, false);
  assert.match((r as { message: string }).message, /9:16/);
  assert.match((r as { message: string }).message, /900×1200/);
});

test('et l’inverse : une image 9:16 n’est pas une fiche de personnage', () => {
  const r = controler(png(1080, 1920), 300_000);
  assert.equal(r.ok, false);
  assert.match((r as { message: string }).message, /3:4/);
});

test('un décor trop petit est refusé, avec le minimum qui lui est propre', () => {
  const r = controler(png(540, 960), 80_000, REGLES_DECOR);
  assert.equal(r.ok, false);
  assert.match((r as { message: string }).message, /608 px/);
});
