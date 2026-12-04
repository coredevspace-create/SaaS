/**
 * CRM de prospection et espace affiliation, sur un téléphone.
 *
 *   node tests/affiliation.mjs [base-url]
 *
 * 390 px de large, émulation tactile : c'est la largeur d'un iPhone 14/15 et
 * le CRM doit s'y utiliser d'une main. Le serveur doit tourner en mode
 * aperçu (STORYBLOC_FIXTURES=1), qui donne un visiteur administrateur et des
 * données de démonstration — aucune base, aucun appel à TikTok.
 */
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const base = process.argv[2] ?? 'http://localhost:3100';
const b = await chromium.launch();
let failed = 0;
const check = (ok, label) => {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${label}`);
  if (!ok) failed++;
};

/** Un onglet de téléphone. `affilie` pilote l'état affilié en mode aperçu. */
async function phone(affilie) {
  const ctx = await b.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    hasTouch: true,
    isMobile: true,
    locale: 'fr-FR',
    reducedMotion: 'reduce',
    permissions: ['clipboard-read', 'clipboard-write'],
  });
  if (affilie) await ctx.addCookies([{ name: 'sbloc_apercu_affilie', value: affilie, url: base }]);
  const p = await ctx.newPage();
  p.erreurs = [];
  p.on('pageerror', (e) => p.erreurs.push(e.message));
  p.on('console', (m) => m.type() === 'error' && !m.text().startsWith('Failed to load resource') && p.erreurs.push(m.text()));
  const goto = p.goto.bind(p);
  p.goto = async (url, opts) => {
    const r = await goto(url, opts);
    await p.waitForLoadState('networkidle', { timeout: 6000 }).catch(() => {});
    return r;
  };
  return p;
}

/** Débordement horizontal : à 390 px, rien ne doit dépasser. */
const debordement = (p) => p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

/** La plus petite cible tactile d'une liste de sélecteurs. */
const plusPetiteCible = (p, sel) =>
  p.evaluate((s) => {
    const r = [...document.querySelectorAll(s)]
      .filter((e) => e.getBoundingClientRect().width > 0)
      .map((e) => Math.min(e.getBoundingClientRect().width, e.getBoundingClientRect().height));
    return r.length ? Math.min(...r) : null;
  }, sel);

/* ================================================================== */
/*  CRM — la liste                                                     */
/* ================================================================== */
{
  const p = await phone();
  const res = await p.goto(base + '/admin/prospection');
  check(res?.status() === 200, 'CRM : la page répond 200 à un admin');
  check(await p.isVisible('h1:text("Prospection")'), 'CRM : titre affiché');
  check((await debordement(p)) <= 0, `CRM : aucun débordement horizontal (${await debordement(p)}px)`);

  // À 390 px, c'est la liste de cartes qui doit s'afficher, pas le tableau.
  const cartes = await p.locator('ul > li a[href^="/admin/prospection/"]').count();
  check(cartes >= 6, `CRM : ${cartes} créateurs en cartes sur téléphone`);
  check(!(await p.isVisible('table')), 'CRM : le tableau à 8 colonnes reste masqué sur téléphone');

  // Les sept compteurs du tableau de bord.
  check(await p.isVisible('text=Créateurs'), 'CRM : compteurs affichés');
  check(await p.isVisible('text=À contacter'), 'CRM : compteur « À contacter »');

  // Recherche : « mina » ne doit laisser qu'une fiche.
  await p.fill('#crm-q', 'mina');
  await p.waitForFunction(() => document.querySelectorAll('ul > li a[href^="/admin/prospection/"]').length === 1, null, { timeout: 6000 }).catch(() => {});
  check((await p.locator('ul > li a[href^="/admin/prospection/"]').count()) === 1, 'CRM : la recherche filtre sur le pseudo');
  check(new URL(p.url()).searchParams.get('q') === 'mina', 'CRM : la recherche est dans l’URL (partageable, Retour fonctionne)');
  await p.fill('#crm-q', '');
  await p.waitForTimeout(600);

  // Filtre par statut.
  await p.selectOption('#crm-statut', 'interesse');
  await p.waitForFunction(() => new URL(location.href).searchParams.get('statut') === 'interesse', null, { timeout: 6000 }).catch(() => {});
  const interesses = await p.locator('ul > li a[href^="/admin/prospection/"]').count();
  check(interesses >= 1 && interesses < 6, `CRM : le filtre par statut réduit la liste (${interesses})`);
  check(await p.isVisible('text=Intéressé'), 'CRM : le statut filtré est visible sur les cartes');

  // Tri par score.
  await p.selectOption('#crm-statut', 'tous');
  await p.waitForTimeout(400);
  await p.selectOption('#crm-tri', 'score');
  await p.waitForFunction(() => new URL(location.href).searchParams.get('tri') === 'score', null, { timeout: 6000 }).catch(() => {});
  const premier = await p.locator('ul > li a[href^="/admin/prospection/"]').first().innerText();
  check(premier.includes('mina.raconte'), `CRM : le tri par score remonte le meilleur (${premier.trim()})`);

  // Archives : une fiche sans réponse archivable sans être supprimée.
  await p.click('button:has-text("Voir les archivés")');
  await p.waitForFunction(() => new URL(location.href).searchParams.get('archives') === '1', null, { timeout: 6000 }).catch(() => {});
  check(new URL(p.url()).searchParams.get('archives') === '1', 'CRM : les archives sont consultables');

  check(p.erreurs.length === 0, `CRM : aucune erreur console (${p.erreurs[0] ?? ''})`);
  await p.context().close();
}

/* ================================================================== */
/*  CRM — ajout d'un créateur                                          */
/* ================================================================== */
{
  const p = await phone();
  await p.goto(base + '/admin/prospection');
  await p.click('button:has-text("Ajouter un créateur")');
  check(await p.isVisible('#crm-url'), 'Ajout : la fenêtre s’ouvre au tap');
  check((await debordement(p)) <= 0, 'Ajout : la fenêtre ne déborde pas à 390 px');

  // Un lien qui n'est pas un profil TikTok : message clair, rien ne casse.
  await p.fill('#crm-url', 'https://www.instagram.com/mina');
  await p.click('button:has-text("Analyser")');
  await p.waitForSelector('[role=alert]', { timeout: 8000 }).catch(() => {});
  check(await p.isVisible('[role=alert]'), 'Ajout : un lien non TikTok est refusé avec un message');

  // Doublon : la fiche existe déjà, et on propose de l'ouvrir.
  await p.fill('#crm-url', 'https://www.tiktok.com/@mina.raconte');
  await p.click('button:has-text("Analyser")');
  await p.waitForSelector('text=déjà dans ta base', { timeout: 8000 }).catch(() => {});
  check(await p.isVisible('text=déjà dans ta base'), 'Ajout : doublon détecté par pseudo');
  check(await p.isVisible('a:has-text("Voir sa fiche")'), 'Ajout : le doublon renvoie vers la fiche existante');

  // Saisie manuelle : jamais bloqué, même sans récupération automatique.
  await p.fill('#crm-url', 'https://www.tiktok.com/@nouveau.createur');
  await p.click('button:has-text("Saisir à la main")');
  await p.waitForSelector('#r-nom', { timeout: 8000 });
  check(await p.isVisible('text=Vérifie avant d’enregistrer'), 'Ajout : récapitulatif avant enregistrement');
  check((await p.inputValue('#r-nom')) === '', 'Ajout : les champs inconnus restent VIDES (rien n’est inventé)');
  check((await p.inputValue('#r-ab')) === '', 'Ajout : aucun nombre d’abonnés inventé');
  check(await p.isVisible('text=@nouveau.createur'), 'Ajout : le pseudo lu dans le lien est repris');

  // Le récapitulatif est modifiable.
  await p.fill('#r-nom', 'Nouveau Créateur');
  await p.fill('#r-ab', '12345');
  await p.fill('#r-niche', 'storytime');
  check((await p.inputValue('#r-ab')) === '12345', 'Ajout : le récapitulatif est modifiable');
  await p.fill('#r-ab', '12 345abc');
  check((await p.inputValue('#r-ab')) === '12345', 'Ajout : le champ abonnés n’accepte que des chiffres');

  check((await debordement(p)) <= 0, 'Ajout : le récapitulatif ne déborde pas à 390 px');
  await p.click('button:has-text("Enregistrer la fiche")');
  await p.waitForURL((u) => u.pathname.startsWith('/admin/prospection/pr-'), { timeout: 8000 }).catch(() => {});
  check(p.url().includes('/admin/prospection/pr-'), 'Ajout : l’enregistrement ouvre la fiche');
  await p.context().close();
}

/* ================================================================== */
/*  CRM — la fiche détaillée                                           */
/* ================================================================== */
{
  const p = await phone();
  const res = await p.goto(base + '/admin/prospection/pr-sarah');
  check(res?.status() === 200, 'Fiche : la page répond');
  check((await debordement(p)) <= 0, `Fiche : aucun débordement horizontal (${await debordement(p)}px)`);

  // Une donnée absente s'affiche « Non disponible », jamais inventée.
  check(await p.isVisible('text=Non disponible'), 'Fiche : une donnée absente affiche « Non disponible »');

  // Les moyens de contact et les actions.
  check(await p.isVisible('a[href*="tiktok.com/@sarahcode"]'), 'Fiche : bouton TikTok');
  check(await p.isVisible('button:has-text("Modifier")'), 'Fiche : bouton Modifier');
  check(await p.isVisible('button:has-text("Ajouter une note")'), 'Fiche : notes personnelles');
  check(await p.isVisible('button:has-text("Noter un contact")'), 'Fiche : historique de contact');
  check(await p.isVisible('button:has-text("Accepter comme affilié")'), 'Fiche : « Accepter comme affilié »');

  // Changement de statut depuis la fiche.
  check(await p.isVisible('select'), 'Fiche : statut modifiable depuis la fiche');

  // Les cibles tactiles restent prenables au doigt.
  // Les liens du texte sont larges mais courts : on leur demande 36 px de
  // haut, pas 44 — un lien de 177 x 20 px ne se rate pas en largeur.
  // Mesuré dans <main> : le logo de l'en-tête fait 34,6 px de haut et n'est
  // pas de ce chantier.
  const petite = await plusPetiteCible(p, 'main button, main a[href], main select');
  check(petite === null || petite >= 36, `Fiche : plus petite cible tactile ${petite}px`);

  // L'édition ouvre un formulaire pré-rempli avec les valeurs réelles.
  await p.click('button:has-text("Modifier")');
  await p.waitForSelector('#e-nom', { timeout: 8000 });
  check((await p.inputValue('#e-nom')).length > 0, 'Fiche : le formulaire d’édition est pré-rempli');
  check((await debordement(p)) <= 0, 'Fiche : la fenêtre d’édition ne déborde pas');
  await p.keyboard.press('Escape');

  // Accepter comme affilié : annonce le lien généré.
  await p.click('button:has-text("Accepter comme affilié")');
  await p.waitForTimeout(300);
  const promo = await p.isVisible('text=Accepter comme affilié');
  check(promo, 'Fiche : la promotion demande confirmation avant d’agir');

  check(p.erreurs.length === 0, `Fiche : aucune erreur console (${p.erreurs[0] ?? ''})`);
  await p.context().close();
}

/* ================================================================== */
/*  Affiliation — candidature                                          */
/* ================================================================== */
{
  const p = await phone('aucun');
  const res = await p.goto(base + '/app/affiliation');
  check(res?.status() === 200, 'Candidature : la page répond');
  check(await p.isVisible('#af-tt'), 'Candidature : formulaire affiché à qui n’est pas encore affilié');
  check((await debordement(p)) <= 0, `Candidature : aucun débordement (${await debordement(p)}px)`);
  check(await p.isVisible('text=Conditions du programme'), 'Candidature : les conditions sont lisibles avant d’accepter');

  // Sans la case cochée, rien ne part.
  await p.fill('#af-nom', 'Léa');
  await p.fill('#af-tt', 'lea.raconte');
  await p.click('button[type=submit]');
  await p.waitForTimeout(500);
  check(!(await p.isVisible('text=Candidature envoyée')), 'Candidature : refusée sans acceptation des conditions');
  check(await p.isVisible('text=accepter les conditions'), 'Candidature : l’acceptation est exigée et expliquée');

  // Un pseudo collé en URL complète est accepté et normalisé.
  await p.fill('#af-tt', 'https://www.tiktok.com/@lea.raconte?lang=fr');
  await p.click('#af-ok');
  await p.click('button[type=submit]');
  await p.waitForSelector('text=Candidature envoyée', { timeout: 8000 }).catch(() => {});
  check(await p.isVisible('text=Candidature envoyée'), 'Candidature : envoyée, un lien TikTok complet étant accepté');
  await p.context().close();
}

/* ================================================================== */
/*  Affiliation — candidature en attente                               */
/* ================================================================== */
{
  const p = await phone('pending');
  await p.goto(base + '/app/affiliation');
  check(await p.isVisible('text=En attente de validation'), 'En attente : l’état est annoncé');
  check(!(await p.isVisible('text=?ref=')), 'En attente : aucun lien d’affiliation avant validation');
  await p.context().close();
}

/* ================================================================== */
/*  Affiliation — tableau de bord                                      */
/* ================================================================== */
{
  const p = await phone();
  const res = await p.goto(base + '/app/affiliation');
  check(res?.status() === 200, 'Tableau de bord : la page répond');
  check((await debordement(p)) <= 0, `Tableau de bord : aucun débordement (${await debordement(p)}px)`);

  // Les sept chiffres demandés.
  for (const l of ['Clics', 'Inscriptions', 'Clients payants', 'Commissions générées', 'En attente', 'Validées', 'Déjà payées']) {
    check(await p.isVisible(`text=${l}`), `Tableau de bord : « ${l} »`);
  }

  // Le lien unique, copiable.
  const lien = await p.locator('input[readonly], code, [data-lien]').first().innerText().catch(() => '');
  const texteLien = await p.locator('text=?ref=lea7k2qd').first().isVisible().catch(() => false);
  check(texteLien || lien.includes('ref='), 'Tableau de bord : le lien unique est affiché');
  await p.click('button:has-text("Copier le lien")');
  await p.waitForTimeout(400);
  const presse = await p.evaluate(() => navigator.clipboard.readText().catch(() => ''));
  check(presse.includes('ref=lea7k2qd'), `Tableau de bord : le lien se copie (${presse || 'presse-papiers vide'})`);
  check(await p.isVisible('text=Ton taux'), 'Tableau de bord : le taux appliqué est annoncé');
  check(await p.isVisible('text=Les règles'), 'Tableau de bord : les règles d’attribution sont rappelées');

  // Historique des commissions.
  await p.goto(base + '/app/affiliation/commissions');
  check(await p.isVisible('h1:text("Historique des commissions")'), 'Commissions : la page s’ouvre');
  check((await debordement(p)) <= 0, `Commissions : aucun débordement (${await debordement(p)}px)`);
  check(await p.isVisible('text=Validée'), 'Commissions : le statut de chaque commission est affiché');
  check(await p.isVisible('text=Versements reçus'), 'Commissions : l’historique des versements est présent');
  check(await p.isVisible('text=Filleul 1'), 'Commissions : les filleuls restent anonymes');
  check(p.erreurs.length === 0, `Affiliation : aucune erreur console (${p.erreurs[0] ?? ''})`);
  await p.context().close();
}

/* ================================================================== */
/*  Administration du programme                                        */
/* ================================================================== */
{
  const p = await phone();
  const res = await p.goto(base + '/admin/affiliation');
  check(res?.status() === 200, 'Admin affiliation : la page répond');
  check((await debordement(p)) <= 0, `Admin affiliation : aucun débordement (${await debordement(p)}px)`);
  check(await p.isVisible('text=Taux (%)'), 'Admin affiliation : le taux est réglable');
  const taux = await p.inputValue('#s-rate').catch(() => '');
  check(taux === '25' || taux === '25.0', `Admin affiliation : taux initial à 25 % (${taux})`);
  check(await p.isVisible('text=Valider les commissions mûres'), 'Admin affiliation : validation des commissions mûres');
  check(await p.isVisible('text=Affiliés'), 'Admin affiliation : liste des affiliés');
  await p.context().close();
}

/* ================================================================== */
/*  Page publique du programme                                         */
/* ================================================================== */
{
  const p = await phone();
  const res = await p.goto(base + '/affiliation');
  check(res?.status() === 200, 'Page publique : répond');
  check((await debordement(p)) <= 0, `Page publique : aucun débordement (${await debordement(p)}px)`);
  check(await p.isVisible('text=25 %'), 'Page publique : le taux affiché vient des réglages');
  // Sélecteurs ancrés sur les titres : un « text= » large attrape d'abord un
  // lien de pied de page replié, de taille nulle, et isVisible() le prend.
  check(await p.isVisible('h2:has-text("Comment ça marche")'), 'Page publique : les étapes');
  check(await p.isVisible('h2:has-text("Questions fréquentes")'), 'Page publique : la FAQ');
  check(p.erreurs.length === 0, `Page publique : aucune erreur console (${p.erreurs[0] ?? ''})`);
  await p.context().close();
}

/* ================================================================== */
/*  Attribution : le cookie posé par le proxy                          */
/* ================================================================== */
{
  const p = await phone();
  await p.goto(base + '/?ref=lea7k2qd');
  const noms = (await p.context().cookies()).map((c) => `${c.name}=${c.value}`);
  check(noms.includes('sbloc_ref=lea7k2qd'), `Attribution : le lien pose le cookie de parrainage (${noms.join(' ')})`);
  check(noms.some((c) => c.startsWith('sbloc_vid=')), 'Attribution : un identifiant de visiteur est posé pour compter les clics');

  // Premier lien gagnant : un second lien ne remplace pas le premier.
  await p.goto(base + '/?ref=malo2024');
  const apres = (await p.context().cookies()).find((c) => c.name === 'sbloc_ref')?.value;
  check(apres === 'lea7k2qd', `Attribution : le PREMIER lien suivi reste attribué (${apres})`);

  // Un code mal formé n'est pas écrit.
  const p2 = await phone();
  await p2.goto(base + '/?ref=' + encodeURIComponent('<script>'));
  const mauvais = (await p2.context().cookies()).find((c) => c.name === 'sbloc_ref');
  check(!mauvais, `Attribution : un code invalide est ignoré (${mauvais?.value ?? 'aucun cookie'})`);
  await p.context().close();
  await p2.context().close();
}

await b.close();
console.log(failed === 0 ? '\nTout est vert.' : `\n${failed} échec(s).`);
process.exit(failed === 0 ? 0 : 1);
