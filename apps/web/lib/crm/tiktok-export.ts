/**
 * Lecture de l'export officiel « Télécharger tes données » de TikTok.
 *
 * AUCUNE requête vers TikTok ici : on lit un fichier que l'utilisateur a
 * déjà, rien d'autre. Le fichier n'est pas conservé — il n'est même pas
 * envoyé : il est lu dans le navigateur, et seuls les pseudos retenus partent
 * au serveur, qui décide ensuite de ce qui est créé.
 *
 * Pourquoi dans le navigateur plutôt que sur le serveur : un export JSON
 * complet pèse couramment plusieurs dizaines de méga-octets, et l'hébergement
 * limite le corps d'une requête à quelques méga-octets. Téléverser l'archive
 * échouerait pour la plupart des comptes. La décision — ce qui est valide, ce
 * qui existe déjà, ce qui est créé — reste entièrement côté serveur.
 *
 * Le format de l'export change d'une version à l'autre : clés en anglais ou
 * traduites, liste sous « Activity », « Your Activity » ou à la racine,
 * pseudo sous « UserName » ou seulement sous un lien. On ne code donc pas un
 * chemin en dur, on CHERCHE la liste des abonnements.
 */
// Extension explicite : ce module est couvert par `npm test`, qui l'exécute
// dans Node sans bundler — et le résolveur ESM de Node exige l'extension.
import { normaliserHandle } from './handles.ts';

export interface Abonnement {
  /** Ce que le fichier contenait, tel quel. Sert aux messages d'erreur. */
  brut: string;
  handle: string;
  /** Date d'abonnement, telle que donnée par l'export, ou null. */
  followedAt: string | null;
}

export type Lecture =
  | { ok: true; abonnements: Abonnement[]; illisibles: string[]; chemin: string; lus: number }
  | { ok: false; raison: string };

export const MARCHE_A_SUIVRE =
  'Dans l’application TikTok : Profil → ☰ → Paramètres et confidentialité → Compte → ' +
  'Télécharger tes données → Toutes les données, format JSON. Le fichier arrive par mail ' +
  'ou dans l’onglet « Télécharger » quelques heures plus tard.';

/* ------------------------------------------------------------------ */
/*  Recherche de la liste dans un JSON de forme inconnue               */
/* ------------------------------------------------------------------ */

/** Clé comparable : minuscules, sans espaces ni ponctuation. */
const cle = (k: string) => k.toLowerCase().replace(/[^a-z0-9]/g, '');

// Anglais et français : l'export est parfois traduit selon la langue du
// compte au moment de la demande.
const CLES_PSEUDO = new Set([
  'username', 'user', 'account', 'handle', 'uniqueid', 'accountname',
  'nomdutilisateur', 'pseudo', 'identifiant', 'compte',
]);
const CLES_LIEN = new Set(['link', 'userlink', 'url', 'profileurl', 'profilelink', 'sharelink', 'lien']);
const CLES_DATE = new Set(['date', 'time', 'timestamp', 'createtime', 'followdate', 'datetime', 'heure']);

/** Un horodatage peut arriver en nombre : on le rend tel quel, en texte. */
function premiereValeur(o: Record<string, unknown>, cles: Set<string>): string | null {
  for (const [k, v] of Object.entries(o)) {
    if (!cles.has(cle(k))) continue;
    if (typeof v === 'string' && v.trim()) return v.trim();
    if (typeof v === 'number' && Number.isFinite(v)) return String(v);
  }
  return null;
}

/** « Following », « Following List », « Abonnements »… */
const abonnements = (k: string) => k.includes('following') || k.includes('abonnement');

/** « Follower(s) », « Fans », « Abonnés » — mais pas « Abonnements ». */
const abonnes = (k: string) => k.includes('follower') || k.includes('fans') || (k.includes('abonne') && !k.includes('abonnement'));

/**
 * Parcourt le JSON et retient le plus grand tableau d'objets dont le chemin
 * parle d'abonnements — « Following », « Following List », « Abonnements »…
 * et JAMAIS « Follower », qui est la liste inverse.
 */
function trouverListe(racine: unknown): { chemin: string; items: Record<string, unknown>[] } | null {
  let meilleur: { chemin: string; items: Record<string, unknown>[] } | null = null;
  const pile: { valeur: unknown; chemin: string[] }[] = [{ valeur: racine, chemin: [] }];
  let visites = 0;

  while (pile.length) {
    const { valeur, chemin } = pile.pop()!;
    // Un export complet est gros : on borne le parcours plutôt que de figer
    // l'onglet sur un fichier inattendu.
    if (++visites > 200_000 || chemin.length > 12) continue;

    if (Array.isArray(valeur)) {
      const objets = valeur.filter((x): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x));
      const parle = chemin.some((k) => abonnements(cle(k)));
      // « Follower List » / « Abonnés » est la liste INVERSE : jamais celle-ci.
      const inverse = chemin.some((k) => abonnes(cle(k)));
      if (objets.length && parle && !inverse) {
        const lisible = objets.some((o) => premiereValeur(o, CLES_PSEUDO) || premiereValeur(o, CLES_LIEN));
        if (lisible && (!meilleur || objets.length > meilleur.items.length)) {
          meilleur = { chemin: chemin.join(' › '), items: objets };
        }
      }
      // Les tableaux de tableaux existent ; on continue à descendre.
      for (const v of valeur) if (v && typeof v === 'object') pile.push({ valeur: v, chemin });
      continue;
    }

    if (valeur && typeof valeur === 'object') {
      for (const [k, v] of Object.entries(valeur as Record<string, unknown>)) {
        if (v && typeof v === 'object') pile.push({ valeur: v, chemin: [...chemin, k] });
      }
    }
  }
  return meilleur;
}

