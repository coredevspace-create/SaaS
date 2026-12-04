/**
 * Le bouton « Envoyer au CRM », en clair.
 *
 * Ce fichier EST le code du favori : il est versionné, lisible, commenté, et
 * c'est lui qui est compacté puis encodé pour fabriquer l'adresse
 * `javascript:` qu'on glisse dans la barre de favoris. Rien n'est caché, rien
 * n'est minifié à la main, aucun jeton n'y est écrit.
 *
 * Ce qu'il fait :
 *   · il lit les liens de profil AFFICHÉS dans la fenêtre des abonnements ;
 *   · il ouvre un onglet Storybloc et lui envoie la liste par postMessage.
 *
 * Ce qu'il ne fait pas, et ne doit jamais faire :
 *   · aucune requête vers TikTok (pas de fetch, pas d'XHR, pas d'image) ;
 *   · aucun défilement automatique — c'est l'utilisateur qui fait défiler ;
 *   · aucune lecture de cookie, de jeton ou de stockage local ;
 *   · aucun pseudo dans l'URL : la liste passe par un message entre fenêtres.
 */

/** Les seules origines dont la page d'import accepte un message. */
export const ORIGINES_TIKTOK = ['https://www.tiktok.com', 'https://tiktok.com', 'https://m.tiktok.com'];

/** Nom du protocole entre le favori et la page d'import. */
export const CANAL = 'storybloc-abonnements';

/** Version du bouton, affichée sur la page d'installation. */
export const VERSION_BOOKMARKLET = 1;

/**
 * Source du favori. `__ORIGINE__` est remplacée par l'origine du site au
 * moment de fabriquer le lien : le bouton ne parle qu'à CE site.
 */
export const SOURCE_BOOKMARKLET = `
(function () {
  var ORIGINE = '__ORIGINE__';
  var CANAL = '__CANAL__';
  var AIDE = '__AIDE__';

  // 1. La fenêtre des abonnements, et rien d'autre. Sans elle, on ne prend
  //    surtout pas « les liens de la page » : le fil de vidéos en est plein.
  var boite = document.querySelector('[data-e2e="follow-info-popup"]');
  if (!boite) {
    var boites = document.querySelectorAll('div[role="dialog"]');
    for (var i = 0; i < boites.length; i++) {
      if (boites[i].querySelector('a[href^="/@"]')) { boite = boites[i]; break; }
    }
  }
  if (!boite) { alert(AIDE); return; }

  // 2. Les liens de profil affichés dans cette fenêtre.
  var liens = boite.querySelectorAll('a[href^="/@"], a[href*="tiktok.com/@"]');
  var vus = {};
  var comptes = [];
  for (var j = 0; j < liens.length; j++) {
    var href = liens[j].getAttribute('href') || '';
    var m = href.match(/@([A-Za-z0-9._]{1,24})/);
    if (!m) continue;
    var p = m[1].toLowerCase();
    if (vus[p]) continue;
    vus[p] = 1;
    comptes.push(p);
  }
  if (!comptes.length) { alert(AIDE); return; }

  // 3. Un onglet Storybloc, et un jeton de session pour que le favori et la
  //    page se reconnaissent. Le jeton vit dans le fragment : il n'est jamais
  //    envoyé au serveur.
  var jeton = String(Math.random()).slice(2) + String(Date.now());
  var onglet = window.open(ORIGINE + '/admin/prospection/importer?source=bouton#j=' + jeton, '_blank');
  if (!onglet) { alert('Autorise les fenêtres surgissantes pour ' + ORIGINE + ', puis reclique.'); return; }

  // 4. La page dit quand elle est prête ; on lui répond, à elle seule.
  var envoye = false;
  function repondre(e) {
    if (e.origin !== ORIGINE) return;
    if (!e.data || e.data.canal !== CANAL || e.data.type !== 'pret' || e.data.jeton !== jeton) return;
    envoye = true;
    onglet.postMessage({ canal: CANAL, type: 'comptes', jeton: jeton, comptes: comptes }, ORIGINE);
    window.removeEventListener('message', repondre);
  }
  window.addEventListener('message', repondre);

  // Si la page ne répond pas, on le dit au lieu d'attendre en silence.
  setTimeout(function () {
    if (!envoye) {
      window.removeEventListener('message', repondre);
      alert('L’onglet Storybloc n’a pas répondu. Vérifie que tu es bien connecté sur ' + ORIGINE + ', puis reclique.');
    }
  }, 20000);
})();
`;

/**
 * L'adresse `javascript:` à glisser dans la barre de favoris.
 *
 * Les commentaires sont retirés et les espaces resserrés — un favori est une
 * seule ligne — puis le tout est encodé, sans quoi les navigateurs coupent
 * l'adresse au premier espace ou guillemet.
 */
export function construireBookmarklet(origine: string, aide: string): string {
  const code = SOURCE_BOOKMARKLET.replace('__ORIGINE__', origine)
    .replace('__CANAL__', CANAL)
    .replace('__AIDE__', aide.replace(/'/g, "\\'"))
    .replace(/^\s*\/\/.*$/gm, '')
    .replace(/\s*\n\s*/g, ' ')
    .trim();
  return `javascript:${encodeURIComponent(code)}`;
}
