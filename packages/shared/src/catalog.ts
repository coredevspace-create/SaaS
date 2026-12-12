/**
 * Catalogue d'assets FERMÉ.
 *
 * C'est la seule source de vérité de ce que le moteur de rendu sait dessiner.
 * Ce fichier est injecté dans le prompt système de Claude (en cache) ET sert à
 * générer le schéma Zod de validation. Les deux ne peuvent donc pas divergerement :
 * si Claude invente un asset, la validation le rejette avant tout rendu.
 */

export const SETS = [
  'classroom_day',
  'bedroom_night',
  'corridor',
  'street_day',
] as const;

export const POSES = [
  'standing',
  'seated',
  'seated_slumped',
  'seated_hand_up',
  'walking',
  'running',
  'pointing',
  'hands_on_head',
  'arms_crossed',
  'waving',
  'shrug',
  'sitting_floor',
] as const;

/**
 * Les expressions.
 *
 * Quatorze, parce que huit ne suffisaient pas : la vidéo livrée alternait
 * entre trois d'entre elles et les personnages avaient tous le même visage de
 * circonstance. Une expression coûte une dizaine de lignes de dessin et rien
 * au rendu — la texture est mise en cache une fois pour toute la vidéo.
 */
export const EXPRESSIONS = [
  'neutral',
  'smile',
  'laughing',
  'sleepy',
  'surprised',
  'scared',
  'sad',
  'crying',
  'dreamy',
  'angry',
  'worried',
  'embarrassed',
  'proud',
  'confused',
] as const;

export const CAMERA_TYPES = [
  'wide',
  'medium',
  'close_up',
  'over_shoulder',
  'low_angle',
  'top_down',
] as const;

export const CAMERA_MOVES = ['static', 'push_in', 'pan', 'orbit'] as const;

export const CAMERA_TARGETS = ['hero', 'board', 'room', 'window', 'door'] as const;

export const ANNOTATIONS = ['circle', 'cross', 'arrow', 'hearts', 'question'] as const;

export const HAIRSTYLES = [
  'short',
  'bob',
  'ponytail',
  'buzz',
  'curly',
  'bun',
  'long',
  'spiky',
  'braids',
] as const;

/**
 * Les tenues.
 *
 * Avant, un personnage était un bloc de couleur unie : deux élèves ne se
 * distinguaient que par leur teinte, et un professeur ressemblait à un enfant
 * repeint. La tenue est ce qui dit le rôle en un coup d'œil, et c'est le
 * premier écart relevé avec les vidéos de référence.
 */
export const OUTFITS = [
  'tshirt',
  'hoodie',
  'uniform',
  'suit',
  'dress',
  'apron',
  'sport',
] as const;

/** Accessoires portés. `none` reste le cas le plus fréquent. */
export const ACCESSORIES = ['none', 'cap', 'beanie', 'bag', 'sunglasses'] as const;

/** Durée plancher d'un plan : en dessous, l'œil ne suit plus (cf. §6 étape 5). */
export const MIN_SHOT_MS = 800;

/** Version du catalogue. Stockée sur chaque projet : un décor qui évolue ne doit
 *  pas changer le rendu d'un projet déjà livré. */
export const CATALOG_VERSION = 1;

export type Set = (typeof SETS)[number];
export type Pose = (typeof POSES)[number];
export type Expression = (typeof EXPRESSIONS)[number];
export type CameraType = (typeof CAMERA_TYPES)[number];
export type CameraMove = (typeof CAMERA_MOVES)[number];
export type CameraTarget = (typeof CAMERA_TARGETS)[number];
export type Annotation = (typeof ANNOTATIONS)[number];
export type Hairstyle = (typeof HAIRSTYLES)[number];
export type Outfit = (typeof OUTFITS)[number];
export type Accessory = (typeof ACCESSORIES)[number];

// ---------------------------------------------------------------------------
// Description des décors, pour le prompt de mise en scène.
// ---------------------------------------------------------------------------

export interface SetInfo {
  /** Libellé affichable, pour l'interface et les messages d'erreur. */
  label: string;
  /** Ce que Claude lit pour choisir le décor. */
  description: string;
  /**
   * Le moteur de rendu sait-il dessiner ce décor aujourd'hui ? Un décor non
   * rendu n'est JAMAIS proposé à Claude : sinon le critère « aucun plan ne
   * référence un asset inexistant » serait respecté par le schéma mais pas
   * par l'image (le moteur retomberait silencieusement sur la classe).
   */
  rendered: boolean;
  /** Surface d'écran-rêve (tableau, écran) : autorise `board` et la cible caméra `board`. */
  hasBoard: boolean;
  /** Emplacements nommés, indexés par `anchor`. Doit suivre ANCHORS du moteur. */
  anchors: readonly string[];
  /** Anchors où il y a un siège : seuls endroits où une pose assise a du sens. */
  seatAnchors: readonly number[];
  /** Cibles de caméra qui existent physiquement dans ce décor. */
  targets: readonly CameraTarget[];
}

