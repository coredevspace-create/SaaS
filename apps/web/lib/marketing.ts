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
/** Relevé des cinq vidéos ajoutées ensuite, donné par le propriétaire. */
const CHECKED_ON_2 = '2026-12-07';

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
 * Les cinq lignes suivantes, elles, sont sûres : le propriétaire a donné la
 * correspondance vidéo par vidéo, après avoir rejeté l'ordre que j'avais
 * supposé — quatre des cinq lignes auraient été fausses. Aucune voie
 * automatique ne permet de la recalculer (oEmbed de TikTok ne rend ni titre,
 * ni miniature, ni auteur ; le lecteur public n'affiche qu'un écran « ouvre
 * l'application »), d'où l'identifiant qui porte le compte et l'identifiant
 * de la vidéo : le fichier dit lui-même à quelle publication il appartient.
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
   * Les cinq ajoutées le 7 décembre 2026. Liens, comptes et vues donnés par
   * le propriétaire, correspondance comprise. Les titres, eux, décrivent
   * toujours CE QU'ON VOIT à l'image : les vraies légendes TikTok restent à
   * récupérer (voir le TODO de `title`).
   */
  {
    id: 'storyenblocs-7712747297108462881',
    title: 'L’œuf d’or dans l’avion',
    handle: 'storyenblocs',
    url: 'https://www.tiktok.com/@storyenblocs/video/7712747297108462881',
    views: 137_000,
    viewsCheckedOn: CHECKED_ON_2,
  },
  {
    id: 'bloxzorbik-7709404515958672672',
    title: 'Le diaporama devant la classe',
    handle: 'bloxzorbik',
    url: 'https://www.tiktok.com/@bloxzorbik/video/7709404515958672672',
    views: 1_300_000,
    viewsCheckedOn: CHECKED_ON_2,
  },
  {
    id: 'glimbytv-fr-7715509241087560982',
    title: 'La planète sans intérêt',
    handle: 'glimbytv_fr',
    url: 'https://www.tiktok.com/@glimbytv_fr/video/7715509241087560982',
    views: 110_000,
    viewsCheckedOn: CHECKED_ON_2,
  },
  {
    id: 'studio-mikan-off-7709123273665072417',
    title: 'La facture au supermarché',
    handle: 'studio.mikan_off',
    url: 'https://www.tiktok.com/@studio.mikan_off/video/7709123273665072417',
    views: 279_000,
    viewsCheckedOn: CHECKED_ON_2,
  },
  {
    id: 'by-merveille-7712823350485126439',
    title: 'Bienvenue, mon fils',
    handle: 'by.merveille',
    url: 'https://www.tiktok.com/@by.merveille/video/7712823350485126439',
    views: 228_000,
    viewsCheckedOn: CHECKED_ON_2,
  },
];

/**
 * Ce qui est réellement montré. Le `slice` est une garantie, pas une
 * limitation : si quatorze lignes finissent ici un jour, le carrousel en
 * affichera douze au lieu de s'allonger sans fin.
 */
export const EXAMPLES_PUBLIES = EXAMPLES.filter((e) => e.id && e.title).slice(0, MAX_EXAMPLES);

/**
 * Date de relevé affichée sous la rangée, au format français.
 *
 * Une seule phrase pour plusieurs relevés : on affiche LE PLUS ANCIEN. Un
 * chiffre peut donc être plus frais que la date annoncée, jamais l'inverse —
 * c'est le seul sens dans lequel l'erreur est sans conséquence.
 */
export const viewsCheckedLabel = () => {
  const dates = EXAMPLES_PUBLIES.filter((e) => e.views && e.viewsCheckedOn).map((e) => e.viewsCheckedOn!);
  const d = dates.sort()[0];
  return d ? new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(d)) : null;
};

/** Vrai dès qu'au moins un exemple porte des vues réellement relevées. */
export const hasRealViews = EXAMPLES_PUBLIES.some((e) => typeof e.views === 'number' && e.views > 0);

export const formatViews = (n: number) =>
  n >= 1_000_000 ? `${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 }).format(n / 1_000_000)} M vues`
  : n >= 1_000 ? `${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 }).format(n / 1_000)} k vues`
  : `${new Intl.NumberFormat('fr-FR').format(n)} vues`;
