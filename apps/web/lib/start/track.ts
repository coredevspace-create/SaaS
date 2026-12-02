/**
 * Événements produit.
 *
 * Ne fait RIEN tant qu'aucune clé PostHog n'est configurée : pas d'erreur
 * console, pas de requête, pas de dépendance chargée pour rien. Le jour où la
 * clé arrive, c'est le seul fichier à modifier.
 */
type Props = Record<string, string | number | boolean | null | undefined>;

const KEY = process.env.NEXT_PUBLIC_POSTHOG_KEY ?? '';

export function track(event: string, props: Props = {}) {
  if (!KEY) return;
  if (typeof window === 'undefined') return;
  const ph = (window as unknown as { posthog?: { capture: (e: string, p?: Props) => void } }).posthog;
  ph?.capture(event, props);
}

export const EVENTS = {
  stepViewed: 'start_step_viewed',
  optionPicked: 'start_option_picked',
  paywallViewed: 'start_paywall_viewed',
  planClicked: 'start_plan_clicked',
} as const;