export const SET_INFO: Record<Set, SetInfo> = {
  classroom_day: {
    label: 'Salle de classe',
    description:
      'Salle de classe de jour : pupitres colorés en rangées, grand tableau au mur, ' +
      'fenêtres à gauche, porte à droite. Décor par défaut des histoires d\'école.',
    rendered: true,
    hasBoard: true,
    anchors: [
      'héros, au pupitre du 1er rang, au centre',
      'voisin de gauche du héros',
      'voisin de droite du héros',
      'debout devant le tableau, face à la classe (place du professeur)',
      'au fond à gauche de la classe',
      'au fond à droite de la classe',
    ],
    seatAnchors: [0, 1, 2, 4, 5],
    targets: ['hero', 'board', 'room', 'window', 'door'],
  },
  bedroom_night: {
    label: 'Chambre de nuit',
    description: 'Chambre de nuit, lumière bleue, lit, bureau avec console.',
    rendered: false,
    hasBoard: false,
    anchors: [],
    seatAnchors: [],
    targets: ['hero', 'room', 'window', 'door'],
  },
  corridor: {
    label: 'Couloir',
    description: 'Couloir du collège avec casiers.',
    rendered: false,
    hasBoard: false,
    anchors: [],
    seatAnchors: [],
    targets: ['hero', 'room', 'door'],
  },
  street_day: {
    label: 'Rue',
    description: 'Rue de ville en journée.',
    rendered: false,
    hasBoard: false,
    anchors: [],
    seatAnchors: [],
    targets: ['hero', 'room'],
  },
};

/** Les seuls décors que Claude a le droit d'utiliser aujourd'hui. */
export const RENDERED_SETS = SETS.filter((s) => SET_INFO[s].rendered);

/** Libellés seuls, pour les écrans qui n'ont pas besoin du reste. */
export const SET_LABELS = Object.fromEntries(
  SETS.map((s) => [s, SET_INFO[s].label]),
) as Record<Set, string>;

/**
 * Débit de narration retenu pour dimensionner un script.
 *
 * Le §6 table sur 2,5 mots/s. Mesuré avec la voix retenue (ElevenLabs
 * multilingual_v2, « Guillaume ») : 2,8 mots/s au spike, 3,2 sur un script de
 * 77 mots. À 2,5, chaque vidéo sortait environ 20 % trop courte. Deux mesures
 * seulement : à recalibrer sur les 50 premiers rendus réels (words.json donne
 * la durée exacte de chaque narration).
 */
export const WORDS_PER_SECOND = 3.0;

export const TONES = ['emouvant', 'drole', 'mystere', 'revelation', 'lecon_de_vie'] as const;
export type Tone = (typeof TONES)[number];

/** Structure narrative imposée par le §6. */
export const BEATS = ['accroche', 'contexte', 'tension', 'chute', 'boucle'] as const;
export type Beat = (typeof BEATS)[number];

/** Poses qui supposent un siège sous le personnage. */
export const SEATED_POSES: readonly Pose[] = ['seated', 'seated_slumped', 'seated_hand_up'];

export const FX_KINDS = ['value', 'sleep', 'shout'] as const;

/** Libellés affichés des tons (l'énumération reste sans accent : elle est stockée). */
export const TONE_LABELS: Record<Tone, string> = {
  emouvant: 'Émouvant',
  drole: 'Drôle',
  mystere: 'Mystère',
  revelation: 'Révélation',
  lecon_de_vie: 'Leçon de vie',
};

/**
 * Styles de sous-titres que le moteur sait rendre (Captions.tsx). Le §4 en
 * annonce 3 ; le moteur en a 2 aujourd'hui.
 */
export const CAPTION_STYLES = ['reference', 'karaoke'] as const;
export type CaptionStyleId = (typeof CAPTION_STYLES)[number];
export const CAPTION_STYLE_INFO: Record<CaptionStyleId, { label: string; description: string }> = {
  reference: { label: 'Un mot', description: 'Un seul mot à la fois, blanc, contour fin' },
  karaoke: { label: 'Karaoké', description: '2 à 3 mots, le mot prononcé en jaune' },
};

/**
 * Identifiant de voix.
 *
 * Le catalogue des voix n'est PLUS écrit ici. Il vit dans la table `voices`,
 * administrable depuis /admin/voix sans déploiement : ajouter une voix est un
 * geste d'administration, pas une livraison de code.
 *
 * Ce qui reste du côté du code, c'est la FORME d'un identifiant ElevenLabs —
 * de quoi rejeter une saisie absurde avant d'aller en base, sans prétendre
 * savoir quelles voix existent. La vraie question (« cette voix est-elle au
 * catalogue, et active ? ») se pose côté serveur, contre la base, au moment de
 * créer le projet : voir `voixActive()` dans apps/web/lib/data/voices.ts. Un
 * schéma Zod ne peut pas y répondre, il ne lit pas la base.
 */
export const VOICE_ID_RE = /^[A-Za-z0-9]{10,64}$/;
