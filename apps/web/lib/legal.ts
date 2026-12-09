/**
 * LES INFORMATIONS LÉGALES, À UN SEUL ENDROIT.
 *
 * Tout ce qui identifie l'éditeur du site vit ici, et nulle part ailleurs.
 * Les pages (mentions légales, confidentialité, CGV) lisent ce fichier : il
 * n'y a donc jamais deux adresses à mettre à jour, ni une ligne oubliée dans
 * un coin du site.
 *
 * DEUX RÈGLES, et elles comptent plus que le reste.
 *
 * 1. RIEN N'EST INVENTÉ. Un champ non renseigné vaut `null`, et la page
 *    affiche alors un encadré « à compléter » bien visible, à l'écran, pour
 *    tout le monde. Mettre un SIRET plausible ou une adresse d'exemple en
 *    attendant serait pire que la case vide : la fausse information, elle,
 *    ne se voit pas, et elle part en production.
 *
 * 2. CE FICHIER EST PUBLIC. Le dépôt l'est. Chaque valeur écrite ici sera
 *    lisible par n'importe qui, sur GitHub comme sur le site. C'est normal
 *    pour des mentions légales — l'article 6 III de la LCEN demande
 *    précisément que ces informations soient publiques — mais ça veut dire
 *    qu'on n'y met QUE ce qui est destiné aux mentions légales, et rien
 *    d'autre.
 *
 * Les informations sur l'hébergeur et sur l'hébergement des données, elles,
 * ont été relevées sur les pages légales des prestataires : la date et la
 * source de chaque relevé sont notées à côté.
 */

/** Une information : la chaîne si elle est connue, `null` si elle reste à fournir. */
export type Champ = string | null;

/* ---------------------------------------------------------------------------
 * L'ÉDITEUR — à compléter par le propriétaire du site.
 *
 * Article 6 III 1° de la LCEN, pour une personne physique qui édite un site à
 * titre professionnel : nom, prénom, domicile ou siège de l'activité,
 * téléphone, et, si l'activité est soumise à immatriculation, le numéro
 * d'inscription (SIREN/SIRET, RCS ou répertoire des métiers). Le numéro de
 * TVA intracommunautaire est exigé par l'article 19 de la même loi dès que
 * l'activité y est assujettie ; en franchise en base, on l'indique.
 * ------------------------------------------------------------------------- */
export const EDITEUR = {
  /** Nom commercial du service. Connu : c'est le nom du produit. */
  marque: 'Storybloc' as const,

  /** Prénom et NOM de l'entrepreneur individuel. Donné le 2026-12-09. */
  nom: 'Jules DE KESEL' as Champ,

  /**
   * Forme juridique. Pour un entrepreneur individuel, la mention
   * « Entrepreneur individuel » ou « EI » doit précéder ou suivre le nom
   * (article R. 123-237-1 du code de commerce).
   */
  forme: 'Entrepreneur individuel (EI)' as Champ,

  /** Adresse du siège de l'activité, telle qu'elle est déclarée. */
  adresse: null as Champ,

  /**
   * Téléphone où l'éditeur peut être joint. Exigé par la LCEN, article 6
   * III 1° — c'est précisément pour ça qu'il est public ici, comme le nom.
   * Donné le 2026-12-09.
   */
  telephone: '06 16 12 60 03' as Champ,

  /**
   * Adresse de contact. Elle N'EST PAS écrite dans le dépôt : le dépôt est
   * public et une adresse en clair dans un fichier versionné finit dans les
   * moissonneuses à spam. Elle est lue dans l'environnement au moment du
   * rendu — `NEXT_PUBLIC_CONTACT_EMAIL` sur Vercel — et la page affiche un
   * encadré « à compléter » tant que la variable est absente.
   */
  email: (process.env.NEXT_PUBLIC_CONTACT_EMAIL ?? null) as Champ,

  /** Numéro SIRET (14 chiffres), tel qu'il figure sur l'avis de situation. */
  siret: null as Champ,

  /**
   * Immatriculation, si l'activité y est soumise : « RCS <ville> <numéro> »
   * pour une activité commerciale. Une activité libérale non immatriculée
   * n'a que son SIREN : laisser `null` et le dire sur la page.
   */
  immatriculation: null as Champ,

  /**
   * Numéro de TVA intracommunautaire, ou la mention de franchise. En
   * franchise en base, écrire : « TVA non applicable, article 293 B du CGI ».
   */
  tva: null as Champ,

  /**
   * Directeur de la publication (article 6 III 1° e). Le site est édité par
   * une personne physique : c'est l'éditeur lui-même. `null` suffirait —
   * `directeurPublication()` retombe sur `nom` — mais l'écrire évite de
   * faire dépendre une mention légale d'un repli silencieux.
   */
  directeurPublication: 'Jules DE KESEL' as Champ,
} as const;

