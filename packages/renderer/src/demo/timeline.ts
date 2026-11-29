import { buildTimeline, timelineSchema, type CharacterStyle, type ShotSpec, type Timeline } from '@storybloc/shared';
import { CATALOG_VERSION } from '@storybloc/shared';
import { WORDS, NARRATION_MS } from './words.ts';

/**
 * Ce que Claude produit à l'étape 2, écrit à la main pour le spike.
 *
 * Volontairement le PIRE CAS : 24 extras, l'écran-rêve texturé, un push-in et
 * un orbit. Si ça rend au budget, le reste rend au budget.
 */

const CAST: Record<string, CharacterStyle> = {
  moi:    { name: 'Moi',    skin: '#e8b89b', hair: 'short',    hairColor: '#3a2a22', outfitColor: '#3f7fe8', glasses: false },
  mathis: { name: 'Mathis', skin: '#f0c39b', hair: 'curly',    hairColor: '#6b4423', outfitColor: '#e8573f', glasses: false },
  prof:   { name: 'La prof',skin: '#c98f63', hair: 'bob',      hairColor: '#2b2b33', outfitColor: '#2fae6d', glasses: true  },
};

const L1 = "Lundi, Mathis a dit qu'il avait un cheval.";
const L2 = "Mardi, en anglais, il gagnait un concours d'équitation.";
const L3 = 'Jeudi, plus personne ne le croyait.';

const SPECS: ShotSpec[] = [
  {
    shot_id: 's01', line: L1, set: 'classroom_day',
    camera: { type: 'wide', target: 'room', move: 'push_in' },
    characters: [
      { ref: 'moi', pose: 'seated', expression: 'neutral', anchor: 0 },
      { ref: 'mathis', pose: 'seated', expression: 'smile', anchor: 2 },
    ],
    extras: 18, board: null, annotations: [],
  },
  {
    shot_id: 's02', line: L1, set: 'classroom_day',
    camera: { type: 'close_up', target: 'hero', move: 'static' },
    characters: [{ ref: 'mathis', pose: 'seated_hand_up', expression: 'smile', anchor: 2 }],
    extras: 12, board: null, annotations: [],
    fx: { text: 'LUNDI', kind: 'shout', x: 0.5, y: 0.17 },
  },
  {
    shot_id: 's03', line: L2, set: 'classroom_day',
    camera: { type: 'over_shoulder', target: 'board', move: 'push_in' },
    characters: [{ ref: 'moi', pose: 'seated', expression: 'dreamy', anchor: 0 }],
    extras: 24,
    board: { illustration: "un garçon souriant sur un cheval blanc, enclos, soleil", mode: 'svg' },
    annotations: [],
  },
  {
    shot_id: 's04', line: L2, set: 'classroom_day',
    camera: { type: 'close_up', target: 'hero', move: 'static' },
    characters: [{ ref: 'moi', pose: 'seated_slumped', expression: 'dreamy', anchor: 0 }],
    extras: 0, board: null, annotations: [],
    fx: { text: 'Z', kind: 'sleep', x: 0.62, y: 0.33 },
  },
  {
    shot_id: 's05', line: L2, set: 'classroom_day',
    camera: { type: 'medium', target: 'board', move: 'pan' },
    characters: [{ ref: 'prof', pose: 'pointing', expression: 'neutral', anchor: 3 }],
    extras: 24,
    board: { illustration: "un garçon souriant sur un cheval blanc, enclos, soleil", mode: 'svg' },
    annotations: ['circle'],
  },
  {
    shot_id: 's06', line: L3, set: 'classroom_day',
    camera: { type: 'wide', target: 'room', move: 'orbit' },
    characters: [
      { ref: 'moi', pose: 'seated_slumped', expression: 'worried', anchor: 0 },
      { ref: 'mathis', pose: 'seated', expression: 'sad', anchor: 2 },
    ],
    extras: 24, board: null, annotations: [],
  },
  {
    shot_id: 's07', line: L3, set: 'classroom_day',
    camera: { type: 'low_angle', target: 'hero', move: 'push_in' },
    characters: [{ ref: 'moi', pose: 'seated_slumped', expression: 'sad', anchor: 0 }],
    extras: 8, board: null, annotations: [],
    fx: { text: '\u221250 pts', kind: 'value', x: 0.5, y: 0.34 },
  },
];

const shots = buildTimeline(SPECS, WORDS);

export const demoTimeline: Timeline = timelineSchema.parse({
  catalogVersion: CATALOG_VERSION,
  fps: 30,
  width: 1080,
  height: 1920,
  cast: CAST,
  shots,
  words: WORDS,
});

export const DEMO_DURATION_MS = Math.max(NARRATION_MS, shots[shots.length - 1]!.endMs);
