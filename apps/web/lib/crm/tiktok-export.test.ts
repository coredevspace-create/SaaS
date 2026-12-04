import { test } from 'node:test';
import assert from 'node:assert/strict';
import { construireZip } from './export-zip-fixture.ts';
import { lireFichierExport, lireJsonExport } from './tiktok-export.ts';

const octets = (s: string) => new TextEncoder().encode(s);

/* Des données inventées : aucun compte réel n'est cité. */
const COMPTES = ['mina.raconte', 'leo.faits', 'nino.quiz', 'sarahcode'];

/** Forme la plus courante de l'export JSON. */
const exportClassique = (comptes = COMPTES) => ({
  Activity: {
    'Follower List': { FansList: [{ Date: '2026-01-01 09:00:00', UserName: 'un.abonne.a.moi' }] },
    'Following List': {
      Following: comptes.map((c, i) => ({ Date: `2026-01-0${(i % 9) + 1} 10:00:00`, UserName: c })),
    },
  },
  Profile: { 'Profile Information': { ProfileMap: { userName: 'moi' } } },
});

/* ------------------------------------------------------------------ */
/*  Les formes du fichier                                              */
/* ------------------------------------------------------------------ */

test('export classique : la liste des abonnements est lue, avec les dates', () => {
  const r = lireJsonExport(exportClassique());
  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.deepEqual(r.abonnements.map((a) => a.handle), COMPTES);
  assert.equal(r.abonnements[0]!.followedAt, '2026-01-01T10:00:00.000Z');
  assert.equal(r.lus, 4);
});

test('la liste des ABONNÉS n’est jamais prise pour celle des abonnements', () => {
  const r = lireJsonExport(exportClassique());
  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.ok(!r.abonnements.some((a) => a.handle === 'un.abonne.a.moi'), 'un abonné s’est glissé dans la liste');
});

test('autre version : « Your Activity › Following »', () => {
  const r = lireJsonExport({ 'Your Activity': { Following: { Following: [{ Date: '2026-02-03 08:30:00', UserName: '@Mina.Raconte' }] } } });
  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.deepEqual(r.abonnements.map((a) => a.handle), ['mina.raconte']);
});

test('version sans pseudo, avec le lien seul', () => {
  const r = lireJsonExport({ Following: [{ Date: 1767340800, Link: 'https://www.tiktok.com/@nino.quiz' }] });
  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.deepEqual(r.abonnements.map((a) => a.handle), ['nino.quiz']);
  assert.equal(r.abonnements[0]!.followedAt, '2026-01-02T08:00:00.000Z', 'un horodatage en secondes est lu');
});

test('clés traduites : « Abonnements »', () => {
  const r = lireJsonExport({ Activité: { Abonnements: [{ date: '2026-01-05', 'Nom d’utilisateur': 'leo.faits' }] } });
  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.deepEqual(r.abonnements.map((a) => a.handle), ['leo.faits']);
});

test('doublons dans le fichier : une seule entrée, la première', () => {
  const r = lireJsonExport({
    Following: [
      { Date: '2026-01-01 10:00:00', UserName: 'Leo.Faits' },
      { Date: '2026-06-01 10:00:00', UserName: '@leo.faits' },
      { Date: '2026-07-01 10:00:00', UserName: 'https://www.tiktok.com/@LEO.FAITS?lang=fr' },
    ],
  });
  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.equal(r.abonnements.length, 1);
  assert.equal(r.abonnements[0]!.followedAt, '2026-01-01T10:00:00.000Z', 'la date du premier est gardée');
});

test('entrées illisibles : mises de côté, le reste passe', () => {
  const r = lireJsonExport({ Following: [{ UserName: 'mina.raconte' }, { UserName: 'https://vm.tiktok.com/ZGabc/' }, { UserName: 'deux mots' }] });
  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.equal(r.abonnements.length, 1);
  assert.equal(r.illisibles.length, 2);
});

test('500 comptes passent sans encombre', () => {
  const comptes = Array.from({ length: 500 }, (_, i) => `compte.essai${i}`);
  const r = lireJsonExport(exportClassique(comptes));
  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.equal(r.abonnements.length, 500);
});

