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
  src: string;
  poster?: string;
  durationS: number;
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

/**
 * TODO(contenu) — remplacer par de vraies vidéos publiées, avec leurs vues.
 * Aujourd'hui : des rendus du prototype, sans aucune statistique.
 */
export const EXAMPLES: Example[] = [
  { id: 'cheval', title: 'Le cheval imaginaire', src: '/examples/cheval-imaginaire.mp4', poster: '/examples/large.jpg', durationS: 25 },
  { id: 'gros-plan', title: 'Personne ne m’a cru', src: '/examples/cheval-imaginaire.mp4', poster: '/examples/gros-plan.jpg', durationS: 25 },
  { id: 'plan-large', title: 'Le secret de la cantine', src: '/examples/cheval-imaginaire.mp4', poster: '/examples/plan-large.jpg', durationS: 25 },
  { id: 'texte', title: 'La chaise qui grince', src: '/examples/cheval-imaginaire.mp4', poster: '/examples/texte-flottant.jpg', durationS: 25 },
];

/** Vrai dès qu'au moins un exemple porte des vues réelles. */
export const hasRealViews = EXAMPLES.some((e) => typeof e.views === 'number' && e.views > 0);

export const formatViews = (n: number) =>
  n >= 1_000_000 ? `${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 }).format(n / 1_000_000)} M vues`
  : n >= 1_000 ? `${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 }).format(n / 1_000)} k vues`
  : `${new Intl.NumberFormat('fr-FR').format(n)} vues`;
