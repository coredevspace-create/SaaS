import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  BUDGET_IA_EUR_PAR_VIDEO_60,
  EUR_PAR_USD,
  MARGE_ALERTE_POURCENT,
  MARGE_CIBLE_POURCENT,
  PRIX_JETONS,
  PRIX_VOIX_USD_PAR_CARACTERE,
  RELEVE_LE,
  VOIX_MODELE_DEFAUT,
  coutJetonsUsd,
  coutVideoEur,
  coutVoixUsd,
  htDepuisAffiche,
  prixJetons,
} from '@storybloc/shared';
// `@/` ne se résout pas sous `node --experimental-strip-types` : import
// relatif, extension comprise.
import { PLANS, creditsFor } from './pricing.ts';

const DOC = readFileSync(new URL('../../../docs/economie-credits.md', import.meta.url), 'utf8');

/** « 0,2022 » → 0.2022. Le document est en français, le code en anglais. */
const nb = (s: string) => Number(s.replace(/ | /g, '').replace(',', '.'));

/**
 * Le groupe `i` d'une correspondance. TypeScript type les groupes en
 * `string | undefined` même quand le motif les rend obligatoires : plutôt
 * qu'un `!` par groupe, on passe par ici.
 */
const g = (m: RegExpMatchArray, i: number) => m[i] ?? '';

test('la grille de crédits tient l’objectif de marge, au pire cas', () => {
  const parVideo = coutVideoEur(60).total;
  for (const p of PLANS) {
    const videos = Math.floor(p.credits / creditsFor(60));
    const marge = (1 - (videos * parVideo) / htDepuisAffiche(p.monthly)) * 100;
    assert.ok(
      marge >= MARGE_CIBLE_POURCENT,
      `${p.name} : ${marge.toFixed(1)} % de marge, objectif ${MARGE_CIBLE_POURCENT} %`,
    );
  }
});

test('la qualité max ne mange pas la marge', () => {
  // Elle coûte 1,5 fois plus de crédits et une IA deux fois plus chère : si
  // le rapport se dégradait, c'est ici qu'on le verrait.
  for (const p of PLANS) {
    const videos = Math.floor(p.credits / creditsFor(60, true));
    const marge = (1 - (videos * coutVideoEur(60, true).total) / htDepuisAffiche(p.monthly)) * 100;
    assert.ok(marge >= MARGE_CIBLE_POURCENT, `${p.name} en qualité max : ${marge.toFixed(1)} %`);
  }
});

test('le coût est proportionnel à la durée : un crédit achète toujours la même chose', () => {
  const unite = coutVideoEur(30).total / creditsFor(30);
  for (const s of [60, 90, 120]) {
    assert.ok(Math.abs(coutVideoEur(s).total / creditsFor(s) - unite) < 1e-9, `${s} s`);
  }
});

test('le tableau des coûts du document dit la même chose que le code', () => {
  // | 60 s | 200 | 0,0268 € | 0,0754 € | 0,1000 € | **0,2022 €** |
  const lignes = [...DOC.matchAll(/^\| (\d+) s \| (\d+) \| ([\d,]+) € \| ([\d,]+) € \| ([\d,]+) € \| \*\*([\d,]+) €\*\* \|$/gm)];
  assert.equal(lignes.length, 4, 'les quatre durées sont dans le document');
  for (const ligne of lignes) {
    const s = Number(g(ligne, 1));
    const c = coutVideoEur(s);
    assert.equal(Number(g(ligne, 2)), creditsFor(s), `crédits de ${s} s`);
    assert.equal(nb(g(ligne, 3)), Number(c.rendu.toFixed(4)), `rendu de ${s} s`);
    assert.equal(nb(g(ligne, 4)), Number(c.voix.toFixed(4)), `voix de ${s} s`);
    assert.equal(nb(g(ligne, 5)), Number(c.ia.toFixed(4)), `IA de ${s} s`);
    assert.equal(nb(g(ligne, 6)), Number(c.total.toFixed(4)), `total de ${s} s`);
  }
});

test('le tableau des marges du document dit la même chose que le code', () => {
  // | Starter | 17,99 € | 2 000 | 10 | 2,02 € | **88,8 %** |
  const lignes = [...DOC.matchAll(/^\| (Starter|Créateur|Pro) \| ([\d,]+) € \| ([\d  ]+) \| (\d+) \| ([\d,]+) € \| \*\*([\d,]+) %\*\* \|$/gm)];
  assert.equal(lignes.length, PLANS.length, 'une ligne par offre vendue');
  for (const ligne of lignes) {
    const nom = g(ligne, 1);
    const p = PLANS.find((x) => x.name === nom);
    assert.ok(p, `offre ${nom} inconnue du code`);
    assert.equal(nb(g(ligne, 2)), p.monthly, `prix de ${nom}`);
    assert.equal(nb(g(ligne, 3)), p.credits, `crédits de ${nom}`);
    const n = Math.floor(p.credits / creditsFor(60));
    assert.equal(Number(g(ligne, 4)), n, `vidéos de ${nom}`);
    const c = n * coutVideoEur(60).total;
    assert.equal(nb(g(ligne, 5)), Number(c.toFixed(2)), `coût de ${nom}`);
    assert.equal(nb(g(ligne, 6)), Number(((1 - c / htDepuisAffiche(p.monthly)) * 100).toFixed(1)), `marge de ${nom}`);
  }
});