/* ------------------------------------------------------------------ */
/*  Ce qui ne va pas, et ce qu'on en dit                               */
/* ------------------------------------------------------------------ */

test('un export sans liste d’abonnements explique comment le refaire', () => {
  const r = lireJsonExport({ Profile: { 'Profile Information': { ProfileMap: { userName: 'moi' } } } });
  assert.equal(r.ok, false);
  if (r.ok) return;
  assert.match(r.raison, /Paramètres et confidentialité/);
  assert.match(r.raison, /JSON/);
});

test('un JSON qui n’a rien à voir est refusé, pas deviné', () => {
  for (const mauvais of [null, 42, 'du texte', [], {}]) {
    const r = lireJsonExport(mauvais);
    assert.equal(r.ok, false, JSON.stringify(mauvais));
  }
});

test('un fichier TXT dit d’refaire l’export en JSON', async () => {
  const r = await lireFichierExport('user_data.txt', octets('Following List:\nmina.raconte'));
  assert.equal(r.ok, false);
  if (r.ok) return;
  assert.match(r.raison, /TXT/);
  assert.match(r.raison, /JSON/);
});

test('un fichier qui n’est ni ZIP ni JSON est refusé avec la marche à suivre', async () => {
  const r = await lireFichierExport('photo.png', new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2, 3]));
  assert.equal(r.ok, false);
  if (r.ok) return;
  assert.match(r.raison, /Paramètres et confidentialité/);
});

/* ------------------------------------------------------------------ */
/*  L'archive                                                          */
/* ------------------------------------------------------------------ */

test('archive ZIP, entrée compressée (deflate)', async () => {
  const zip = construireZip([
    { nom: 'lisezmoi.txt', contenu: 'Export TikTok' },
    { nom: 'user_data_tiktok.json', contenu: JSON.stringify(exportClassique()), deflate: true },
  ]);
  const r = await lireFichierExport('TikTok_Data.zip', zip);
  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.deepEqual(r.abonnements.map((a) => a.handle), COMPTES);
});

test('archive ZIP, entrée stockée sans compression', async () => {
  const zip = construireZip([{ nom: 'user_data_tiktok.json', contenu: JSON.stringify(exportClassique()) }]);
  const r = await lireFichierExport('export.zip', zip);
  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.equal(r.abonnements.length, 4);
});

test('archive ZIP : le bon fichier est trouvé parmi plusieurs JSON', async () => {
  const zip = construireZip([
    { nom: 'Ads and data/ad_info.json', contenu: JSON.stringify({ Ads: { List: [{ UserName: 'pas.un.abonnement' }] } }), deflate: true },
    { nom: 'Comments/comments.json', contenu: JSON.stringify({ Comments: [] }), deflate: true },
    { nom: 'user_data_tiktok.json', contenu: JSON.stringify(exportClassique()), deflate: true },
  ]);
  const r = await lireFichierExport('TikTok_Data.zip', zip);
  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.deepEqual(r.abonnements.map((a) => a.handle), COMPTES);
});

test('archive ZIP ne contenant que du TXT : message dédié', async () => {
  const zip = construireZip([{ nom: 'Activity/Following List.txt', contenu: 'Date: 2026-01-01\nUsername: mina.raconte' }]);
  const r = await lireFichierExport('TikTok_Data.zip', zip);
  assert.equal(r.ok, false);
  if (r.ok) return;
  assert.match(r.raison, /TXT/);
});

test('archive abîmée : message clair, aucune exception', async () => {
  const zip = construireZip([{ nom: 'user_data_tiktok.json', contenu: '{}' }]);
  const abimee = zip.slice(0, zip.length - 30);
  const r = await lireFichierExport('TikTok_Data.zip', abimee);
  assert.equal(r.ok, false);
});

test('un gros fichier JSON hors archive est lu directement', async () => {
  const comptes = Array.from({ length: 500 }, (_, i) => `compte.essai${i}`);
  const r = await lireFichierExport('user_data_tiktok.json', octets(JSON.stringify(exportClassique(comptes))));
  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.equal(r.abonnements.length, 500);
});
