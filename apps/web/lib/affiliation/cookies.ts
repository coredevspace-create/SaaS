/**
 * Cookies de parrainage.
 *
 * Trois cookies première partie, et rien d'autre : le code de l'affilié, un
 * identifiant de visiteur tiré au hasard, et la date du clic. Pas d'adresse
 * IP, pas d'empreinte de navigateur, aucun service tiers. Ce sont des
 * cookies fonctionnels : sans eux, le créateur qui a amené quelqu'un ne peut
 * pas être payé.
 *
 * `httpOnly` : le JavaScript de la page n'a aucune raison de les lire, et un
 * script injecté ne doit pas pouvoir réécrire une attribution.
 */
export const COOKIE_REF = 'sbloc_ref';
export const COOKIE_VISITEUR = 'sbloc_vid';
export const COOKIE_CLIC = 'sbloc_ref_at';

/** Forme d'un code d'affiliation, identique à la contrainte SQL. */
export const CODE_VALIDE = /^[a-z0-9][a-z0-9-]{2,31}$/;

export const normaliserCode = (brut: string | null | undefined): string | null => {
  const code = brut?.trim().toLowerCase() ?? '';
  return CODE_VALIDE.test(code) ? code : null;
};

/** Durée de vie des cookies : la fenêtre d'attribution par défaut. */
export const JOURS_ATTRIBUTION = 30;
