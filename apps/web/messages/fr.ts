/**
 * Textes de l'interface, en français. Regroupés ici pour pouvoir ajouter
 * l'anglais et l'espagnol (§3) sans toucher aux composants : un fichier
 * `en.ts` de même forme suffira.
 */
export const fr = {
  nav: {
    examples: 'Exemples',
    how: 'Comment ça marche',
    pricing: 'Tarifs',
    faq: 'FAQ',
    login: 'Se connecter',
    start: 'Commencer',
    language: 'Langue : français. Anglais et espagnol bientôt.',
    menu: 'Menu',
    close: 'Fermer le menu',
  },
  hero: {
    titleStart: "Ton idée d'histoire,",
    titleEnd: 'une vidéo animée en 10 minutes.',
    lead:
      "Écris une phrase. Storybloc écrit le script, met en scène des personnages 3D, ajoute la voix off et les sous-titres. Tu télécharges une vidéo verticale prête à poster.",
    cta: 'Créer ma première vidéo',
    secondary: 'Voir un exemple',
    reassurance: ['1 vidéo d’essai offerte', 'Sans carte bancaire', 'Aucune 3D à apprendre'],
    videoLabel: "Exemple de vidéo générée : une salle de classe en 3D, sous-titres mot à mot",
    videoNote: 'Rendu du prototype, script de test',
  },
  stats: [
    { value: '1080 × 1920', label: 'MP4 vertical, 30 images/s' },
    { value: '30 à 120 s', label: 'par vidéo, au choix' },
    { value: '1 crédit', label: '= 30 secondes de vidéo' },
    { value: '< 10 min', label: "de l'idée au MP4, c'est l'objectif" },
  ],
  how: {
    eyebrow: 'Comment ça marche',
    titleStart: 'Trois étapes,',
    titleEnd: 'zéro logiciel 3D.',
    lead: "Tu gardes la main sur l'histoire. On s'occupe de l'animation, de la voix et du montage.",
    steps: [
      {
        title: "1. L'idée",
        text: "Une à trois phrases, le ton, la durée et la voix. Ou colle directement ton script.",
      },
      {
        title: '2. Le storyboard',
        text: "En 30 secondes, l'histoire est découpée en scènes. Tu réécris une réplique, changes un plan, régénères une scène.",
      },
      {
        title: '3. La vidéo',
        text: 'Tu lances le rendu. Quelques minutes plus tard : MP4, sous-titres SRT, description et hashtags.',
      },
    ],
  },
  gallery: {
    eyebrow: 'Exemples',
    titleStart: 'Les codes du format,',
    titleEnd: 'déjà intégrés.',
    lead: "Accroche, gros plans, écran-rêve, texte flottant : chaque vidéo reprend ce qui fait rester les gens jusqu'à la fin.",
    hint: 'Survole ou touche une carte pour la lancer.',
    note: "Images d'un rendu du prototype à partir d'un script de test. Les exemples clients arriveront avec la bêta.",
  },
  editor: {
    eyebrow: "L'éditeur",
    titleStart: 'Tout se corrige',
    titleEnd: 'avant le rendu.',
    lead: "Le storyboard est découpé en scènes. Tu modifies le texte, le décor, le cadrage ou ce qui s'affiche au tableau, sans toucher à la 3D.",
    note: "Données d'exemple",
    points: ['Réplique modifiable scène par scène', 'Aperçu de chaque plan', 'Régénérer une scène ou la voix'],
  },
  pricing: {
    eyebrow: 'Tarifs',
    titleStart: 'Des crédits,',
    titleEnd: 'pas de surprise.',
    lead: "1 crédit = 30 secondes de vidéo. Le crédit n'est débité qu'au rendu final, et rendu si le rendu échoue.",
    monthly: 'Mensuel',
    annual: 'Annuel',
    annualHint: '2 mois offerts',
    period: { month: '/ mois', year: '/ an' },
    perMonth: 'soit {x} / mois',
    credits: '{n} crédits / mois',
    creditsOnce: '{n} crédit, une fois',
    videos: '≈ {n} vidéos de 60 s',
    recommended: 'Recommandé',
    soon: 'bientôt',
    ctaFree: "Commencer l'essai",
    cta: 'Choisir {plan}',
    packTitle: 'Pack ponctuel',
    packText: '{n} crédits valables {m} mois, sans abonnement. Environ {v} vidéos de 60 s.',
    packCta: 'Acheter un pack',
    footnote: 'Prix TTC. Sans engagement, résiliable en deux clics. Les crédits mensuels non utilisés sont reportés un mois.',
  },
  faq: {
    eyebrow: 'FAQ',
    title: 'Questions fréquentes',
    items: [
      {
        q: 'Comment fonctionnent les crédits ?',
        a: "1 crédit correspond à 30 secondes de vidéo rendue : une vidéo de 60 s coûte 2 crédits. Écrire et corriger le storyboard est gratuit (jusqu'à 5 régénérations par projet) ; seul le rendu final consomme des crédits.",
      },
      {
        q: 'Que se passe-t-il si le rendu échoue ?',
        a: 'Tes crédits sont réservés au lancement du rendu et rendus automatiquement si le rendu échoue. Tu ne paies que les vidéos que tu peux télécharger.',
      },
      {
        q: 'À qui appartiennent les vidéos ?',
        a: "À toi. Tu es propriétaire des vidéos générées et libre de les publier où tu veux. Tu restes responsable de leur publication.",
      },
      {
        q: 'Dans quelles langues ?',
        a: "En français au lancement, voix et sous-titres compris. L'anglais et l'espagnol arrivent ensuite.",
      },
      {
        q: 'Quels contenus sont interdits ?',
        a: "Les personnes réelles et les marques, la violence, la haine, le harcèlement, et tout contenu romantique ou sexuel impliquant des personnages mineurs. Chaque idée est vérifiée avant toute génération ; en cas de refus, tu sais pourquoi.",
      },
      {
        q: 'Je peux résilier quand je veux ?',
        a: "Oui, sans engagement, en deux clics depuis ton espace Abonnement. Tu gardes tes crédits jusqu'à la fin de la période payée.",
      },
      {
        q: 'Mes vidéos sont-elles conservées ?',
        a: '90 jours après leur création, puis supprimées automatiquement, sauf celles que tu as mises en favori. Pense à les télécharger.',
      },
      {
        q: 'Faut-il savoir animer ?',
        a: "Non. Tu ne touches jamais à la 3D : tu écris, tu choisis, tu corriges du texte. Les personnages, la caméra et le montage sont automatiques.",
      },
    ],
  },
  finalCta: {
    titleStart: 'Ta prochaine vidéo',
    titleEnd: 'commence par une phrase.',
    lead: 'Une vidéo d’essai offerte, sans carte bancaire.',
    cta: 'Créer ma première vidéo',
  },
  footer: {
    tagline: 'Des vidéos animées en 3D à partir d’une idée.',
    product: 'Produit',
    legal: 'Légal',
    legalLinks: {
      mentions: 'Mentions légales',
      cgu: "Conditions d'utilisation",
      cgv: 'Conditions de vente',
      privacy: 'Confidentialité',
    },
    copyright: '© 2026 Storybloc',
  },
  auth: {
    title: 'Connexion',
    heading: 'Content de te voir',
    lead: 'Connecte-toi ou crée ton compte en un clic. Pas de mot de passe à retenir.',
    google: 'Continuer avec Google',
    or: 'ou',
    email: 'Ton email',
    emailPlaceholder: 'toi@exemple.fr',
    magic: 'Recevoir un lien de connexion',
    sending: 'Envoi…',
    sentTitle: 'Vérifie ta boîte mail',
    sentText: 'On vient d’envoyer un lien de connexion à {email}. Il est valable une heure. Pense à regarder dans les indésirables.',
    sentAgain: 'Utiliser une autre adresse',
    invalidEmail: 'Cette adresse email ne semble pas valide.',
    error: 'La connexion a échoué. Réessaie dans un instant.',
    callbackError: 'Le lien de connexion a expiré ou a déjà servi. Demande-en un nouveau.',
    rgpd:
      'En continuant, tu acceptes les conditions d’utilisation. Ton email sert uniquement à te connecter et à te prévenir quand une vidéo est prête.',
    privacy: 'Politique de confidentialité',
    terms: "Conditions d'utilisation",
    notConfigured: 'Connexion indisponible : Supabase n’est pas configuré sur ce serveur (variables NEXT_PUBLIC_SUPABASE_URL et NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY).',
    fixtureEnter: 'Entrer en mode aperçu',
  },
  onboarding: {
    title: 'Bienvenue',
    heading: 'Une dernière chose',
    lead: 'On a besoin de ta date de naissance : la loi fixe un âge minimum pour créer un compte, et le paiement en ligne est réservé aux majeurs.',
    name: 'Ton prénom ou pseudo',
    namePlaceholder: 'Comment on t’appelle ?',
    birth: 'Date de naissance',
    submit: 'Continuer',
    saving: 'Enregistrement…',
    invalidDate: 'Indique une date de naissance valide.',
    under15Title: 'Storybloc n’est pas encore pour toi',
    under15Text:
      "En France, il faut avoir au moins 15 ans pour créer un compte sur un service en ligne sans l'accord d'un parent. Nous n'avons enregistré aucune information. Reviens nous voir plus tard !",
    under15Back: "Retour à l'accueil",
    minorNote: 'Entre 15 et 18 ans, tu peux créer et télécharger tes vidéos, mais le paiement est réservé aux majeurs.',
    error: 'Impossible d’enregistrer pour le moment. Réessaie.',
  },
  preview: {
    banner: 'Mode aperçu : données d’exemple, Supabase n’est pas configuré. Rien n’est enregistré.',
  },
  legal: {
    todo: 'TODO — texte à rédiger et à faire valider par un juriste avant le lancement. Aucun texte juridique n’est inventé ici.',
    back: "Retour à l'accueil",
  },
} as const;

export type Messages = typeof fr;

/** Remplace {clé} dans une chaîne. */
export const t = (s: string, vars: Record<string, string | number>) =>
  s.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? `{${k}}`));
