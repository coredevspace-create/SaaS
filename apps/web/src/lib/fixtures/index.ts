// FIXTURE — données de démonstration.
// Tout ce fichier disparaît quand le worker et Supabase alimentent l'app.
// Les types viennent de @storybloc/shared : les fixtures ne peuvent donc pas
// diverger du vrai modèle sans casser la compilation.
import {
  IMPLEMENTED_SETS,
  SETS as ALL_SETS,
  SET_LABELS,
  isImplementedSet,
  type CharacterStyle,
} from '@storybloc/shared';

export type VideoStatus = 'ready' | 'rendering' | 'storyboard' | 'failed';

export type VideoRow = {
  id: string;
  title: string;
  status: VideoStatus;
  durationS: number;
  createdAt: string;
  progress?: number;
  /** Requis pour estimer le temps restant depuis l'avancement réel. */
  startedAt?: string;
};

// FIXTURE
export const VIDEOS: VideoRow[] = [
  { id: 'v_8f21', title: "Le mensonge de Mathis", status: 'ready', durationS: 60, createdAt: '2026-11-29T14:02:00Z' },
  { id: 'v_7b04', title: "La chaise qui grince", status: 'rendering', durationS: 60, createdAt: '2026-11-30T09:18:00Z', progress: 62, startedAt: new Date(Date.now() - 95_000).toISOString() },
  { id: 'v_6a93', title: "Personne ne m'a cru", status: 'storyboard', durationS: 30, createdAt: '2026-11-30T08:41:00Z' },
  { id: 'v_5c17', title: "Le dernier jour de cours", status: 'ready', durationS: 90, createdAt: '2026-11-28T19:30:00Z' },
  { id: 'v_4d55', title: "Mon voisin de table", status: 'ready', durationS: 60, createdAt: '2026-11-27T11:12:00Z' },
  { id: 'v_3e21', title: "La photo de classe", status: 'failed', durationS: 60, createdAt: '2026-11-26T16:45:00Z' },
];

// FIXTURE
export const CREDITS = { balance: 46, monthly: 60, plan: 'Créateur' };

// FIXTURE
export const CHARACTERS: (CharacterStyle & { id: string })[] = [
  { id: 'c_moi',    name: 'Moi',      skin: '#e8b89b', hair: 'short',    hairColor: '#3a2a22', outfitColor: '#3f7fe8', glasses: false },
  { id: 'c_lina',   name: 'Lina',     skin: '#c98f63', hair: 'ponytail', hairColor: '#2b2b33', outfitColor: '#d6568f', glasses: false },
  { id: 'c_mathis', name: 'Mathis',   skin: '#f0c39b', hair: 'curly',    hairColor: '#6b4423', outfitColor: '#e8573f', glasses: false },
  { id: 'c_prof',   name: 'La prof',  skin: '#8d5a3b', hair: 'bob',      hairColor: '#2b2b33', outfitColor: '#2fae6d', glasses: true  },
];

// FIXTURE — scènes de l'éditeur de storyboard.
export const SCENES = [
  { id: 's01', line: "Lundi, Mathis a dit qu'il avait un cheval.", camera: 'Plan large', set: 'Salle de classe', startMs: 0,    endMs: 1393, chars: ['Moi', 'Mathis'] },
  { id: 's02', line: "Lundi, Mathis a dit qu'il avait un cheval.", camera: 'Gros plan',  set: 'Salle de classe', startMs: 1393, endMs: 2786, chars: ['Mathis'] },
  { id: 's03', line: "Mardi, en anglais, il gagnait un concours d'équitation.", camera: 'Par-dessus l’épaule', set: 'Salle de classe', startMs: 2786, endMs: 3874, chars: ['Moi'] },
  { id: 's04', line: "Mardi, en anglais, il gagnait un concours d'équitation.", camera: 'Gros plan', set: 'Salle de classe', startMs: 3874, endMs: 4961, chars: ['Moi'] },
  { id: 's05', line: "Mardi, en anglais, il gagnait un concours d'équitation.", camera: 'Plan moyen', set: 'Salle de classe', startMs: 4961, endMs: 6049, chars: ['La prof'] },
  { id: 's06', line: "Jeudi, plus personne ne le croyait.", camera: 'Plan large', set: 'Salle de classe', startMs: 6049, endMs: 6949, chars: ['Moi', 'Mathis'] },
  { id: 's07', line: "Jeudi, plus personne ne le croyait.", camera: 'Contre-plongée', set: 'Salle de classe', startMs: 6949, endMs: 7848, chars: ['Moi'] },
];

export const VOICES = [
  { id: 'guillaume', name: 'Guillaume', desc: 'Narration intime, rythme posé' },
  { id: 'lea',       name: 'Léa',       desc: 'Jeune, énergique' },
  { id: 'hugo',      name: 'Hugo',      desc: 'Grave, mystère' },
];

export const TONES = [
  { id: 'emouvant',   label: 'Émouvant' },
  { id: 'drole',      label: 'Drôle' },
  { id: 'mystere',    label: 'Mystère' },
  { id: 'revelation', label: 'Révélation' },
  { id: 'lecon',      label: 'Leçon de vie' },
];

// Dérivé du moteur, pas d'une liste à part : proposer un décor que le moteur
// ne sait pas dessiner produit silencieusement une salle de classe.
// Les décors à venir sont affichés désactivés plutôt que cachés — l'utilisateur
// voit ce qui arrive sans pouvoir le choisir.
export const SETS = [
  ...IMPLEMENTED_SETS.map((id) => ({ id, label: SET_LABELS[id], soon: false })),
  ...ALL_SETS.filter((id) => !isImplementedSet(id))
             .map((id) => ({ id, label: SET_LABELS[id], soon: true })),
];
