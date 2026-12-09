/**
 * Parcours de /connexion : mot de passe, inscription, oubli, code à 6
 * chiffres, et l'état du bouton Google.
 *
 * Ce que ce test prouve : ce que NOTRE page envoie à Supabase, et ce qu'elle
 * affiche en retour, y compris pour chaque erreur. Ce qu'il ne prouve PAS :
 * le comportement de Supabase lui-même — il tourne contre
 * tests/faux-supabase.mjs, qui renvoie les vrais codes d'erreur de GoTrue.
 * Voir ce fichier pour la raison (pas de projet de recette disponible).
 *
 * Tout est joué à 390 px avec l'émulation tactile : c'est là que le
 * propriétaire regarde le site.
 *
 *   # construire l'app CONTRE le faux projet, puis la lancer :
 *   NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321 \
 *   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_faux pnpm build
 *   PORT=3100 pnpm start &
 *   node tests/connexion.mjs            # Google éteint côté projet
 *   FAUX_GOOGLE=1 node tests/connexion.mjs   # Google allumé
 *
 * Entre les deux passes : rm -rf .next/cache/fetch-cache (la réponse
 * /auth/v1/settings est mise en cache 60 s).
 */
import { createRequire } from 'node:module';
import { demarrer } from './faux-supabase.mjs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const ORIGIN = process.env.ORIGIN ?? 'http://127.0.0.1:3100';
const GOOGLE_ALLUME = process.env.FAUX_GOOGLE === '1';
const CODE = '424242';

let echecs = 0;
const verifie = (quoi, ok, detail = '') => {
  console.log(`${ok ? '  ok ' : 'ÉCHEC'} ${quoi}${detail ? ` — ${detail}` : ''}`);
  if (!ok) echecs++;
};

const { serveur } = await demarrer(54321);
const b = await chromium.launch({ args: ['--no-sandbox'] });

/** Un onglet neuf à 390 px, tactile, avec la liste des URL visitées. */
async function onglet() {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'fr-FR' });
  const page = await ctx.newPage();
  // On note TOUTES les requêtes, pas l'URL finale. Après une connexion
  // réussie, router.push('/app') ne provoque pas une navigation complète : le
  // routeur d'App Router va chercher /app?_rsc=… en arrière-plan. Et le proxy
  // renvoie aussitôt vers /connexion, faute de pouvoir vérifier la signature
  // du faux jeton — ce qui appartient à Supabase, pas à notre page. La
  // demande de /app est donc la preuve recherchée.
  const allees = [];
  page.on('request', (r) => allees.push(r.url()));
  await page.goto(`${ORIGIN}/connexion`, { waitUntil: 'networkidle' });
  return { ctx, page, allees };
}

const texte = (page) => page.locator('main').innerText();

/* ----------------------------------------------------------- */
/* 1. État initial                                              */
/* ----------------------------------------------------------- */
{
  const { ctx, page } = await onglet();
  const bouton = page.getByRole('button', { name: /Continuer avec Google/ });
  const grise = await bouton.isDisabled();
  verifie(
    `bouton Google ${GOOGLE_ALLUME ? 'actif' : 'grisé'} selon le projet`,
    grise === !GOOGLE_ALLUME,
    grise ? 'grisé' : 'actif',
  );
  const annonce = (await texte(page)).includes('La connexion Google arrive bientôt');
  verifie('mention « arrive bientôt » seulement quand Google est éteint', annonce === !GOOGLE_ALLUME);

  verifie('la bascule est sur « Mot de passe »', await page.getByRole('radio', { name: 'Mot de passe' }).isChecked());
  verifie(
    'le champ mot de passe porte autocomplete="current-password"',
    (await page.locator('#password').getAttribute('autocomplete')) === 'current-password',
  );
  verifie('le champ a un libellé lié', (await page.locator('label[for="password"]').count()) === 1);
  await ctx.close();
}

