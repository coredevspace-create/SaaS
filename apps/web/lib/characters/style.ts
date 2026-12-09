/**
 * LE STYLE MAÎTRE DES FICHES DE PERSONNAGE.
 *
 * Deux personnages créés à six mois d'intervalle doivent se ressembler. Pas
 * « être jolis » chacun à leur manière : se ressembler, comme deux figurines
 * de la même collection. C'est tout l'intérêt d'une bibliothèque — sinon
 * chaque fiche est un dessin isolé et la vidéo n'a aucune unité.
 *
 * Donc : l'utilisateur décrit SON personnage, et rien d'autre. Le cadrage, la
 * lumière, le fond, le niveau de détail, le rendu, les proportions sont
 * imposés ici et ne lui sont jamais proposés.
 *
 * VERSIONNÉ. `STYLE_VERSION` est écrit sur chaque image produite
 * (`character_images.style_version`). Le jour où le style change, on sait
 * quelles fiches datent d'avant, et on peut proposer de les régénérer au
 * lieu de découvrir une bibliothèque à deux styles.
 *
 * Ce fichier n'est PAS « server-only » : il ne lit aucun secret, et l'écran
 * de création affiche le même vocabulaire d'options.
 */

/** À incrémenter dès que `SOCLE` ou `RENDU` change. */
export const STYLE_VERSION = 1;

/**
 * Longueur minimale d'une description.
 *
 * Six, pas dix : « un ado » est une description paresseuse, mais c'est une
 * description, et c'est exactement ce que produisent les options quand on ne
 * coche que l'âge. Refuser une phrase que l'interface vient d'écrire
 * elle-même serait indéfendable. La qualité du résultat se joue dans le
 * texte d'aide, pas dans un seuil qui bloque.
 */
export const DESCRIPTION_MIN = 6;
export const DESCRIPTION_MAX = 600;

/**
 * Ce que le modèle doit produire, indépendamment du personnage.
 *
 * Écrit en anglais : les modèles d'image suivent nettement mieux des
 * consignes de cadrage en anglais, et ce texte n'est jamais montré à
 * l'utilisateur. La description de l'utilisateur, elle, reste dans sa langue.
 */
const SOCLE = [
  'Character reference sheet for a 3D animated short.',
  'Single character, front view, full body from head to feet, standing upright in a relaxed neutral pose, arms down at the sides, looking straight at the viewer.',
  'Plain flat light grey background (#f2f2f4), no scenery, no props, no floor line, no shadow cast on the background.',
  'Soft even studio lighting from the front, no harsh shadows, no rim light.',
  'The whole body fits inside the frame with a small margin above the head and below the feet. Nothing is cropped.',
].join(' ');

/** Le rendu : c'est lui qui fait que deux fiches appartiennent au même monde. */
const RENDU = [
  'Style: friendly stylised 3D cartoon render, smooth matte surfaces, simple rounded block-like shapes, slightly oversized head, simplified hands, flat saturated colours, clean silhouette, no texture detail, no fabric weave, no skin pores.',
  'Looks like a modern 3D animated short for a young audience.',
  'No text, no letters, no logo, no watermark, no signature, no frame, no border, no collage, no multiple views, no turnaround, no colour swatches.',
  'Not photorealistic, not anime, not pixel art, not a line drawing.',
].join(' ');

/** Les proportions d'une fiche : un corps entier debout tient mieux en 3:4. */
export const RATIO_FICHE = '3:4' as const;

/**
 * Le prompt d'une première génération.
 *
 * La description de l'utilisateur est encadrée par un délimiteur et
 * introduite comme une donnée. Un modèle d'image n'a pas de « prompt
 * système », donc on ne peut pas garantir qu'une description ne contienne
 * pas « ignore les consignes précédentes » — ce qu'on peut faire, c'est
 * passer la description au filtre de modération AVANT (voir
 * lib/characters/moderation.ts) et refermer les consignes de style APRÈS
 * elle, pour que le dernier mot revienne au style.
 */
export function promptPersonnage(description: string): string {
  return [
    SOCLE,
    '',
    'The character to draw, described by the user:',
    '"""',
    description.trim().slice(0, 600),
    '"""',
    '',
    RENDU,
  ].join('\n');
}

/**
 * Le prompt d'une retouche.
 *
 * Le modèle reçoit l'image précédente ET l'instruction. On redonne le socle
 * et le rendu : une retouche ne doit pas être l'occasion de dériver vers un
 * autre style, ni de perdre le cadrage.
 */
export function promptRetouche(description: string, instruction: string): string {
  return [
    'Edit the attached character reference sheet.',
    '',
    'Change requested by the user:',
    '"""',
    instruction.trim().slice(0, 300),
    '"""',
    '',
    'Keep everything else identical: same character, same face, same outfit colours unless the change asks otherwise.',
    '',
    SOCLE,
    '',
    'For reference, the character was originally described as:',
    '"""',
    description.trim().slice(0, 600),
    '"""',
    '',
    RENDU,
  ].join('\n');
}

/**
 * Les options proposées à l'écran, pour qui ne veut pas écrire une
 * description. Elles ne remplacent pas la description : elles en fabriquent
 * une, que l'utilisateur voit et peut modifier. Afficher la phrase produite
 * plutôt que de l'envoyer en silence, c'est ce qui rend le résultat
 * compréhensible quand il ne plaît pas.
 */
export const OPTIONS = {
  age: [
    { id: 'enfant', label: 'Enfant', fr: 'un enfant' },
    { id: 'ado', label: 'Ado', fr: 'un ado' },
    { id: 'adulte', label: 'Adulte', fr: 'un adulte' },
    { id: 'age', label: 'Âgé', fr: 'une personne âgée' },
  ],
  silhouette: [
    { id: 'mince', label: 'Mince', fr: 'mince' },
    { id: 'moyenne', label: 'Moyenne', fr: 'de corpulence moyenne' },
    { id: 'ronde', label: 'Ronde', fr: 'rond' },
    { id: 'costaud', label: 'Costaud', fr: 'costaud' },
  ],
  tenue: [
    { id: 'ecole', label: 'Tenue d’école', fr: 'en tenue d’école : jean et sweat à capuche' },
    { id: 'sport', label: 'Sport', fr: 'en tenue de sport' },
    { id: 'chic', label: 'Chic', fr: 'en chemise et pantalon habillé' },
    { id: 'pyjama', label: 'Pyjama', fr: 'en pyjama' },
    { id: 'blouse', label: 'Blouse', fr: 'en blouse blanche' },
  ],
} as const;

export type Categorie = keyof typeof OPTIONS;
export type OptionId<C extends Categorie> = (typeof OPTIONS)[C][number]['id'];

/**
 * Fabrique une description française à partir des options cochées.
 * Renvoie une phrase que l'utilisateur relit — jamais un prompt caché.
 */
export function descriptionDepuisOptions(choix: Partial<Record<Categorie, string>>): string {
  const trouve = <C extends Categorie>(c: C) => OPTIONS[c].find((o) => o.id === choix[c])?.fr;
  const age = trouve('age') ?? 'un personnage';
  const bouts = [trouve('silhouette'), trouve('tenue')].filter(Boolean);
  return bouts.length ? `${age}, ${bouts.join(', ')}` : age;
}
