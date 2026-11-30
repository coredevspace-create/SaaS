import 'server-only';
import type { Viewer } from './viewer';

/**
 * Données du MODE APERÇU (STORYBLOC_FIXTURES=1, Supabase non configuré).
 * Elles servent à voir et tester l'interface sans backend ; un bandeau le
 * signale sur chaque page. Aucune action d'écriture n'aboutit dans ce mode.
 */
export const FIXTURE_VIEWER: Viewer = {
  id: '00000000-0000-4000-8000-000000000001',
  email: 'lea@exemple.fr',
  displayName: 'Léa Martin',
  plan: 'createur',
  birthDate: '2001-04-12',
  balance: 14,
  isAdmin: true,
  fixture: true,
};
