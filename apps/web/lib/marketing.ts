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
  /**
   * COMPTEURS D'ENGAGEMENT, relevés à la main comme les vues.
   *
   * Chacun est facultatif et le reste tant que le chiffre n'a pas été relevé :
   * l'interface affiche alors l'icône SEULE, sans nombre. C'est la seule
   * attitude tenable — un compteur inventé sur une page de vente est une
   * pratique commerciale trompeuse, et n'importe quel visiteur peut le
   * vérifier en ouvrant le lien affiché juste en dessous.
   *
   * Pas de date de relevé propre : ils sont relevés en même temps que les
   * vues, donc `viewsCheckedOn` les date aussi.
   */
  likes?: number;
  comments?: number;
  saves?: number;
  shares?: number;

  /**
   * La VRAIE légende publiée sous la vidéo, telle qu'elle apparaît sur TikTok,
   * mots-dièse compris. Distincte de `title`, qui décrit ce qu'on voit à
   * l'image pour les besoins de la page.
   *
   * Vide tant qu'elle n'a pas été relevée : l'interface n'affiche alors aucune
   * ligne de légende plutôt qu'un texte de remplissage.
   */
  caption?: string;

  /**
   * Le son utilisé, tel qu'affiché sur la publication (« titre · auteur »,
   * ou « son original · @compte »). Vide tant qu'il n'a pas été relevé.
   */
  sound?: string;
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
 * CORRESPONDANCE VÉRIFIÉE.
 *
 * Les fichiers des trois premières lignes avaient été fournis sans leur URL ;
 * je les avais associés dans l'ordre de réception, ce qui n'était pas
 * vérifiable depuis le dépôt. Le propriétaire a contrôlé liens et nombres de
 * vues le 9 décembre 2026 : l'association est bonne.
 *
 * Les cinq lignes suivantes l'étaient déjà : le propriétaire avait donné la
 * correspondance vidéo par vidéo, après avoir rejeté l'ordre que j'avais
 * supposé — quatre des cinq lignes auraient été fausses. Aucune voie
 * automatique ne permet de la recalculer (oEmbed de TikTok ne rend ni titre,
 * ni miniature, ni auteur ; le lecteur public n'affiche qu'un écran « ouvre
 * l'application »), d'où l'identifiant qui porte le compte et l'identifiant
 * de la vidéo : le fichier dit lui-même à quelle publication il appartient.
 *
 * Les compteurs d'engagement (likes, commentaires, enregistrements,
 * partages), eux, ne sont toujours pas relevés : les icônes s'affichent sans
 * nombre, et c'est voulu.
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

/**
 * Format court français d'un compteur : « 1,2 M », « 87,4 k », « 930 ».
 *
 * Une décimale au plus, et l'espace insécable avant l'unité vient de
 * l'écriture française (`\u202f`, espace fine insécable) : « 1,2 M » ne doit
 * jamais se couper entre le nombre et son multiplicateur en fin de ligne.
 */
export const formatCompact = (n: number) => {
  const nb = (v: number, d: number) => new Intl.NumberFormat('fr-FR', { maximumFractionDigits: d }).format(v);
  /* Le seuil des millions est à 999 950 et non à 1 000 000 : au-dessus,
     l'arrondi à une décimale rendrait « 1 000 k ». */
  if (n >= 999_950) return `${nb(n / 1_000_000, 1)}\u202fM`;
  if (n >= 1_000) return `${nb(n / 1_000, 1)}\u202fk`;
  return nb(n, 0);
};

export const formatViews = (n: number) =>
  n >= 1_000_000 ? `${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 }).format(n / 1_000_000)} M vues`
  : n >= 1_000 ? `${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 }).format(n / 1_000)} k vues`
  : `${new Intl.NumberFormat('fr-FR').format(n)} vues`;

/* ===========================================================================
 * Le mur d'histoires, derrière la maquette de la vidéo de présentation.
 *
 * Ce sont des IDÉES, pas des publications : un titre, un genre, une durée et
 * les initiales des personnages. Volontairement aucun nombre de vues, aucun
 * « j'aime », aucun euro gagné — ces chiffres-là, on ne les a pas, et un mur
 * de faux compteurs sur une page de vente est une pratique commerciale
 * trompeuse en même temps qu'un aveu : quand c'est vrai, on met le lien.
 * Ce que le mur doit donner à voir, c'est la VARIÉTÉ de ce qu'on peut
 * raconter, et ça, ce sont les titres qui le font.
 *
 * Le mur est décoratif (`aria-hidden`) : il n'est pas lu, pas atteignable au
 * clavier, et aucune information n'existe uniquement ici.
 * ======================================================================== */

