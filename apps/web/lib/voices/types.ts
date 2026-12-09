/**
 * La voix, telle que l'interface la manipule.
 *
 * Ce fichier n'importe RIEN : ni Supabase, ni `server-only`. C'est ce qui
 * permet au sélecteur de voix (un composant client) d'en lire les types et les
 * libellés sans entraîner le client d'administration dans le navigateur.
 *
 * Les lectures en base sont dans lib/data/voices.ts ; l'appel à ElevenLabs
 * dans lib/voices/elevenlabs.ts. Les deux sont réservés au serveur.
 */

export type Genre = 'homme' | 'femme' | 'neutre';
export type Age = 'jeune' | 'adulte' | 'age';

export interface Voix {
  /** L'identifiant ElevenLabs : c'est lui qu'on enregistre dans `projects.voice`. */
  id: string;
  nom: string;
  genre: Genre;
  age: Age;
  description: string | null;
  langue: string;
  /** URL publique de l'échantillon, ou null tant qu'il n'a pas été généré. */
  extrait: string | null;
  active: boolean;
  position: number;
}

/** Libellés français des deux filtres. Un seul endroit, interface et admin comprises. */
export const GENRES: { id: Genre; label: string }[] = [
  { id: 'femme', label: 'Femme' },
  { id: 'homme', label: 'Homme' },
  { id: 'neutre', label: 'Neutre' },
];

export const AGES: { id: Age; label: string }[] = [
  { id: 'jeune', label: 'Jeune' },
  { id: 'adulte', label: 'Adulte' },
  { id: 'age', label: 'Âgée' },
];

export const libelleGenre = (g: Genre) => GENRES.find((x) => x.id === g)?.label ?? g;
export const libelleAge = (a: Age) => AGES.find((x) => x.id === a)?.label ?? a;

/**
 * La voix telle que l'administration la voit : la ligne de base (son uuid, que
 * prennent les actions) et l'état de son échantillon. Le créateur, lui, n'a
 * besoin d'aucun de ces champs.
 */
export interface VoixAdministree extends Voix {
  rowId: string;
  genereLe: string | null;
  modele: string | null;
}
