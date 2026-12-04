import type { ProspectStatus } from '@/lib/supabase/types';

/**
 * Les statuts, dans l'ordre du parcours de prospection.
 *
 * Dans un module à part, sans `server-only` : la liste est affichée dans des
 * composants client (filtres, menu de changement de statut) autant que côté
 * serveur. L'importer depuis lib/data/crm.ts aurait tiré le client Supabase
 * serveur jusque dans le navigateur.
 */
export const PROSPECT_STATUSES: ProspectStatus[] = [
  // « À qualifier » arrive en tête : c'est l'état des fiches importées en
  // masse, celles qui n'ont pas encore été regardées.
  'a_qualifier',
  'nouveau',
  'a_contacter',
  'contacte',
  'en_attente',
  'interesse',
  'accepte',
  'refuse',
  'sans_reponse',
];