export type StoryGenre = 'Drôle' | 'Émouvante' | 'Mystère' | 'Révélation' | 'Leçon de vie';

export type StoryWallCard = {
  title: string;
  genre: StoryGenre;
  /** Durée visée de la vidéo, telle qu'affichée. */
  duree: string;
  /** Initiales des personnages, 2 ou 3. Pas de nom complet : une initiale
   *  n'évoque personne de réel. */
  perso: string[];
  /**
   * Miniature 9:16 facultative.
   *
   * Seules les lignes qui reprennent le titre d'une vidéo RÉELLEMENT publiée
   * portent son affiche : coller l'affiche d'une vraie vidéo sur une idée
   * inventée, ce serait faire passer l'une pour l'autre. Les autres lignes
   * affichent un dégradé sombre, et c'est très bien.
   */
  poster?: string;
};

const T = '/examples/tiktok';

export const STORY_WALL: StoryWallCard[] = [
  // Les huit premières reprennent les vidéos déjà publiées, avec leur affiche.
  { title: 'La veste à 140 €', genre: 'Leçon de vie', duree: '60 s', perso: ['L', 'M'], poster: `${T}/silowblox-7707801321889402144.jpg` },
  { title: 'Le match de basket', genre: 'Émouvante', duree: '60 s', perso: ['T', 'K', 'S'], poster: `${T}/tikcast-7709833716222151969.jpg` },
  { title: 'La maison verte', genre: 'Mystère', duree: '75 s', perso: ['N', 'R'], poster: `${T}/tikcast-7707977458124901664.jpg` },
  { title: 'Le petit frère du quartier', genre: 'Émouvante', duree: '60 s', perso: ['Y', 'A', 'D'], poster: `${T}/storyenblocs-7712747297108462881.jpg` },
  { title: 'Le diaporama devant la classe', genre: 'Drôle', duree: '45 s', perso: ['C', 'J'], poster: `${T}/bloxzorbik-7709404515958672672.jpg` },
  { title: 'La planète sans intérêt', genre: 'Révélation', duree: '75 s', perso: ['P', 'V'], poster: `${T}/glimbytv-fr-7715509241087560982.jpg` },
  { title: 'La facture au supermarché', genre: 'Leçon de vie', duree: '60 s', perso: ['M', 'E'], poster: `${T}/studio-mikan-off-7709123273665072417.jpg` },
  { title: 'Bienvenue, mon fils', genre: 'Émouvante', duree: '90 s', perso: ['H', 'B'], poster: `${T}/by-merveille-7712823350485126439.jpg` },

  // Et une vingtaine d'idées, pour montrer l'étendue de ce qu'on peut raconter.
  { title: 'Le cheval imaginaire', genre: 'Émouvante', duree: '60 s', perso: ['L', 'G'] },
  { title: 'Le prof qui savait tout', genre: 'Drôle', duree: '45 s', perso: ['F', 'O', 'Z'] },
  { title: 'La lettre jamais envoyée', genre: 'Émouvante', duree: '75 s', perso: ['A', 'R'] },
  { title: 'Le voisin du dessus', genre: 'Mystère', duree: '60 s', perso: ['S', 'W'] },
  { title: 'Trois minutes avant le train', genre: 'Révélation', duree: '60 s', perso: ['I', 'D', 'C'] },
  { title: "L'ascenseur bloqué au septième", genre: 'Drôle', duree: '45 s', perso: ['B', 'N'] },
  { title: 'La dernière place du parking', genre: 'Drôle', duree: '45 s', perso: ['K', 'U'] },
  { title: 'Ce que le chien avait compris', genre: 'Émouvante', duree: '60 s', perso: ['E', 'T'] },
  { title: 'Le carnet trouvé dans le bus', genre: 'Mystère', duree: '75 s', perso: ['V', 'J', 'M'] },
  { title: 'Mon grand-père et sa boîte à outils', genre: 'Leçon de vie', duree: '90 s', perso: ['G', 'P'] },
  { title: 'Le jour où la cantine a fermé', genre: 'Drôle', duree: '45 s', perso: ['O', 'L', 'H'] },
  { title: "L'inconnu qui a payé mon café", genre: 'Leçon de vie', duree: '60 s', perso: ['C', 'A'] },
  { title: 'La porte qui ne menait nulle part', genre: 'Mystère', duree: '75 s', perso: ['R', 'Y'] },
  { title: 'Deux frères et un seul vélo', genre: 'Émouvante', duree: '60 s', perso: ['D', 'S', 'N'] },
  { title: 'Le concierge qui connaissait tout le monde', genre: 'Leçon de vie', duree: '75 s', perso: ['Z', 'B'] },
  { title: "Ce qu'il y avait dans le grenier", genre: 'Mystère', duree: '90 s', perso: ['M', 'F'] },
  { title: 'Le pari du dernier jour de collège', genre: 'Drôle', duree: '60 s', perso: ['T', 'I', 'E'] },
  { title: 'La vieille dame et son balcon', genre: 'Émouvante', duree: '75 s', perso: ['J', 'U'] },
  { title: 'Pourquoi personne ne regardait en haut', genre: 'Révélation', duree: '60 s', perso: ['W', 'K'] },
  { title: 'Le mensonge qui a tenu dix ans', genre: 'Révélation', duree: '90 s', perso: ['P', 'C', 'L'] },
  { title: 'Un euro dans la machine à café', genre: 'Drôle', duree: '45 s', perso: ['H', 'V'] },
  { title: 'La photo que personne ne voulait voir', genre: 'Mystère', duree: '75 s', perso: ['N', 'G'] },
  { title: 'Le match perdu qui a tout changé', genre: 'Leçon de vie', duree: '60 s', perso: ['A', 'Z', 'B'] },
  { title: "L'anniversaire oublié de mon père", genre: 'Émouvante', duree: '75 s', perso: ['S', 'O'] },
  { title: 'Le raccourci que tout le monde évitait', genre: 'Mystère', duree: '60 s', perso: ['E', 'D'] },
];

