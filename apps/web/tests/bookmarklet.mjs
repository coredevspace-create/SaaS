/**
 * Le bouton « Envoyer au CRM », sur une fausse page TikTok.
 *
 *   node tests/bookmarklet.mjs [base-url]
 *
 * La fausse page est servie SOUS l'origine https://www.tiktok.com, par
 * interception réseau : c'est la seule façon de vérifier pour de bon la règle
 * d'origine du postMessage, des deux côtés. Rien ne part sur le réseau.
 *
 * Ce que le test exige :
 *   · seuls les comptes de la fenêtre d'abonnements sont pris — la page est
 *     remplie d'auteurs de vidéos autour, qui ne doivent PAS être lus ;
 *   · aucune requête vers TikTok n'est émise par le script ;
 *   · sans fenêtre d'abonnements ouverte, le script le dit et ne prend rien ;
 *   · la liste arrive dans l'écran de sélection du CRM.
 */
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const { construireBookmarklet } = await import('../lib/crm/bookmarklet.ts');

const base = process.argv[2] ?? 'http://localhost:3100';
let failed = 0;
const check = (ok, label) => {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${label}`);
  if (!ok) failed++;
};

/* Des comptes inventés. Ceux du FIL ne doivent jamais être importés. */
const ABONNEMENTS = ['anais.explique', 'yanis.3d', 'compte.essai1', 'compte.essai2', 'mina.raconte'];
const DU_FIL = ['auteur.du.fil1', 'auteur.du.fil2', 'pub.sponsorisee'];

const pageTikTok = (avecFenetre) => `<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><title>TikTok</title></head><body>
  <header><a href="/@moi">Mon profil</a></header>
  <!-- Le fil : plein de liens /@, tout autour de la fenêtre. -->
  <main id="fil">
    ${DU_FIL.map((h) => `<article><a href="/@${h}">@${h}</a><a href="/@${h}/video/123">vidéo</a></article>`).join('')}
  </main>
  ${
    avecFenetre
      ? `<div role="dialog" data-e2e="follow-info-popup">
           <h2>Abonnements</h2>
           <ul>${ABONNEMENTS.map((h) => `<li><a href="/@${h}">@${h}</a><a href="/@${h}">photo</a></li>`).join('')}</ul>
         </div>`
      : ''
  }
</body></html>`;

const code = decodeURIComponent(construireBookmarklet(base, 'Ouvre ta liste d’abonnements puis reclique').replace(/^javascript:/, ''));

const navigateur = await chromium.launch();

/** Un onglet « TikTok », servi localement : aucune requête ne sort. */
async function surTikTok(avecFenetre) {
  const ctx = await navigateur.newContext({ locale: 'fr-FR', reducedMotion: 'reduce' });
  const requetes = [];
  // Un seul gestionnaire : la page elle-même est servie localement, tout le
  // reste est compté puis refusé. Rien ne sort sur le réseau.
  await ctx.route('**://*.tiktok.com/**', (route) => {
    const req = route.request();
    requetes.push(`${req.method()} ${req.url()}`);
    if (req.resourceType() === 'document') {
      route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: pageTikTok(avecFenetre) });
    } else {
      route.abort();
    }
  });
  const p = await ctx.newPage();
  const alertes = [];
  p.on('dialog', (d) => {
    alertes.push(d.message());
    d.dismiss();
  });
  await p.goto('https://www.tiktok.com/@moi');
  return { ctx, p, requetes, alertes };
}

/* ================================================================== */
/*  Sans la fenêtre d'abonnements : on ne prend rien                   */
/* ================================================================== */
{
  const { ctx, p, alertes } = await surTikTok(false);
  await p.evaluate(code);
  await p.waitForTimeout(300);
  check(alertes.length === 1, `sans fenêtre d’abonnements : un message, pas une liste (${alertes.length} message(s))`);
  check(/abonnements/i.test(alertes[0] ?? ''), `le message dit quoi faire : « ${alertes[0] ?? ''} »`);
  check(ctx.pages().length === 1, 'aucun onglet n’est ouvert pour rien');
  await ctx.close();
}

/* ================================================================== */
/*  Avec la fenêtre : seuls les abonnements partent                    */
/* ================================================================== */
{
  const { ctx, p, requetes, alertes } = await surTikTok(true);

  const [onglet] = await Promise.all([ctx.waitForEvent('page', { timeout: 10000 }), p.evaluate(code)]);
  await onglet.waitForLoadState('load');
  await onglet.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {});

  const url = new URL(onglet.url());
  check(url.origin === new URL(base).origin, `l’onglet s’ouvre sur le site (${url.origin})`);
  check(url.pathname === '/admin/prospection/importer', 'il ouvre la page d’import');
  check(url.searchParams.get('source') === 'bouton', 'la source est annoncée');
  check(url.hash.startsWith('#j='), 'le jeton de reconnaissance est dans le fragment');
  check(!url.search.includes('compte') && !url.hash.includes('anais'), 'aucun pseudo ne passe par l’URL');

  // La liste arrive par postMessage, puis le serveur partage nouveaux / connus.
  await onglet.waitForSelector('text=comptes trouvés', { timeout: 10000 }).catch(() => {});
  const resume = await onglet.textContent('body');
  check(/5 comptes trouvés/.test(resume ?? ''), `les 5 abonnements sont arrivés (${(resume ?? '').match(/\d+ comptes trouvés[^.]*\./)?.[0] ?? 'résumé absent'})`);

  for (const h of DU_FIL) {
    check(!(resume ?? '').includes(h), `@${h} (auteur du fil) n’a PAS été importé`);
  }
  for (const h of ['anais.explique', 'yanis.3d']) {
    check((resume ?? '').includes(h), `@${h} est bien dans la liste`);
  }
  // mina.raconte existe déjà dans les données d'exemple : il doit être rangé
  // du côté « déjà dans le CRM », pas proposé à la création.
  check(/déjà dans le CRM/i.test(resume ?? ''), 'les comptes déjà connus sont annoncés comme tels');

  check(alertes.length === 0, `aucun message d’erreur (${alertes.join(' | ')})`);
  check(requetes.length === 1, `une seule requête vers TikTok, celle de la page elle-même (${requetes.length})`);

  await ctx.close();
}

/* ================================================================== */
/*  Un message venu d'ailleurs est ignoré                              */
/* ================================================================== */
{
  const ctx = await navigateur.newContext({ locale: 'fr-FR' });
  const p = await ctx.newPage();
  await p.goto(`${base}/admin/prospection/importer?source=bouton#j=essai`);
  await p.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {});

  // Même canal, même jeton, mais le message vient de la page elle-même.
  await p.evaluate(() => {
    window.postMessage({ canal: 'storybloc-abonnements', type: 'comptes', jeton: 'essai', comptes: ['intrus.injecte'] }, '*');
  });
  await p.waitForTimeout(800);
  const texte = (await p.textContent('body')) ?? '';
  check(!texte.includes('intrus.injecte'), 'un message qui ne vient pas de TikTok est ignoré');
  check(/attente des comptes/i.test(texte), 'la page reste en attente');
  await ctx.close();
}

await navigateur.close();
console.log(failed === 0 ? '\nTout est vert.' : `\n${failed} échec(s).`);
process.exit(failed === 0 ? 0 : 1);
