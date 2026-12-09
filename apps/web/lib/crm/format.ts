/**
 * Mises en forme du CRM, sans directive : la page de liste est un composant
 * SERVEUR et appelle compact() directement. Une fonction exportée depuis un
 * module « use client » ne peut pas être appelée ainsi — Next refuse à
 * l'exécution, pas à la compilation. D'où ce module neutre.
 */

/** 128 400 → « 128,4 k ». Un nombre inconnu s'écrit « — », jamais 0. */
export function compact(n: number | null): string {
  if (n === null) return '—';
  return new Intl.NumberFormat('fr-FR', { notation: 'compact', maximumFractionDigits: 1 }).format(n);
}
