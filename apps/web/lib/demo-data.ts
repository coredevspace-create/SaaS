/**
 * DONNÉES D'EXEMPLE de la landing. Rien ici ne vient d'un vrai utilisateur.
 *
 * La vidéo et les images sont un vrai rendu du moteur actuel (prototype), à
 * partir d'un script de test écrit à la main : ce n'est pas une vidéo
 * produite par un client. Remplacer par les 20 vidéos d'exemple du §12.
 */

export const EXAMPLE_VIDEO = {
  src: '/examples/cheval-imaginaire.mp4',
  poster: '/examples/large.jpg',
  title: 'Le cheval imaginaire',
  durationS: 25,
};

/** Galerie : chaque carte montre un procédé du format, à un instant du rendu. */
export const GALLERY = [
  { id: 'accroche', poster: '/examples/large.jpg', start: 0, label: "L'accroche", detail: 'Contre-plongée et cartouche de temps' },
  { id: 'gros-plan', poster: '/examples/gros-plan.jpg', start: 3, label: 'Le gros plan', detail: "L'émotion sur le visage" },
  { id: 'reaction', poster: '/examples/reaction.jpg', start: 6.2, label: 'La réaction', detail: 'Les expressions changent avec la phrase' },
  { id: 'ecran-reve', poster: '/examples/ecran-reve.jpg', start: 9, label: "L'écran-rêve", detail: 'Ce que le narrateur imagine, au tableau' },
  { id: 'texte-flottant', poster: '/examples/texte-flottant.jpg', start: 21.2, label: 'Le texte flottant', detail: 'Le « −1500 € » façon jeu vidéo' },
] as const;

/** Démo de l'éditeur : un projet fictif. */
export const DEMO_PROJECT = {
  title: 'Le cheval imaginaire',
  durationS: 30,
  scenes: [
    { line: "Lundi, j'ai dit à toute la classe que j'avais un cheval.", shot: 'Contre-plongée', ms: 2880 },
    { line: "C'était faux, évidemment, j'habite au troisième étage.", shot: 'Gros plan', ms: 3120 },
    { line: 'Mardi, Mathis voulait voir une photo de lui.', shot: 'Gros plan', ms: 2900 },
    { line: "J'ai dessiné un cheval blanc pendant tout le cours d'anglais.", shot: "Par-dessus l'épaule", ms: 2950 },
    { line: 'Mercredi, la prof a demandé son nom devant tout le monde.', shot: 'Plan moyen', ms: 3320 },
    { line: "J'ai répondu Tonnerre, sans réfléchir une seule seconde.", shot: 'Gros plan', ms: 3470 },
  ],
};
