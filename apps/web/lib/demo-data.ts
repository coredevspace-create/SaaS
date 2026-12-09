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
  /**
   * Lecture automatique en boucle : DÉSACTIVÉE tant que la vidéo d'exemple est
   * le rendu du prototype. Il contient des images fausses (caméra dans la tête
   * des personnages en gros plan, caméra derrière la prof) qu'on ne veut pas
   * faire tourner en boucle en haut de la landing. Repasser à true avec les
   * vraies vidéos d'exemple.
   */
  autoplay: false,
};

/**
 * Galerie : chaque carte montre un procédé du format. La lecture boucle sur
 * une fenêtre [start, end] choisie image par image dans le rendu du prototype
 * pour n'inclure aucune image défectueuse.
 */
export const GALLERY = [
  { id: 'accroche', poster: '/examples/large.jpg', start: 0.55, end: 1.15, label: "L'accroche", detail: 'Contre-plongée et cartouche de temps' },
  { id: 'plan-large', poster: '/examples/plan-large.jpg', start: 1.6, end: 3.1, label: 'Le plan large', detail: 'La classe entière, pour situer' },
  { id: 'gros-plan', poster: '/examples/gros-plan.jpg', start: 6.2, end: 7.3, label: 'Le gros plan', detail: "L'émotion sur le visage" },
  { id: 'ecran-reve', poster: '/examples/ecran-reve.jpg', start: 9.2, end: 11.1, label: "L'écran-rêve", detail: 'Ce que le narrateur imagine, au tableau' },
  { id: 'texte-flottant', poster: '/examples/texte-flottant.jpg', start: 22.2, end: 23.1, label: 'Le texte flottant', detail: 'Le « −1500 € » façon jeu vidéo' },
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
