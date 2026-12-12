import type { ProjectInput, Script, StagingWire } from '@storybloc/shared';

/**
 * Jeu de données écrit à la main : un script de 30 s et sa mise en scène,
 * valides. Sert aux tests du pipeline, et à tester voix + timeline + rendu
 * sans appeler Claude (`--script` / `--staging` du CLI).
 */

export const INPUT: ProjectInput = {
  idea: "Un élève ment en disant qu'il a un cheval, et toute la classe finit par le croire.",
  durationS: 30,
  tone: 'drole',
  language: 'fr',
  recurring: [
    {
      ref: 'moi',
      role: 'le narrateur, élève de 4e un peu rêveur',
      style: {
        name: 'Moi', skin: '#e8b89b', hair: 'short', hairColor: '#3a2a22', outfitColor: '#3f7fe8',
        glasses: false, outfit: 'hoodie', accessory: 'none', lashes: false, lipstick: false,
      },
    },
  ],
};

// 90 mots pour 30 s (fourchette 82-98 à 3 mots/s).
export const LINES: Script['lines'] = [
  { text: "Lundi, j'ai dit à toute la classe que j'avais un cheval.", beat: 'accroche' },
  { text: "C'était faux, évidemment, j'habite au troisième étage.", beat: 'contexte' },
  { text: 'Mardi, Mathis voulait voir une photo de lui.', beat: 'contexte' },
  { text: "J'ai dessiné un cheval blanc pendant tout le cours d'anglais.", beat: 'tension' },
  { text: 'Mercredi, la prof a demandé son nom devant tout le monde.', beat: 'tension' },
  { text: "J'ai répondu Tonnerre, sans réfléchir une seule seconde.", beat: 'tension' },
  { text: 'Toute la classe a applaudi, même Mathis.', beat: 'tension' },
  { text: 'Jeudi, Mathis est venu me voir avec une selle.', beat: 'chute' },
  { text: "Son père vend la sienne, et maintenant il faut que j'achète un cheval.", beat: 'chute' },
  { text: "Quelqu'un a un cheval à vendre ?", beat: 'boucle' },
];

export const SCRIPT: Script = {
  title: 'Le cheval imaginaire',
  lines: LINES,
  characters: [
    { ref: 'moi', name: 'Moi', role: 'le narrateur, menteur maladroit' },
    { ref: 'mathis', name: 'Mathis', role: 'camarade curieux et insistant' },
    { ref: 'la_prof', name: 'Mme Roux', role: "prof d'anglais sévère" },
  ],
  description: "J'ai menti sur un cheval. Je n'aurais pas dû.",
  hashtags: ['histoire', 'college', 'mensonge'],
};

export type WireShot = StagingWire['shots'][number];
export const shot = (line: number, over: Partial<WireShot> = {}): WireShot => ({
  line,
  set: 'classroom_day',
  camera: { type: 'close_up', target: 'hero', move: 'static' },
  characters: [{ ref: 'moi', pose: 'seated', expression: 'neutral', anchor: 0 }],
  extras: 4,
  board: null,
  annotations: [],
  headline: null,
  fx: null,
  ...over,
});

export const GOOD_STAGING: StagingWire = {
  cast: [
    // Claude tente de repeindre le récurrent : doit être ignoré.
    { ref: 'moi', skin: '#000000', hair: 'buzz', hairColor: '#000000', outfitColor: '#000000', glasses: true, outfit: 'tshirt', accessory: 'none', lashes: false, lipstick: false },
    { ref: 'mathis', skin: '#f0c39b', hair: 'curly', hairColor: '#6b4423', outfitColor: '#e8573f', glasses: false, outfit: 'hoodie', accessory: 'cap', lashes: false, lipstick: false },
    { ref: 'la_prof', skin: '#c98f63', hair: 'bob', hairColor: '#2b2b33', outfitColor: '#2fae6d', glasses: true, outfit: 'dress', accessory: 'none', lashes: true, lipstick: true },
  ],
  shots: [
    shot(0, { camera: { type: 'low_angle', target: 'hero', move: 'push_in' }, fx: { text: 'LUNDI', kind: 'shout', x: 0.5, y: 0.2 } }),
    shot(0, { camera: { type: 'wide', target: 'room', move: 'orbit' }, extras: 20 }),
    shot(1),
    shot(2, { characters: [{ ref: 'mathis', pose: 'seated_hand_up', expression: 'smile', anchor: 2 }] }),
    shot(3, {
      camera: { type: 'over_shoulder', target: 'board', move: 'push_in' },
      board: { illustration: 'un cheval blanc dans un pré, soleil', mode: 'svg' },
      annotations: ['hearts'],
    }),
    shot(4, { characters: [{ ref: 'la_prof', pose: 'pointing', expression: 'angry', anchor: 3 }] }),
    shot(5, { fx: { text: 'TONNERRE', kind: 'shout', x: 0.5, y: 0.3 } }),
    shot(6, { camera: { type: 'wide', target: 'room', move: 'pan' }, extras: 22, characters: [{ ref: 'moi', pose: 'seated', expression: 'smile', anchor: 0 }] }),
    shot(7, {
      characters: [
        { ref: 'mathis', pose: 'standing', expression: 'smile', anchor: 3 },
        { ref: 'moi', pose: 'seated', expression: 'surprised', anchor: 0 },
      ],
    }),
    shot(8, { fx: { text: '−1500 €', kind: 'value', x: 0.5, y: 0.3 } }),
    shot(9, { camera: { type: 'low_angle', target: 'hero', move: 'push_in' }, characters: [{ ref: 'moi', pose: 'hands_on_head', expression: 'worried', anchor: 0 }] }),
  ],
};