/* ---------------------------------------------------------------------------
 * HÉROS : les paires idée → vidéo.
 * ------------------------------------------------------------------------- */

/**
 * Une démonstration du héros : à gauche l'idée qui s'écrit, à droite la vidéo
 * qu'elle a produite.
 *
 * LA VIDÉO DOIT CORRESPONDRE À L'IDÉE AFFICHÉE À GAUCHE. C'est toute la
 * promesse de la section : montrer l'entrée et la sortie du même passage.
 * Mettre côte à côte une idée et une vidéo sans rapport reviendrait à faire
 * une démonstration truquée, sur la première chose que voit un visiteur.
 */
export type HeroDemo = {
  /** L'idée telle qu'un client l'écrirait, en une phrase. */
  idea: string;
  /** Le MP4, dans apps/web/public/hero/. 1,5 Mo au plus, muet. */
  videoSrc: string;
  /** L'affiche WebP, montrée avant le chargement et sous reduced-motion. */
  poster: string;
  /**
   * Les compteurs de l'interface TikTok, SEULEMENT s'ils ont été relevés sur
   * la vraie publication. Sans eux, les icônes s'affichent nues : voir la
   * règle 1 de phone-ui.tsx. Aucun chiffre n'est inventé ici.
   */
  stats?: InfosVideoHero;
};

/** Les compteurs relevés. Même forme que `InfosVideo` de phone-ui.tsx. */
export type InfosVideoHero = {
  handle?: string;
  likes?: number;
  comments?: number;
  saves?: number;
  shares?: number;
  caption?: string;
  sound?: string;
};

/**
 * TODO(contenu) — à remplir avec de VRAIES paires : une idée, et la vidéo
 * que Storybloc en a tirée. Tant que ce tableau est vide, le téléphone de
 * droite affiche une affiche sombre et un bouton de lecture : pas de fausse
 * vidéo, pas de faux compteurs.
 *
 * Exemple de ligne, une fois les fichiers déposés :
 *
 *   {
 *     idea: 'Mon prof m’a humilié devant toute la classe…',
 *     videoSrc: '/hero/prof.mp4',
 *     poster: '/hero/prof.webp',
 *     stats: { handle: 'storybloc', likes: 12400, caption: '…' },
 *   }
 */
export const HERO_DEMOS: HeroDemo[] = [];

/**
 * L'idée tapée tant que `HERO_DEMOS` est vide.
 *
 * Elle n'est pas une fausse démonstration : c'est une idée, et c'est tout ce
 * que le téléphone de gauche montre. Le téléphone de droite, lui, n'affiche
 * aucune vidéo tant qu'il n'y en a pas — seulement son affiche et un bouton
 * de lecture. L'animation garde donc son sens (voilà ce qu'on écrit) sans
 * rien promettre qu'on ne puisse montrer.
 */
export const HERO_IDEE_DEMO =
  'Mon prof m’a humilié devant toute la classe… et le lendemain, c’est lui qui a eu honte.';