test('le document cite la date du relevé et les deux seuils de marge', () => {
  const [a, m, j] = RELEVE_LE.split('-');
  assert.ok(DOC.includes(`${j}/${m}/${a}`), `la date du relevé (${j}/${m}/${a}) est dans le document`);
  assert.ok(DOC.includes(`${MARGE_CIBLE_POURCENT} %`), 'l’objectif de marge est cité');
  assert.ok(DOC.includes(`sous ${MARGE_ALERTE_POURCENT} %`), 'le seuil d’alerte est cité');
});

test('le prix des jetons du document est celui du code', () => {
  // | `gpt-6.2-sol` | écriture (intrigue, script) | 2 $ | 10 $ | 0,10 $ |
  const lignes = [...DOC.matchAll(/^\| `([a-z0-9.-]+)` \|[^|]*\| ([\d,]+) \$ \| ([\d,]+) \$ \| ([\d,]+) \$ \|$/gm)];
  assert.equal(lignes.length, Object.keys(PRIX_JETONS).length, 'un modèle du code par ligne du document');
  for (const ligne of lignes) {
    const modele = g(ligne, 1);
    const p = prixJetons(modele);
    assert.ok(p, `modèle ${modele} absent du relevé`);
    assert.equal(nb(g(ligne, 2)), p.in, `entrée de ${modele}`);
    assert.equal(nb(g(ligne, 3)), p.out, `sortie de ${modele}`);
    assert.equal(nb(g(ligne, 4)), p.cacheRead, `cache de ${modele}`);
  }
});

test('un modèle hors relevé ne coûte rien plutôt qu’un prix inventé', () => {
  assert.equal(prixJetons('modele-qui-nexiste-pas'), null);
  assert.equal(coutJetonsUsd('modele-qui-nexiste-pas', { input_tokens: 1e6, output_tokens: 1e6 }), null);
  assert.equal(coutVoixUsd('voix-inconnue', 1000), null);
});

test('un identifiant daté retombe sur le prix de son alias', () => {
  assert.deepEqual(prixJetons('gpt-6.2-sol-2026-11-04'), PRIX_JETONS['gpt-6.2-sol']);
});

test('le coût d’un appel suit les quatre compteurs de jetons', () => {
  const usd = coutJetonsUsd('claude-sonnet-5-5', {
    input_tokens: 1e6,
    output_tokens: 1e6,
    cache_read_input_tokens: 1e6,
    cache_creation_input_tokens: 1e6,
  });
  // 2 (entrée) + 10 (sortie) + 0,10 (cache lu) + 2 × 1,25 (cache écrit)
  assert.equal(usd, 2 + 10 + 0.1 + 2.5);
});

test('la voix est facturée au prix publié, pas au double', () => {
  // Le garde-fou du 10/12/2026 : le worker facturait 0,000165 $, soit 2,06
  // fois le prix de la page ElevenLabs. Si quelqu'un le remet, ce test tombe.
  assert.equal(PRIX_VOIX_USD_PAR_CARACTERE[VOIX_MODELE_DEFAUT], 0.00008);
  assert.equal(coutVoixUsd(VOIX_MODELE_DEFAUT, 1000), 0.08);
});

test('le budget IA laisse de la marge avant que la grille ne cède', () => {
  const pire = PLANS.reduce((a, b) => (a.credits / a.monthly > b.credits / b.monthly ? a : b));
  const videos = Math.floor(pire.credits / creditsFor(60));
  const fixe = coutVideoEur(60).rendu + coutVideoEur(60).voix;
  const plafond = (htDepuisAffiche(pire.monthly) * (1 - MARGE_CIBLE_POURCENT / 100)) / videos - fixe;
  assert.ok(plafond > BUDGET_IA_EUR_PAR_VIDEO_60 * 3, `plafond ${plafond.toFixed(3)} € contre un budget de ${BUDGET_IA_EUR_PAR_VIDEO_60} €`);
  assert.ok(DOC.includes(`${plafond.toFixed(3).replace('.', ',')} €`), 'le plafond de l’offre la plus exposée est écrit dans le document');
});

test('le taux de change est le même partout', () => {
  assert.equal(EUR_PAR_USD, 0.92);
  // Et il est bien appliqué : la voix de 60 s est un prix en euros.
  const attendu = (coutVoixUsd(VOIX_MODELE_DEFAUT, 60 * (134 / 7.85)) ?? 0) * EUR_PAR_USD;
  assert.ok(Math.abs(coutVideoEur(60).voix - attendu) < 1e-12);
});
