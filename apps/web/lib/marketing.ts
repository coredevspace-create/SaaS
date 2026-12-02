/**
 * Contenus de la landing — source unique.
 *
 * Rien n'est inventé ici. Un champ vide signifie « contenu à fournir » et
 * l'interface affiche un emplacement propre : jamais un chiffre plausible,
 * jamais une image cassée.
 */

/**
 * Vidéo de présentation (VSL) du héros.
 *
 * TODO(contenu) — déposer la vidéo dans apps/web/public/vsl/ et renseigner
 * `src`. Tant que `src` est vide, le composant VslScreen affiche l'emplacement.
 */
export const VSL = {
  src: '' as string,
  poster: '' as string,
  /** Visible sous le lecteur tant qu'aucune source n'est fournie. */
  placeholder: 'Vidéo de présentation bientôt disponible',
  label: 'Vidéo de présentation de Storybloc',
} as const;

/** Les 3 étapes de « Comment ça marche », illustrées en 16:10. */
export const HOW_IT_WORKS_IMAGES = [
  { step: 1, src: '/how-it-works/step-1.webp', alt: "Écran de saisie de l'idée dans Storybloc" },
  { step: 2, src: '/how-it-works/step-2.webp', alt: 'Storyboard découpé en scènes, prêt à corriger' },
  { step: 3, src: '/how-it-works/step-3.webp', alt: 'Vidéo verticale terminée, prête à télécharger' },
] as const;

export type Example = {
  id: string;
  title: string;
  /** Détail de mise en scène montré par l'extrait. */
  detail: string;
  poster: string;
  /** Fenêtre de lecture dans la vidéo source, en secondes. */
  start: number;
  end: number;
  /**
   * Nombre de vues RÉEL, s'il existe.
   *
   * Laissé vide tant qu'aucune de ces vidéos n'a été publiée : afficher un
   * chiffre de vues inventé sur une page de vente est une pratique commerciale
   * trompeuse, et ce serait la première chose qu'un client vérifierait.
   */
  views?: number;
  /** Plateforme où la vidéo a réellement été publiée. */
  platform?: 'tiktok' | 'reels' | 'shorts';
};

/** Vidéo source des extraits ci-dessous. */
export const EXAMPLES_SOURCE = '/examples/cheval-imaginaire.mp4';

/**
 * TODO(contenu) — remplacer par de VRAIES vidéos publiées, avec leurs vues et
 * leur plateforme. Aujourd'hui ce sont des extraits d'un rendu du prototype :
 * aucun `views`, aucune `platform`, et donc aucun chiffre affiché.
 */
export const EXAMPLES: Example[] = [
  { id: 'accroche', title: "L'accroche", detail: 'Contre-plongée et cartouche de temps', poster: '/examples/large.jpg', start: 0.55, end: 1.15 },
  { id: 'plan-large', title: 'Le plan large', detail: 'La classe entière, pour situer', poster: '/examples/plan-large.jpg', start: 1.6, end: 3.1 },
  { id: 'gros-plan', title: 'Le gros plan', detail: "L'émotion sur le visage", poster: '/examples/gros-plan.jpg', start: 6.2, end: 7.3 },
  { id: 'ecran-reve', title: "L'écran-rêve", detail: 'Ce que le narrateur imagine, au tableau', poster: '/examples/ecran-reve.jpg', start: 9.2, end: 11.1 },
  { id: 'texte-flottant', title: 'Le texte flottant', detail: 'Le « −1500 € » façon jeu vidéo', poster: '/examples/texte-flottant.jpg', start: 22.2, end: 23.1 },
];

/** Vrai dès qu'au moins un exemple porte des vues réelles. */
export const hasRealViews = EXAMPLES.some((e) => typeof e.views === 'number' && e.views > 0);

export const formatViews = (n: number) =>
  n >= 1_000_000 ? `${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 }).format(n / 1_000_000)} M vues`
  : n >= 1_000 ? `${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 }).format(n / 1_000)} k vues`
  : `${new Intl.NumberFormat('fr-FR').format(n)} vues`;
