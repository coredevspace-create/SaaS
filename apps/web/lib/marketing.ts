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
  /**
   * Titre affiché sous la carte.
   *
   * TODO(contenu) — à remplacer par la VRAIE légende TikTok de chaque vidéo.
   * Les valeurs actuelles décrivent simplement ce qu'on voit à l'image : elles
   * ont été écrites faute de pouvoir lire les légendes, TikTok bloquant toute
   * récupération automatique.
   */
  title: string;
  /**
   * Compte TikTok qui a publié la vidéo, sans l'arobase, et son lien public.
   *
   * Les deux vont ENSEMBLE et sont facultatifs : une vidéo fournie sans son
   * lien est montrée comme aperçu, sans pastille TikTok, sans compte affiché
   * et sans bouton « voir sur TikTok ». Afficher un compte sans le lien qui
   * permet de le vérifier serait une affirmation invérifiable sur une page de
   * vente ; ne rien afficher n'affirme rien.
   */
  handle?: string;
  url?: string;
  /**
   * Miniature verticale 9:16.
   *
   * TODO(contenu) — TikTok bloque la récupération automatique, oEmbed compris :
   * la miniature doit être déposée à la main dans public/examples/tiktok/.
   * Sans elle, la carte affiche un dégradé sombre plutôt qu'une image cassée.
   */
  poster?: string;
  /**
   * Nombre de vues RÉEL au moment du relevé, et la date de ce relevé.
   *
   * Reste vide tant que le chiffre n'a pas été relevé à la main : TikTok ne le
   * livre par aucune voie automatique. Afficher un nombre de vues approximatif
   * sur une page de vente serait une pratique commerciale trompeuse, et c'est
   * la première chose qu'un visiteur peut vérifier en ouvrant le lien.
   */
  views?: number;
  viewsCheckedOn?: string;
};

/**
 * Les vidéos montrées dans la section « exemples ».
 *
 * Les vues ont été relevées à la main : TikTok ne les livre par aucune voie
 * automatique (oEmbed compris, essayé sur les trois identifiants). D'où le
 * champ `viewsCheckedOn` — un nombre de vues sans date vieillit mal sur une
 * page qui reste en ligne des mois, et le lien affiché à côté permet à
 * n'importe qui de le vérifier.
 *
 * TODO(contenu) — déposer les miniatures dans public/examples/tiktok/.
 */
const CHECKED_ON = '2026-12-02';

/**
 * ⚠ CORRESPONDANCE À CONFIRMER, pour les trois premières lignes seulement.
 *
 * Leurs fichiers vidéo ont été fournis sans indication de leur URL. Je les ai
 * associés dans l'ordre de réception, ce qui n'est PAS vérifiable : rien ne
 * garantit que l'aperçu affiché corresponde au lien et au nombre de vues de la
 * même ligne. À confirmer avant toute mise en ligne — un aperçu associé au
 * mauvais compteur de vues est une erreur de fait sur une page de vente.
 *
 * Repères visuels : « SOLDE 140 € » en vitrine / terrain de basket /
 * maison verte de quartier.
 *
 * Les cinq lignes suivantes n'ont PAS ce problème : elles n'ont ni lien ni
 * compte ni chiffre, donc rien à associer de travers. Elles n'affichent que
 * l'aperçu et un titre.
 */

/**
 * Douze emplacements au maximum. Huit sont remplis ; les autres attendent
 * leurs vidéos, et c'est le propriétaire qui les fournira.
 *
 * Un emplacement sans titre ni identifiant N'APPARAÎT PAS : pas de carte
 * fantôme sur une page de vente. Le lien, lui, n'est pas obligatoire — voir
 * le commentaire de `handle` / `url` ci-dessus.
 */
export const MAX_EXAMPLES = 12;

export const EXAMPLES: Example[] = [
  {
    id: 'silowblox-7707801321889402144',
    title: 'La veste à 140 €',
    handle: 'silowblox',
    url: 'https://www.tiktok.com/@silowblox/video/7707801321889402144',
    views: 1_100_000,
    viewsCheckedOn: CHECKED_ON,
  },
  {
    id: 'tikcast-7709833716222151969',
    title: 'Le match de basket',
    handle: 'tikcast_fr',
    url: 'https://www.tiktok.com/@tikcast_fr/video/7709833716222151969',
    views: 2_200_000,
    viewsCheckedOn: CHECKED_ON,
  },
  {
    id: 'tikcast-7707977458124901664',
    title: 'La maison du quartier',
    handle: 'tikcast_fr',
    url: 'https://www.tiktok.com/@tikcast_fr/video/7707977458124901664',
    views: 1_700_000,
    viewsCheckedOn: CHECKED_ON,
  },

  /*
   * Fournies le 7 décembre 2026, sans lien, sans compte et sans chiffre de
   * vues. Les titres ci-dessous décrivent simplement CE QU'ON VOIT à l'image,
   * faute de connaître les vraies légendes — même règle que les trois lignes
   * du dessus (voir le TODO de `title`). À remplacer dès que les liens
   * TikTok seront donnés : ils apporteront la légende, le compte et le
   * nombre de vues, et la carte retrouvera son bouton de vérification.
   */
  { id: 'oeuf-avion', title: 'L’œuf d’or dans l’avion' },
  { id: 'facture-supermarche', title: 'La facture au supermarché' },
  { id: 'bienvenue-mon-fils', title: 'Bienvenue, mon fils' },
  { id: 'diaporama-classe', title: 'Le diaporama devant la classe' },
  { id: 'planete-sans-interet', title: 'La planète sans intérêt' },
];

/**
 * Ce qui est réellement montré. Le `slice` est une garantie, pas une
 * limitation : si quatorze lignes finissent ici un jour, le carrousel en
 * affichera douze au lieu de s'allonger sans fin.
 */
export const EXAMPLES_PUBLIES = EXAMPLES.filter((e) => e.id && e.title).slice(0, MAX_EXAMPLES);

/** Date de relevé affichée sous la rangée, au format français. */
export const viewsCheckedLabel = () => {
  const d = EXAMPLES_PUBLIES.find((e) => e.viewsCheckedOn)?.viewsCheckedOn;
  return d ? new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(d)) : null;
};

/** Vrai dès qu'au moins un exemple porte des vues réellement relevées. */
export const hasRealViews = EXAMPLES_PUBLIES.some((e) => typeof e.views === 'number' && e.views > 0);

export const formatViews = (n: number) =>
  n >= 1_000_000 ? `${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 }).format(n / 1_000_000)} M vues`
  : n >= 1_000 ? `${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 }).format(n / 1_000)} k vues`
  : `${new Intl.NumberFormat('fr-FR').format(n)} vues`;
