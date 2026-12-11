/**
 * Ce que le tableau de la classe sait dessiner.
 *
 * Les MOTS vivent ici et les TRAITS vivent dans le moteur de rendu, parce que
 * deux étapes très éloignées en ont besoin : la validation du plan de tournage,
 * qui doit refuser un plan sur un tableau que le moteur ne saurait pas
 * illustrer, et le moteur lui-même au moment de peindre la craie. Avant, seul
 * le moteur savait, et il le découvrait trop tard : le plan passait toutes les
 * validations, puis rendait une ardoise vide pendant trois secondes.
 *
 * Le vocabulaire est petit et le restera : il tient la place jusqu'à ce que la
 * mise en scène écrive elle-même le dessin, seule façon d'illustrer une
 * histoire quelconque.
 */

export const MOTS_TABLEAU: Record<string, string[]> = {
  cheval: ['cheval', 'chevaux', 'poney', 'jument', 'etalon'],
  soleil: ['soleil', 'ensoleille'],
  maison: ['maison', 'cabane', 'chalet', 'villa', 'immeuble'],
  arbre: ['arbre', 'foret', 'chene', 'sapin', 'pommier'],
  etoile: ['etoile', 'etoiles', 'star'],
  coeur: ['coeur', 'amour', 'amoureux', 'amoureuse'],
  voiture: ['voiture', 'auto', 'bagnole', 'camion', 'bus'],
  nuage: ['nuage', 'nuages', 'ciel', 'orage', 'pluie'],
  fleur: ['fleur', 'fleurs', 'rose', 'tulipe', 'jardin'],
  poisson: ['poisson', 'poissons', 'mer', 'ocean', 'requin'],
  chat: ['chat', 'chaton', 'minou'],
  chien: ['chien', 'chiot', 'toutou'],
  gateau: ['gateau', 'anniversaire', 'bougie', 'bougies'],
  argent: ['argent', 'euro', 'euros', 'billet', 'riche', 'fortune', 'piece'],
  trophee: ['trophee', 'coupe', 'medaille', 'champion', 'victoire', 'gagne'],
  fusee: ['fusee', 'espace', 'planete', 'astronaute', 'lune'],
  barriere: ['barriere', 'enclos', 'cloture', 'ferme', 'pre', 'prairie', 'champ'],
  ballon: ['ballon', 'foot', 'football', 'basket', 'sport', 'match'],
};

/** Les sujets dessinables, pour les dire à la mise en scène. */
export const SUJETS_TABLEAU = Object.keys(MOTS_TABLEAU);

const norm = (s: string) =>
  s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]/g, ' ');

/** Les entrées du vocabulaire citées par la description, dans l'ordre du texte. */
export function sujetsTableau(description: string): string[] {
  const texte = ` ${norm(description)} `;
  const trouves: { cle: string; at: number }[] = [];
  for (const [cle, mots] of Object.entries(MOTS_TABLEAU)) {
    let best = -1;
    for (const mot of mots) {
      const at = texte.indexOf(` ${mot} `);
      if (at !== -1 && (best === -1 || at < best)) best = at;
    }
    if (best !== -1) trouves.push({ cle, at: best });
  }
  // Trois sujets au maximum : au-delà, le tableau devient une planche
  // d'encyclopédie et plus personne ne lit l'histoire.
  return trouves.sort((a, b) => a.at - b.at).slice(0, 3).map((t) => t.cle);
}

/**
 * Durée maximale d'un plan dont la caméra vise le tableau.
 *
 * Une ardoise, même illustrée, n'a rien à raconter : au-delà d'une seconde et
 * demie le spectateur décroche. Relevé sur les vidéos de référence, où aucun
 * insert de ce genre ne dépasse ce seuil.
 */
export const BOARD_MAX_MS = 1500;
