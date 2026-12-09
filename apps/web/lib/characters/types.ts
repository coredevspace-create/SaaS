import type { CharacterImageRow, CharacterRow } from '@/lib/supabase/types';

/**
 * Les formes que l'écran affiche. À part, et SANS « server-only », pour la
 * même raison que lib/voices/types.ts : un composant client ne peut pas
 * importer un module marqué server-only, même pour un type.
 */

/** La fiche d'un personnage, telle que l'écran l'affiche. */
export interface Fiche {
  row: CharacterRow;
  /** URL SIGNÉE de l'image courante (une heure), ou null si aucune image. */
  image: string | null;
  /** Les histoires où il apparaît, les plus récentes d'abord. */
  histoires: { id: string; titre: string }[];
}

/** Une image de l'historique, avec son URL signée. */
export interface Historique {
  row: CharacterImageRow;
  url: string | null;
}