/* ----------------------------------------------------------- */
/* 2. Google : jusqu'à la redirection                            */
/* ----------------------------------------------------------- */
if (GOOGLE_ALLUME) {
  const { ctx, page, allees } = await onglet();
  const bouton = page.getByRole('button', { name: /Continuer avec Google/ });
  if (await bouton.isDisabled()) {
    // Presque toujours la même cause : la réponse /auth/v1/settings de la
    // passe précédente est encore en cache (60 s).
    verifie('bouton Google cliquable', false, 'grisé — vide .next/cache/fetch-cache ET relance le serveur entre les deux passes');
    await ctx.close();
    await b.close();
    serveur.close();
    process.exit(1);
  }
  await bouton.tap();
  await page.waitForTimeout(1500);
  const vers = allees.find((u) => u.includes('/auth/v1/authorize'));
  verifie('le clic part vers /auth/v1/authorize', Boolean(vers), vers ?? allees.at(-1) ?? '(aucune)');
  if (vers) {
    const u = new URL(vers);
    verifie('provider=google', u.searchParams.get('provider') === 'google');
    const retour = u.searchParams.get('redirect_to') ?? '';
    verifie(
      'redirect_to pointe sur l’origine de la requête, pas une URL en dur',
      retour.startsWith(`${ORIGIN}/auth/callback`),
      retour,
    );
  }
  await ctx.close();
}

/* ----------------------------------------------------------- */
/* 3. Mot de passe : les erreurs, puis la réussite               */
/* ----------------------------------------------------------- */
async function connecter(page, email, motdepasse) {
  await page.locator('#email').fill(email);
  await page.locator('#password').fill(motdepasse);
  await page.getByRole('button', { name: 'Se connecter' }).tap();
  await page.waitForTimeout(700);
}

for (const [cas, email, mdp, attendu] of [
  ['identifiants incorrects', 'lea@exemple.fr', 'mauvais-mot-de-passe', 'Email ou mot de passe incorrect.'],
  ['email inconnu : même message, rien ne trahit le compte', 'inconnu@exemple.fr', 'motdepasse8', 'Email ou mot de passe incorrect.'],
  ['email non confirmé', 'pasconfirme@exemple.fr', 'motdepasse8', 'n’est pas encore confirmée'],
  ['trop de tentatives', 'trop@exemple.fr', 'motdepasse8', 'Trop de tentatives.'],
]) {
  const { ctx, page } = await onglet();
  await connecter(page, email, mdp);
  verifie(cas, (await texte(page)).includes(attendu), (await texte(page)).split('\n').find((l) => l.includes('t')) && attendu);
  await ctx.close();
}

{
  const { ctx, page, allees } = await onglet();
  // Afficher / masquer le mot de passe.
  await page.locator('#password').fill('motdepasse8');
  verifie('le mot de passe est masqué par défaut', (await page.locator('#password').getAttribute('type')) === 'password');
  await page.getByRole('button', { name: 'Afficher le mot de passe' }).tap();
  verifie('le bouton œil l’affiche', (await page.locator('#password').getAttribute('type')) === 'text');
  await page.getByRole('button', { name: 'Masquer le mot de passe' }).tap();
  verifie('et le remasque', (await page.locator('#password').getAttribute('type')) === 'password');

  await connecter(page, 'lea@exemple.fr', 'motdepasse8');
  await page.waitForTimeout(800);
  verifie(
    'les bons identifiants demandent /app',
    allees.some((u) => new URL(u).pathname === '/app'),
    allees.map((u) => new URL(u).pathname).filter((p) => !p.startsWith('/_next/static')).join(' → '),
  );
  await ctx.close();
}

