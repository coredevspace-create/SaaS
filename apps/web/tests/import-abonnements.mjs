/**
 * Import du fichier d'export TikTok, de bout en bout dans l'interface.
 *
 *   node tests/import-abonnements.mjs [base-url]
 *
 * Les fichiers d'essai sont FABRIQUÉS ici (données inventées) : aucun export
 * réel, aucun pseudo réel ne traîne dans le dépôt. Le .zip est une archive
 * valide, écrite octet par octet par export-zip-fixture.
 *
 * Captures : écran de sélection et récapitulatif, en 390 px.
 */
import { createRequire } from 'node:module';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');
const { construireZip } = await import('../lib/crm/export-zip-fixture.ts');

const base = process.argv[2] ?? 'http://localhost:3100';
const dossier = mkdtempSync(join(tmpdir(), 'export-essai-'));
let failed = 0;
const check = (ok, label) => {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${label}`);
  if (!ok) failed++;
};

/* ------------------------------------------------------------------ */
/*  Les fichiers d'essai                                              */
/* ------------------------------------------------------------------ */

/** Un export inventé, à la forme de ceux de TikTok (version anglaise). */
const exportJson = (pseudos) => ({
  Profile: { 'Profile Information': { ProfileMap: { userName: 'moi' } } },
  Activity: {
    'Following List': {
      Following: pseudos.map((p, i) => ({
        UserName: p,
        Date: `2026-0${(i % 9) + 1}-1${i % 9} 10:2${i % 9}:00`,
      })),
    },
    'Follower List': { FansList: [{ UserName: 'un.abonne.a.moi', Date: '2026-01-01 00:00:00' }] },
    'Video Browsing History': { VideoList: [{ Link: 'https://www.tiktok.com/@auteur.du.fil/video/1' }] },
  },
});

const PETIT = ['anais.explique', 'yanis.3d', 'compte.essai1', 'compte.essai2', 'mina.raconte'];
const CINQ_CENTS = Array.from({ length: 500 }, (_, i) => `essai.nombreux${i}`);

const ecrire = (nom, data) => {
  const chemin = join(dossier, nom);
  writeFileSync(chemin, data);
  return chemin;
};

const fichiers = {
  zip: ecrire(
    'TikTok_Data_1234.zip',
    construireZip([
      { nom: 'Ads and data/Ad Interests.txt', contenu: 'rien d’utile' },
      { nom: 'user_data_tiktok.json', contenu: JSON.stringify(exportJson(PETIT)), deflate: true },
    ]),
  ),
  json: ecrire('user_data_tiktok.json', JSON.stringify(exportJson(PETIT), null, 2)),
  nombreux: ecrire('export_500.json', JSON.stringify(exportJson(CINQ_CENTS))),
  txt: ecrire('user_data_tiktok.txt', 'Following List:\nUsername: quelquun\nDate: 2026-01-01\n'),
  sansListe: ecrire('sans_liste.json', JSON.stringify({ Profile: { 'Profile Information': { ProfileMap: { userName: 'moi' } } } })),
};

/* ------------------------------------------------------------------ */

const navigateur = await chromium.launch();
const ctx = await navigateur.newContext({ ...devices['Pixel 7'], locale: 'fr-FR', reducedMotion: 'reduce' });
const p = await ctx.newPage();

/** Dépose un fichier et attend soit l'écran de sélection, soit l'erreur. */
async function deposer(chemin) {
  await p.goto(`${base}/admin/prospection/importer`);
  await p.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {});
  await p.setInputFiles('input[type=file]', chemin);
  await Promise.race([
    p.waitForSelector('text=comptes trouvés', { timeout: 20000 }),
    p.waitForSelector('[role=alert]', { timeout: 20000 }),
  ]).catch(() => {});
  await p.waitForTimeout(300);
  return (await p.textContent('body')) ?? '';
}

const taille = (s) => s.match(/\d+ comptes? trouvés?[^.]*\./)?.[0] ?? '(pas de résumé)';

/* ---------------- le .zip ---------------- */
{
  const texte = await deposer(fichiers.zip);
  check(/5 comptes trouvés/.test(texte), `.zip : les 5 abonnements sont lus — ${taille(texte)}`);
  check(!texte.includes('un.abonne.a.moi'), '.zip : mes abonnés ne sont pas confondus avec mes abonnements');
  check(!texte.includes('auteur.du.fil'), '.zip : l’historique de visionnage est ignoré');
  check(/2026/.test(texte), '.zip : la date d’abonnement du fichier est reprise');

  await p.screenshot({ path: 'tests/screens/crm-import-selection-390.png', fullPage: true });
  console.log('     → tests/screens/crm-import-selection-390.png');
}

/* ---------------- le .json seul ---------------- */
{
  const texte = await deposer(fichiers.json);
  check(/5 comptes trouvés/.test(texte), `.json seul : même résultat — ${taille(texte)}`);
}

/* ---------------- 500 pseudos ---------------- */
{
  const texte = await deposer(fichiers.nombreux);
  check(/500 comptes trouvés/.test(texte), `500 pseudos : tous lus — ${taille(texte)}`);
  const cases = await p.locator('section input[type=checkbox]:not([disabled])').count();
  check(cases === 500, `500 pseudos : 500 cases à cocher affichées (${cases})`);
  // Le compteur de la barre de validation (et non la barre de navigation,
  // qui est collante elle aussi).
  const compteur = (await p.locator('p:has-text("sélectionné")').first().textContent()) ?? '';
  check(/^500 sélectionnés$/.test(compteur.trim()), `le compteur annonce la sélection — « ${compteur.trim()} »`);

  // Tout désélectionner : la création devient impossible, donc rien ne part.
  await p.getByRole('button', { name: 'Tout désélectionner' }).click();
  const apres = (await p.locator('p:has-text("sélectionné")').first().textContent()) ?? '';
  check(/^0 sélectionnés$/.test(apres.trim()), `« Tout désélectionner » remet à zéro — « ${apres.trim()} »`);
  check(await p.getByRole('button', { name: /^Créer/ }).isDisabled(), 'sans sélection, la création est fermée');
}

/* ---------------- un fichier qui ne va pas ---------------- */
{
  const texte = await deposer(fichiers.txt);
  check(/role=alert|Télécharger tes données|format JSON/i.test(texte), 'un .txt est refusé avec la marche à suivre');
  check(/Paramètres et confidentialité/.test(texte), 'le message explique où refaire l’export');
  check(!/comptes trouvés/.test(texte), 'rien n’est proposé à l’import');
  await p.screenshot({ path: 'tests/screens/crm-import-refus-390.png', fullPage: true });
  console.log('     → tests/screens/crm-import-refus-390.png');
}

/* ---------------- un JSON sans liste d'abonnements ---------------- */
{
  const texte = await deposer(fichiers.sansListe);
  check(/Toutes les données|format JSON/i.test(texte), 'un export sans liste « Following » est refusé clairement');
}

/* ---------------- création, puis le même fichier une seconde fois ------- */
{
  const texte = await deposer(fichiers.zip);
  check(/3 déjà dans le CRM|déjà dans le CRM/.test(texte), `les comptes déjà connus sont mis de côté — ${taille(texte)}`);

  await p.getByRole('button', { name: /^Créer/ }).click();
  await p.waitForSelector('text=fiches créées, text=fiche créée', { timeout: 20000 }).catch(() => {});
  await p.waitForTimeout(500);
  const fin = (await p.textContent('body')) ?? '';
  check(/fiche[s]? créée/.test(fin), `le récapitulatif annonce les créations — ${fin.match(/\d+ fiche[^.·]*/)?.[0] ?? '?'}`);
  check(/Compléter|enrichir|À qualifier|Voir/i.test(fin), 'la suite est proposée (voir les fiches, compléter depuis TikTok)');

  await p.screenshot({ path: 'tests/screens/crm-import-fin-390.png', fullPage: true });
  console.log('     → tests/screens/crm-import-fin-390.png');
}

/* ---------------- la page d'installation du bouton ---------------- */
{
  await p.goto(`${base}/admin/prospection/bouton`);
  await p.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {});
  const lien = p.locator('a[href^="javascript:"]');
  check((await lien.count()) === 1, 'la page d’installation porte le favori à glisser');
  const href = (await lien.first().getAttribute('href')) ?? '';
  check(href.startsWith('javascript:'), 'le favori est bien un bookmarklet');
  check(!/token|jeton=|secret/i.test(href), 'aucun jeton n’est écrit dans le code du favori');
  check(href.includes(encodeURIComponent(new URL(base).origin)), 'le code pointe vers l’origine du site qui l’a produit');
  const texte = (await p.textContent('body')) ?? '';
  check(/application mobile/i.test(texte), 'la page prévient que ça ne marche pas dans l’application mobile TikTok');
  const deborde = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  check(deborde <= 0, `pas de débordement horizontal à 390 px (${deborde}px)`);
  await p.screenshot({ path: 'tests/screens/crm-bouton-390.png', fullPage: true });
  console.log('     → tests/screens/crm-bouton-390.png');
}

await ctx.close();
await navigateur.close();
console.log(failed === 0 ? '\nTout est vert.' : `\n${failed} échec(s).`);
process.exit(failed === 0 ? 0 : 1);