/* ---------------------------------------------------------------------------
 * L'HÉBERGEUR DU SITE — article 6 III 2° de la LCEN : nom, dénomination,
 * adresse et téléphone du prestataire qui assure le stockage du site.
 *
 * Relevé le 8 décembre 2026 sur les pages légales de Vercel :
 * vercel.com/legal/terms (« Vercel Inc. »), vercel.com/legal/dpa (« Vercel
 * Inc., a Delaware corporation »), vercel.com/legal/privacy-policy.
 *
 * Vercel ne publie sur ces pages NI numéro de téléphone, NI adresse
 * européenne, NI numéro d'immatriculation. C'est dit tel quel sur la page :
 * on ne comble pas un trou laissé par le prestataire.
 * ------------------------------------------------------------------------- */
export const HEBERGEUR = {
  denomination: 'Vercel Inc.',
  precision: 'société de droit du Delaware, États-Unis',
  adresse: '440 N Barranca Ave #4133, Covina, CA 91723, États-Unis',
  telephone: null as Champ,
  contact: 'privacy@vercel.com',
  site: 'https://vercel.com',
  releveLe: '2026-12-08',
} as const;

/* ---------------------------------------------------------------------------
 * L'HÉBERGEMENT DES DONNÉES — ce n'est pas la même chose que l'hébergement du
 * site, et les deux doivent être dits.
 *
 * Relevé le 8 décembre 2026 :
 * · dénomination et adresse — supabase.com/terms, article 1(j) :
 *   « Supabase Pte. Ltd., a Singapore corporate entity, with a place of
 *   business located at 65 Chulia Street #38-02/03, OCBC Centre,
 *   Singapore 049513 » ;
 * · contact — supabase.com/privacy, section « Contact Us » ;
 * · la base d'un projet reste dans la région choisie — supabase.com/legal/dpa,
 *   article 6.1 ;
 * · les régions européennes tournent sur AWS — docs Supabase, page
 *   « Regions » (eu-west-1 Irlande, eu-west-3 Paris, eu-central-1 Francfort,
 *   eu-north-1 Stockholm) ;
 * · Amazon Web Services, Inc. figure comme sous-traitant « Provision of
 *   hosting services » dans la liste Supabase du 12 octobre 2026.
 * ------------------------------------------------------------------------- */
export const HEBERGEUR_DONNEES = {
  denomination: 'Supabase Pte. Ltd.',
  precision: 'société de droit singapourien',
  adresse: '65 Chulia Street #38-02/03, OCBC Centre, Singapore 049513',
  contact: 'privacy@supabase.com',
  site: 'https://supabase.com',
  /**
   * La région exacte du projet, telle qu'elle apparaît dans le tableau de
   * bord Supabase — par exemple « eu-west-3 (Paris) ». Elle ne se devine
   * pas : elle a été choisie à la création du projet et ne peut plus être
   * changée ensuite.
   */
  region: null as Champ,
  sousJacent: 'Amazon Web Services, Inc.',
  releveLe: '2026-12-08',
} as const;