/* ----------------------------------------------------------- */
/* 4. Inscription                                                */
/* ----------------------------------------------------------- */
{
  const { ctx, page } = await onglet();
  await page.getByRole('button', { name: 'Crée-le' }).tap();
  await page.waitForTimeout(300);
  verifie(
    'le champ d’inscription porte autocomplete="new-password"',
    (await page.locator('#password').getAttribute('autocomplete')) === 'new-password',
  );

  await page.locator('#email').fill('neuf@exemple.fr');
  await page.locator('#password').fill('court');
  await page.getByRole('button', { name: 'Créer mon compte' }).tap();
  await page.waitForTimeout(400);
  verifie('mot de passe trop court, refusé avant l’envoi', (await texte(page)).includes('au moins 8 caractères'));

  await page.locator('#password').fill('motdepasse8');
  await page.getByRole('button', { name: 'Créer mon compte' }).tap();
  await page.waitForTimeout(700);
  verifie('inscription : on renvoie vers la boîte mail', (await texte(page)).includes('Vérifie ta boîte mail pour confirmer ton compte'));
  await ctx.close();
}

{
  const { ctx, page } = await onglet();
  await page.getByRole('button', { name: 'Crée-le' }).tap();
  await page.locator('#email').fill('lea@exemple.fr');
  await page.locator('#password').fill('motdepasse8');
  await page.getByRole('button', { name: 'Créer mon compte' }).tap();
  await page.waitForTimeout(700);
  verifie('compte déjà existant : message qui renvoie vers la connexion', (await texte(page)).includes('Un compte existe déjà'));
  await ctx.close();
}

/* ----------------------------------------------------------- */
/* 5. Mot de passe oublié                                        */
/* ----------------------------------------------------------- */
{
  const { ctx, page } = await onglet();
  // GoTrue reçoit redirect_to dans l'URL, pas dans le corps.
  const demandes = [];
  page.on('request', (r) => {
    if (r.url().includes('/auth/v1/recover')) demandes.push(r.url());
  });
  await page.getByRole('button', { name: 'Mot de passe oublié ?' }).tap();
  await page.waitForTimeout(300);
  await page.locator('#email').fill('lea@exemple.fr');
  await page.getByRole('button', { name: 'Envoyer le lien' }).tap();
  await page.waitForTimeout(700);
  verifie('oubli : écran de confirmation', (await texte(page)).includes('Lien envoyé'));
  const retour = demandes[0] ? (new URL(demandes[0]).searchParams.get('redirect_to') ?? '') : '';
  verifie(
    'le lien de réinitialisation revient par /auth/callback vers la page de choix',
    retour.startsWith(`${ORIGIN}/auth/callback`) && decodeURIComponent(retour).includes('/reinitialiser-mot-de-passe'),
    retour || '(aucune demande vue)',
  );
  await ctx.close();
}

/* ----------------------------------------------------------- */
/* 6. Code à 6 chiffres                                          */
/* ----------------------------------------------------------- */
async function demanderCode(page, email = 'lea@exemple.fr') {
  await page.getByRole('radio', { name: 'Code par email' }).tap();
  await page.waitForTimeout(250);
  await page.locator('#email').fill(email);
  await page.getByRole('button', { name: 'Recevoir un code' }).tap();
  await page.waitForTimeout(700);
}

{
  const { ctx, page, allees } = await onglet();
  await demanderCode(page);
  const cases = page.getByRole('group', { name: 'Code à 6 chiffres' }).locator('input');
  verifie('six cases de saisie', (await cases.count()) === 6);
  verifie('clavier numérique', (await cases.first().getAttribute('inputmode')) === 'numeric');
  verifie(
    'remplissage automatique du code reçu par SMS/mail sur la première case',
    (await cases.first().getAttribute('autocomplete')) === 'one-time-code',
  );
  verifie('chaque case a son libellé', (await cases.nth(2).getAttribute('aria-label')) === 'Chiffre 3 sur 6');

  // Collage du code entier dans la première case.
  await cases.first().focus();
  await page.evaluate((code) => {
    const dt = new DataTransfer();
    dt.setData('text', code);
    document.activeElement?.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
  }, '000000');
  await page.waitForTimeout(900);
  verifie('code entier collé en une fois', (await cases.nth(5).inputValue()) === '0' || (await texte(page)).includes('incorrect'));
  verifie('code faux : message clair', (await texte(page)).includes('Ce code est incorrect ou a expiré.'));

  // Décompte du renvoi.
  const renvoi = page.getByRole('button', { name: /Renvoyer le code/ });
  verifie('le renvoi est bloqué au départ', await renvoi.isDisabled());
  verifie('avec un décompte', /Renvoyer le code dans \d+ s/.test(await renvoi.innerText()), await renvoi.innerText());

  // Saisie chiffre par chiffre du bon code.
  for (let i = 0; i < 6; i++) await cases.nth(i).fill(CODE[i]);
  await page.waitForTimeout(1200);
  verifie(
    'le bon code demande /app',
    allees.some((u) => new URL(u).pathname === '/app'),
    allees.map((u) => new URL(u).pathname).filter((p) => !p.startsWith('/_next/static')).join(' → '),
  );
  await ctx.close();
}

