/**
 * Pseudo TikTok canonique — le JUMEAU de normalize_tiktok_handle() en SQL.
 *
 * Les deux doivent répondre la même chose, toujours : c'est la base qui
 * arbitre les doublons, et une interface qui normaliserait autrement
 * annoncerait « 37 nouveaux » puis en créerait 35. `handles.test.ts` rejoue
 * les deux sur la même liste d'entrées.
 *
 * Ni « server-only » ni « use client » : le navigateur s'en sert pour
 * dédoublonner avant d'envoyer, le serveur pour afficher, la base pour
 * trancher.
 */

/** Ce que TikTok autorise : lettres, chiffres, point, tiret bas, 24 au plus. */
const PSEUDO = /^[a-z0-9._]{1,24}$/;

/**
 * Renvoie le pseudo canonique, ou null si l'entrée n'en désigne pas un.
 *
 * Accepte « pseudo », « @pseudo », « tiktok.com/@pseudo?lang=fr », une URL
 * complète de profil ou de vidéo, dans n'importe quelle casse.
 *
 * Refuse les liens courts (vm.tiktok.com/XXXX) : le pseudo n'y est pas, et
 * aller le chercher demanderait une requête vers TikTok — ce que ni l'import
 * ni le bouton du navigateur n'ont le droit de faire.
 */
export function normaliserHandle(entree: string | null | undefined): string | null {
  const v = (entree ?? '').trim().toLowerCase();
  // Une URL de profil : on ne garde que ce qui suit le dernier « /@ ».
  const sansUrl = /tiktok\.com\/@/.test(v) ? v.replace(/^.*tiktok\.com\/@/, '') : v;
  const sansArobase = sansUrl.replace(/^@+/, '');
  // Tout ce qui suit un /, ?, # ou & n'est plus le pseudo. L'espace, lui,
  // n'est PAS un séparateur : « deux mots » n'est pas le compte « deux ».
  const coupe = sansArobase.replace(/[/?#&].*$/, '');
  return PSEUDO.test(coupe) ? coupe : null;
}

/**
 * Dédoublonne une liste en gardant le PREMIER de chaque pseudo, et met de
 * côté ce qui n'est pas lisible. Même règle que la fonction SQL, pour que
 * l'aperçu montre exactement ce qui sera créé.
 */
export function dedoublonner<T>(
  entrees: T[],
  pseudoDe: (e: T) => string | null | undefined,
): { retenus: { handle: string; entree: T }[]; illisibles: T[] } {
  const vus = new Set<string>();
  const retenus: { handle: string; entree: T }[] = [];
  const illisibles: T[] = [];
  for (const entree of entrees) {
    const handle = normaliserHandle(pseudoDe(entree));
    if (!handle) {
      illisibles.push(entree);
      continue;
    }
    if (vus.has(handle)) continue;
    vus.add(handle);
    retenus.push({ handle, entree });
  }
  return { retenus, illisibles };
}