/* ---------------------------------------------------------------------------
 * LA MÉDIATION DE LA CONSOMMATION.
 *
 * Articles L. 612-1 et R. 616-1 du code de la consommation : un
 * professionnel qui vend à des consommateurs doit avoir adhéré à un
 * dispositif de médiation et en communiquer les coordonnées, y compris
 * l'adresse du site, sur son site et sur ses conditions de vente.
 *
 * Tant que l'adhésion n'est pas prise, la page le dit plutôt que de citer un
 * médiateur au hasard — nommer un médiateur auquel on n'a pas adhéré serait
 * une information fausse donnée au consommateur.
 * ------------------------------------------------------------------------- */
export const MEDIATEUR = {
  nom: null as Champ,
  adresse: null as Champ,
  site: null as Champ,
} as const;

/* ---------------------------------------------------------------------------
 * LES SOUS-TRAITANTS, au sens de l'article 28 du RGPD.
 *
 * Un seul tableau, lu par la politique de confidentialité. Chaque ligne dit
 * ce que le prestataire fait POUR NOUS et où il le fait — pas sa plaquette.
 * ------------------------------------------------------------------------- */
export type SousTraitant = {
  nom: string;
  role: string;
  /** Pays d'établissement du prestataire, pas forcément celui des serveurs. */
  pays: string;
  /** Là où les données sont effectivement traitées, quand on le sait. */
  lieu?: string;
  site: string;
};

export const SOUS_TRAITANTS: SousTraitant[] = [
  {
    nom: 'Supabase Pte. Ltd.',
    role: 'Base de données, authentification et stockage des fichiers',
    pays: 'Singapour',
    lieu: 'Union européenne (région du projet, sur AWS)',
    site: 'https://supabase.com',
  },
  {
    nom: 'Vercel Inc.',
    role: 'Hébergement du site et exécution des pages',
    pays: 'États-Unis',
    site: 'https://vercel.com',
  },
  {
    nom: 'Stripe, Inc. / Stripe Payments Europe, Ltd.',
    role: 'Paiement des abonnements et facturation',
    pays: 'États-Unis / Irlande',
    site: 'https://stripe.com',
  },
  {
    nom: 'Anthropic PBC',
    role: "Génération des textes (intrigue, script, storyboard) à partir de l'idée saisie",
    pays: 'États-Unis',
    site: 'https://www.anthropic.com',
  },
  {
    nom: 'ElevenLabs Inc.',
    role: 'Synthèse des voix off à partir du script',
    pays: 'États-Unis',
    site: 'https://elevenlabs.io',
  },
  {
    nom: 'Google LLC',
    role: 'Génération des images de personnages et de décors (Gemini)',
    pays: 'États-Unis',
    site: 'https://ai.google.dev',
  },
  {
    nom: 'Amazon Web Services, Inc.',
    role: 'Rendu des vidéos et stockage technique',
    pays: 'États-Unis',
    lieu: 'Union européenne (région de rendu)',
    site: 'https://aws.amazon.com',
  },
  {
    nom: 'Resend, Inc.',
    role: 'Envoi des emails de connexion et de service',
    pays: 'États-Unis',
    site: 'https://resend.com',
  },
];

/** Le nom à afficher pour l'éditeur : « Prénom NOM, Entrepreneur individuel ». */
export const nomEditeur = (): Champ =>
  EDITEUR.nom && EDITEUR.forme ? `${EDITEUR.nom}, ${EDITEUR.forme}` : EDITEUR.nom;

/** Le directeur de la publication : lui, sauf mention contraire. */
export const directeurPublication = (): Champ => EDITEUR.directeurPublication ?? EDITEUR.nom;

/** Combien de cases restent à remplir — utilisé par le bandeau en haut de page. */
export const champsACompleter = (): number =>
  [
    EDITEUR.nom,
    EDITEUR.adresse,
    EDITEUR.telephone,
    EDITEUR.email,
    EDITEUR.siret,
    EDITEUR.tva,
    HEBERGEUR_DONNEES.region,
    MEDIATEUR.nom,
  ].filter((v) => !v).length;
