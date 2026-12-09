/**
 * LA RÈGLE DES 90 JOURS, à un seul endroit.
 *
 * Elle est annoncée dans la FAQ, dans les conditions d'utilisation et dans la
 * politique de confidentialité. Trois textes publics : le chiffre ne doit
 * exister qu'une fois, sinon l'un des trois finira par mentir.
 *
 * Ce fichier n'est PAS « server-only » — l'écran d'une vidéo affiche
 * « Disponible jusqu'au … » et calcule donc la même date.
 *
 * Le même nombre existe en base (`retention_days()`), parce que la tâche
 * planifiée et les éventuelles requêtes d'administration en ont besoin.
 * Un test vérifie que les deux sont d'accord.
 */

/** Durée de conservation des fichiers lourds, en jours. */
export const RETENTION_DAYS = 90;

/** Combien de jours avant l'échéance on prévient. */
export const WARNING_DAYS = 7;

const JOUR_MS = 24 * 60 * 60 * 1000;

/** La date à laquelle les fichiers d'un projet seront supprimés. */
export const expiresAt = (createdAt: string | Date): Date =>
  new Date(new Date(createdAt).getTime() + RETENTION_DAYS * JOUR_MS);

/**
 * Jours restants avant la suppression, arrondis vers le haut.
 *
 * Vers le haut, et pas vers le bas : à 23 heures de l'échéance il reste « 1
 * jour », pas « 0 ». Annoncer zéro à quelqu'un qui a encore le temps de
 * télécharger sa vidéo serait faux dans le mauvais sens.
 */
export function daysLeft(createdAt: string | Date, now: Date = new Date()): number {
  return Math.ceil((expiresAt(createdAt).getTime() - now.getTime()) / JOUR_MS);
}

/** Les fichiers sont-ils déjà censés être partis ? */
export const isExpired = (createdAt: string | Date, now: Date = new Date()): boolean =>
  expiresAt(createdAt).getTime() <= now.getTime();

/** Faut-il afficher l'avertissement « télécharge-la » ? */
export const isExpiringSoon = (createdAt: string | Date, now: Date = new Date()): boolean => {
  const j = daysLeft(createdAt, now);
  return j > 0 && j <= WARNING_DAYS;
};

/** « 8 mars 2027 », pour les écrans et les emails. */
export const formatDate = (d: Date): string =>
  d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
