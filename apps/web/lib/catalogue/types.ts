import type { CharacterStyle } from '@storybloc/shared';

/**
 * Les formes du catalogue, côté écran. Fichier SANS « server-only » : la
 * grille de sélection est un composant client (voir lib/voices/types.ts pour
 * la même raison).
 */

export const GENRES = ['fille', 'garcon', 'femme', 'homme', 'autre'] as const;
export const AGES = ['enfant', 'ado', 'adulte', 'senior'] as const;

export type Genre = (typeof GENRES)[number];
export type Age = (typeof AGES)[number];

/** Les réglages du moteur, sans le nom : le nom vient de l'utilisateur. */
export type Reglages = Omit<CharacterStyle, 'name'>;

/** Une entrée du catalogue, telle que la grille de sélection l'affiche. */
export interface Modele {
  id: string;
  slug: string;
  /** Nom par défaut, que l'utilisateur remplace par le sien. */
  nom: string;
  genre: Genre;
  age: Age;
  /** URL PUBLIQUE de l'image, ou null si elle n'a pas encore été déposée. */
  image: string | null;
  reglages: Reglages;
  /** Voix suggérée (identifiant ElevenLabs), ou null. */
  voix: string | null;
}

/** Une entrée vue depuis l'administration : tout, y compris les inactives. */
export interface ModeleAdministre extends Modele {
  active: boolean;
  position: number;
  /** Le « bucket/chemin » brut, pour savoir s'il y a une image à remplacer. */
  imagePath: string | null;
  modifieLe: string;
}