{
  const { ctx, page } = await onglet();
  await demanderCode(page);
  await page.getByRole('button', { name: 'Changer d’email' }).tap();
  await page.waitForTimeout(300);
  verifie('« Changer d’email » ramène au formulaire', (await page.locator('#email').count()) === 1);
  await ctx.close();
}

{
  const { ctx, page } = await onglet();
  await demanderCode(page, 'trop@exemple.fr');
  verifie('envoi trop fréquent : message « trop de tentatives »', (await texte(page)).includes('Trop de tentatives.'));
  await ctx.close();
}

/* ----------------------------------------------------------- */
/* 7. Page de nouveau mot de passe, sans session                 */
/* ----------------------------------------------------------- */
{
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  await page.goto(`${ORIGIN}/reinitialiser-mot-de-passe`, { waitUntil: 'networkidle' });
  verifie('lien de réinitialisation périmé : on le dit', (await texte(page)).includes('Ce lien a expiré ou a déjà servi.'));
  verifie('et on propose d’en redemander un', (await page.getByRole('link', { name: 'Demander un nouveau lien' }).count()) === 1);
  await ctx.close();
}

/* ----------------------------------------------------------- */
/* 8. Choisir un nouveau mot de passe, session en main           */
/* ----------------------------------------------------------- */
{
  // On arrive ici comme après le lien reçu par email : la route de callback
  // a posé une session. On la pose en se connectant, c'est le même cookie.
  // C'est AUSSI le parcours d'un compte créé par lien magique ou par Google,
  // qui n'a jamais eu de mot de passe : « Mot de passe oublié ? » est sa
  // seule porte pour s'en donner un, et elle passe par cette page.
  const { ctx, page, allees } = await onglet();
  await connecter(page, 'lea@exemple.fr', 'motdepasse8');
  await page.goto(`${ORIGIN}/reinitialiser-mot-de-passe`, { waitUntil: 'networkidle' });

  const champ = page.locator('#password');
  verifie('avec une session, le formulaire est là', (await champ.count()) === 1, (await texte(page)).split('\n')[0]);
  if ((await champ.count()) === 1) {
    verifie('autocomplete="new-password"', (await champ.getAttribute('autocomplete')) === 'new-password');
    await champ.fill('court');
    await page.getByRole('button', { name: /Enregistrer/ }).tap();
    await page.waitForTimeout(400);
    verifie('trop court : refusé avant l’envoi', (await texte(page)).includes('au moins 8 caractères'));

    await champ.fill('nouveaumotdepasse');
    await page.getByRole('button', { name: /Enregistrer/ }).tap();
    await page.waitForTimeout(1200);
    const mises = allees.filter((u) => new URL(u).pathname === '/auth/v1/user');
    verifie('le nouveau mot de passe est envoyé à Supabase', mises.length > 0, `${mises.length} appel(s)`);
    verifie(
      'puis on entre dans l’app',
      allees.some((u) => new URL(u).pathname === '/app'),
      allees.map((u) => new URL(u).pathname).filter((x) => !x.startsWith('/_next/static')).join(' → '),
    );
  }
  await ctx.close();
}

await b.close();
serveur.close();
console.log(echecs === 0 ? '\nTOUT PASSE' : `\n${echecs} ÉCHEC(S)`);
process.exit(echecs === 0 ? 0 : 1);