/* ------------------------------------------------------------------ */
/*  Point d'entrée JSON                                                */
/* ------------------------------------------------------------------ */

export function lireJsonExport(racine: unknown): Lecture {
  if (!racine || typeof racine !== 'object') {
    return { ok: false, raison: `Ce fichier ne contient pas de données TikTok lisibles. ${MARCHE_A_SUIVRE}` };
  }

  const liste = trouverListe(racine);
  if (!liste) {
    return {
      ok: false,
      raison:
        'Ce fichier ne contient pas ta liste d’abonnements. Elle manque quand l’export a été ' +
        `demandé « par catégorie » sans cocher l’activité. ${MARCHE_A_SUIVRE}`,
    };
  }

  const abonnements: Abonnement[] = [];
  const illisibles: string[] = [];
  const vus = new Set<string>();

  for (const item of liste.items) {
    const brut = premiereValeur(item, CLES_PSEUDO) ?? premiereValeur(item, CLES_LIEN) ?? '';
    const handle = normaliserHandle(brut);
    if (!handle) {
      if (brut) illisibles.push(brut);
      continue;
    }
    // Doublon interne au fichier : le premier gagne, avec sa date.
    if (vus.has(handle)) continue;
    vus.add(handle);
    abonnements.push({ brut, handle, followedAt: normaliserDate(premiereValeur(item, CLES_DATE)) });
  }

  if (abonnements.length === 0) {
    return {
      ok: false,
      raison:
        `La liste d’abonnements a été trouvée (${liste.items.length} entrées) mais aucun pseudo ` +
        'n’a pu en être lu. Le format a peut-être changé — envoie-moi un extrait du fichier.',
    };
  }

  return { ok: true, abonnements, illisibles, chemin: liste.chemin, lus: liste.items.length };
}

/**
 * TikTok écrit « 2026-01-02 10:00:00 », parfois avec un fuseau, parfois un
 * horodatage en secondes. On ne garde que ce qu'on sait lire : une date
 * fausse serait pire que pas de date.
 */
function normaliserDate(v: string | null): string | null {
  if (!v) return null;
  if (/^\d{9,10}$/.test(v)) return new Date(Number(v) * 1000).toISOString();
  if (/^\d{12,13}$/.test(v)) return new Date(Number(v)).toISOString();
  // « 2026-01-02 10:00:00 » n'est pas de l'ISO : le T manque, le fuseau aussi.
  const iso = v.includes('T') ? v : v.replace(' ', 'T');
  const d = new Date(/[zZ]|[+-]\d{2}:?\d{2}$/.test(iso) ? iso : `${iso}Z`);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

/* ------------------------------------------------------------------ */
/*  Point d'entrée fichier (.zip ou .json)                             */
/* ------------------------------------------------------------------ */

export async function lireFichierExport(nom: string, data: Uint8Array): Promise<Lecture> {
  const estZip = data.byteLength > 4 && data[0] === 0x50 && data[1] === 0x4b;
  const minuscule = nom.toLowerCase();

  if (estZip) {
    const { lireZip } = await import('./zip.ts');
    let entrees;
    try {
      entrees = lireZip(data);
    } catch {
      return { ok: false, raison: `Cette archive n’a pas pu être ouverte. ${MARCHE_A_SUIVRE}` };
    }
    const json = entrees.filter((e) => e.nom.toLowerCase().endsWith('.json'));
    if (json.length === 0) {
      const txt = entrees.some((e) => e.nom.toLowerCase().endsWith('.txt'));
      return {
        ok: false,
        raison: txt
          ? `Cette archive est un export au format TXT : il ne contient pas la liste exploitable. Refais l’export en choisissant JSON. ${MARCHE_A_SUIVRE}`
          : `Cette archive ne contient aucun fichier JSON. ${MARCHE_A_SUIVRE}`,
      };
    }
    // Le fichier principal d'abord ; sinon on essaie les autres.
    json.sort((a, b) => score(b.nom) - score(a.nom) || b.taille - a.taille);
    let derniere: Lecture = { ok: false, raison: `Aucune liste d’abonnements dans cette archive. ${MARCHE_A_SUIVRE}` };
    for (const e of json.slice(0, 8)) {
      try {
        const lecture = lireJsonExport(JSON.parse(new TextDecoder().decode(await e.lire())));
        if (lecture.ok) return lecture;
        derniere = lecture;
      } catch {
        /* entrée illisible : on essaie la suivante */
      }
    }
    return derniere;
  }

  if (minuscule.endsWith('.txt')) {
    return {
      ok: false,
      raison: `Ceci est un export au format TXT. Refais l’export en choisissant JSON. ${MARCHE_A_SUIVRE}`,
    };
  }

  try {
    return lireJsonExport(JSON.parse(new TextDecoder().decode(data)));
  } catch {
    return {
      ok: false,
      raison: `Ce fichier n’est ni une archive ZIP ni un JSON lisible. ${MARCHE_A_SUIVRE}`,
    };
  }
}

const score = (nom: string) => {
  const n = nom.toLowerCase();
  if (n.includes('user_data')) return 3;
  if (n.includes('following') || n.includes('activity')) return 2;
  return 1;
};
