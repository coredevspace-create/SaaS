import * as THREE from 'three';

/**
 * L'« écran-rêve » : ce que le tableau de la classe montre pendant un plan.
 *
 * CE QUI A ÉTÉ RETIRÉ, ET POURQUOI
 *
 * La version du spike dessinait un cheval dans un pré, en dur, au canvas, et
 * se servait de `illustration` comme simple clé de cache. Autrement dit : quel
 * que soit le texte, le tableau montrait un cheval. Ça n'a tenu que parce que
 * la première histoire parlait d'un cheval. Pour toutes les autres, le moteur
 * affichait avec aplomb une image sans rapport avec le récit — le pire mode de
 * défaillance possible, puisque rien ne plante et que la vidéo part quand même.
 *
 * CE QUI LE REMPLACE
 *
 * Un dessin À LA CRAIE composé à partir des mots de la description. Le trait
 * blanc sur l'ardoise est volontairement pauvre : un contour maladroit sur un
 * tableau de classe se lit comme un dessin de prof, là où un aplat de couleurs
 * raté se lit comme un bug. Le style absorbe l'imprécision.
 *
 * Et surtout : QUAND ON NE SAIT PAS DESSINER, ON NE DESSINE PAS. Si aucun mot
 * de la description ne correspond au vocabulaire ci-dessous, la fonction rend
 * `null` et la salle affiche une ardoise propre. Un tableau vide n'est jamais
 * faux ; un tableau qui montre autre chose que l'histoire, si.
 *
 * Le vocabulaire est petit et le restera : il tient la place jusqu'à ce que
 * l'étape de mise en scène écrive elle-même le SVG (§6 étape 4), ce qui est la
 * seule façon d'illustrer une histoire quelconque.
 */

type Pen = CanvasRenderingContext2D;

const W = 768;
const H = 320;
const CHALK = '#dde6da';

/** Trait tremblé : une ligne parfaitement droite ne ressemble pas à de la craie. */
function wobble(c: Pen, pts: [number, number][], close = false) {
  c.beginPath();
  pts.forEach(([x, y], i) => {
    // Décalage déterministe : même dessin à chaque image, donc pas de
    // scintillement d'une image à l'autre.
    const j = Math.sin(i * 12.9898 + x * 0.013 + y * 0.021) * 1.4;
    if (i === 0) c.moveTo(x + j, y - j);
    else c.lineTo(x + j, y - j);
  });
  if (close) c.closePath();
  c.stroke();
}

const circle = (c: Pen, x: number, y: number, r: number) => {
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.stroke();
};

/**
 * Le vocabulaire.
 *
 * Chaque entrée dessine dans un carré de 100 × 100 centré sur l'origine ; la
 * mise en page s'occupe de l'échelle et de la position. Les clés sont les
 * racines des mots français, comparées sans accents.
 */
const VOCAB: Record<string, { mots: string[]; dessin: (c: Pen) => void }> = {
  cheval: {
    mots: ['cheval', 'chevaux', 'poney', 'jument', 'etalon'],
    dessin: (c) => {
      wobble(c, [[-44, 20], [-40, -8], [-18, -18], [14, -18], [34, -8], [40, 14], [34, 22]]);
      wobble(c, [[-44, 20], [-40, 40], [-36, 40]]);   // patte avant gauche
      wobble(c, [[-16, 22], [-14, 42], [-10, 42]]);
      wobble(c, [[16, 22], [18, 42], [22, 42]]);
      wobble(c, [[34, 22], [36, 42], [40, 42]]);
      wobble(c, [[34, -8], [46, -30], [40, -40], [26, -38], [22, -24]]); // encolure + tête
      wobble(c, [[26, -38], [24, -48], [30, -42]]);   // oreille
      wobble(c, [[-40, -8], [-52, -26], [-48, 6]]);   // queue
      c.beginPath(); c.arc(32, -36, 1.8, 0, Math.PI * 2); c.fill();
    },
  },
  soleil: {
    mots: ['soleil', 'ensoleille'],
    dessin: (c) => {
      circle(c, 0, 0, 22);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        wobble(c, [[Math.cos(a) * 30, Math.sin(a) * 30], [Math.cos(a) * 44, Math.sin(a) * 44]]);
      }
    },
  },
  maison: {
    mots: ['maison', 'cabane', 'chalet', 'villa', 'immeuble'],
    dessin: (c) => {
      wobble(c, [[-36, 44], [-36, -6], [36, -6], [36, 44]], true);
      wobble(c, [[-46, -6], [0, -42], [46, -6]]);
      wobble(c, [[-12, 44], [-12, 12], [10, 12], [10, 44]]);
      wobble(c, [[18, 2], [18, 22], [30, 22], [30, 2]], true);
    },
  },
  arbre: {
    mots: ['arbre', 'foret', 'chene', 'sapin', 'pommier'],
    dessin: (c) => {
      wobble(c, [[-7, 46], [-7, 6], [7, 6], [7, 46]]);
      circle(c, 0, -14, 30);
      circle(c, -20, 2, 17);
      circle(c, 20, 2, 17);
    },
  },
  etoile: {
    mots: ['etoile', 'etoiles', 'star'],
    dessin: (c) => {
      const p: [number, number][] = [];
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const r = i % 2 ? 17 : 42;
        p.push([Math.cos(a) * r, Math.sin(a) * r]);
      }
      wobble(c, p, true);
    },
  },
  coeur: {
    mots: ['coeur', 'amour', 'amoureux', 'amoureuse'],
    dessin: (c) => {
      c.beginPath();
      c.moveTo(0, 38);
      c.bezierCurveTo(-52, 2, -30, -40, 0, -14);
      c.bezierCurveTo(30, -40, 52, 2, 0, 38);
      c.stroke();
    },
  },
  voiture: {
    mots: ['voiture', 'auto', 'bagnole', 'camion', 'bus'],
    dessin: (c) => {
      wobble(c, [[-46, 20], [-40, -2], [-18, -4], [-8, -24], [18, -24], [28, -4], [46, 0], [46, 20]], true);
      circle(c, -26, 24, 11);
      circle(c, 26, 24, 11);
    },
  },
  nuage: {
    mots: ['nuage', 'nuages', 'ciel', 'orage', 'pluie'],
    dessin: (c) => {
      circle(c, -22, 6, 18);
      circle(c, 2, -6, 24);
      circle(c, 26, 6, 17);
      wobble(c, [[-38, 22], [40, 22]]);
    },
  },
  fleur: {
    mots: ['fleur', 'fleurs', 'rose', 'tulipe', 'jardin'],
    dessin: (c) => {
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        circle(c, Math.cos(a) * 20, Math.sin(a) * 20 - 12, 12);
      }
      circle(c, 0, -12, 8);
      wobble(c, [[0, 2], [2, 46]]);
      wobble(c, [[2, 26], [22, 18]]);
    },
  },
  poisson: {
    mots: ['poisson', 'poissons', 'mer', 'ocean', 'requin'],
    dessin: (c) => {
      c.beginPath();
      c.moveTo(-30, 0);
      c.quadraticCurveTo(0, -26, 30, 0);
      c.quadraticCurveTo(0, 26, -30, 0);
      c.stroke();
      wobble(c, [[30, 0], [48, -16], [48, 16]], true);
      c.beginPath(); c.arc(-14, -4, 2.4, 0, Math.PI * 2); c.fill();
    },
  },
  chat: {
    mots: ['chat', 'chaton', 'minou'],
    dessin: (c) => {
      circle(c, 0, -6, 28);
      wobble(c, [[-22, -22], [-26, -46], [-6, -30]], true);
      wobble(c, [[22, -22], [26, -46], [6, -30]], true);
      c.beginPath(); c.arc(-11, -10, 2.4, 0, Math.PI * 2); c.fill();
      c.beginPath(); c.arc(11, -10, 2.4, 0, Math.PI * 2); c.fill();
      wobble(c, [[-28, 2], [-48, -2]]);
      wobble(c, [[28, 2], [48, -2]]);
      wobble(c, [[0, 24], [0, 46], [26, 46]]);
    },
  },
  chien: {
    mots: ['chien', 'chiot', 'toutou'],
    dessin: (c) => {
      wobble(c, [[-38, 16], [-34, -8], [18, -8], [26, 16]], true);
      wobble(c, [[-34, 16], [-32, 40]]);
      wobble(c, [[22, 16], [24, 40]]);
      circle(c, 34, -22, 17);
      wobble(c, [[26, -34], [22, -52], [40, -40]], true);
      wobble(c, [[-38, -2], [-54, -22]]);
      c.beginPath(); c.arc(44, -20, 2.6, 0, Math.PI * 2); c.fill();
    },
  },
  gateau: {
    mots: ['gateau', 'anniversaire', 'bougie', 'bougies'],
    dessin: (c) => {
      wobble(c, [[-38, 44], [-38, 4], [38, 4], [38, 44]], true);
      wobble(c, [[-38, 20], [38, 20]]);
      for (const x of [-18, 0, 18]) {
        wobble(c, [[x, 4], [x, -16]]);
        c.beginPath();
        c.ellipse(x, -22, 4, 7, 0, 0, Math.PI * 2);
        c.stroke();
      }
    },
  },
  argent: {
    mots: ['argent', 'euro', 'euros', 'billet', 'riche', 'fortune', 'piece'],
    dessin: (c) => {
      wobble(c, [[-44, -24], [44, -24], [44, 24], [-44, 24]], true);
      circle(c, 0, 0, 16);
      c.font = 'bold 30px Georgia, serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('€', 0, 1);
    },
  },
  trophee: {
    mots: ['trophee', 'coupe', 'medaille', 'champion', 'victoire', 'gagne'],
    dessin: (c) => {
      wobble(c, [[-24, -34], [24, -34], [20, 2], [-20, 2]], true);
      wobble(c, [[-24, -26], [-40, -20], [-30, -4], [-21, -6]]);
      wobble(c, [[24, -26], [40, -20], [30, -4], [21, -6]]);
      wobble(c, [[0, 2], [0, 24]]);
      wobble(c, [[-22, 40], [22, 40], [16, 24], [-16, 24]], true);
    },
  },
  fusee: {
    mots: ['fusee', 'espace', 'planete', 'astronaute', 'lune'],
    dessin: (c) => {
      wobble(c, [[0, -48], [16, -14], [16, 22], [-16, 22], [-16, -14]], true);
      circle(c, 0, -8, 8);
      wobble(c, [[-16, 8], [-34, 34], [-16, 26]], true);
      wobble(c, [[16, 8], [34, 34], [16, 26]], true);
      wobble(c, [[-8, 22], [-4, 42]]);
      wobble(c, [[8, 22], [4, 42]]);
    },
  },
  barriere: {
    mots: ['barriere', 'enclos', 'cloture', 'ferme', 'pre', 'prairie', 'champ'],
    dessin: (c) => {
      for (const x of [-42, -14, 14, 42]) wobble(c, [[x, -26], [x, 36]]);
      wobble(c, [[-50, -8], [50, -12]]);
      wobble(c, [[-50, 14], [50, 10]]);
    },
  },
  ballon: {
    mots: ['ballon', 'foot', 'football', 'basket', 'sport', 'match'],
    dessin: (c) => {
      circle(c, 0, 0, 34);
      wobble(c, [[-8, -30], [-22, -10], [-14, 14], [14, 14], [22, -10], [8, -30]], true);
      wobble(c, [[-8, -30], [0, -34]]);
      wobble(c, [[-22, -10], [-34, -14]]);
      wobble(c, [[22, -10], [34, -14]]);
      wobble(c, [[-14, 14], [-20, 30]]);
      wobble(c, [[14, 14], [20, 30]]);
    },
  },
};

const norm = (s: string) =>
  s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]/g, ' ');

/** Les entrées du vocabulaire citées par la description, dans l'ordre du texte. */
export function sujets(description: string): string[] {
  const texte = ` ${norm(description)} `;
  const trouves: { cle: string; at: number }[] = [];
  for (const [cle, { mots }] of Object.entries(VOCAB)) {
    let best = -1;
    for (const mot of mots) {
      const at = texte.indexOf(` ${mot} `);
      if (at !== -1 && (best === -1 || at < best)) best = at;
    }
    if (best !== -1) trouves.push({ cle, at: best });
  }
  // Trois sujets au maximum : au-delà, le tableau devient une planche
  // d'encyclopédie et plus personne ne lit l'histoire.
  return trouves.sort((a, b) => a.at - b.at).slice(0, 3).map((t) => t.cle);
}

function paint(description: string): HTMLCanvasElement | null {
  const cles = sujets(description);
  if (cles.length === 0) return null;

  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const c = cv.getContext('2d')!;
  // Fond TRANSPARENT : l'ardoise est déjà là, en 3D, avec sa propre lumière.
  // Peindre un fond ici ferait un rectangle plus clair collé sur le tableau.
  c.clearRect(0, 0, W, H);

  c.strokeStyle = CHALK;
  c.fillStyle = CHALK;
  c.lineWidth = 5;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  // La craie dépose un peu de poussière autour du trait. Une ombre floue de
  // la même couleur le suggère — mais à peine : montée à 0,45 d'opacité sur
  // 7 px de flou, le dessin virait au tube néon.
  c.shadowColor = 'rgba(226,236,224,0.22)';
  c.shadowBlur = 3;

  const pas = W / (cles.length + 1);
  const echelle = cles.length === 1 ? 1.5 : cles.length === 2 ? 1.25 : 1.0;
  cles.forEach((cle, i) => {
    c.save();
    c.translate(pas * (i + 1), H * 0.5);
    c.scale(echelle, echelle);
    VOCAB[cle]!.dessin(c);
    c.restore();
  });

  return cv;
}

/**
 * Ce qui traîne sur l'ardoise en permanence : traces d'éponge et restes de
 * la leçon précédente.
 *
 * Sans ça, un plan cadré sur le tableau alors que la description sort du
 * vocabulaire donne un grand rectangle vert uni sur toute la hauteur de
 * l'image — deux secondes de vidéo pour rien. C'était le cas de quatre plans
 * sur dix-sept de la première vidéo.
 *
 * L'écriture est volontairement ILLISIBLE : des traits de longueurs
 * irrégulières. Un texte réel serait soit inventé, soit sans rapport avec
 * l'histoire, et un spectateur qui lit le tableau ne regarde plus les
 * personnages. On veut la trace, pas le contenu.
 */
function paintDust(): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const c = cv.getContext('2d')!;
  c.clearRect(0, 0, W, H);

  // Coups d'éponge : de larges arcs très pâles, c'est la signature visuelle
  // d'un tableau noir. Peu nombreux et nettement courbés — alignés et
  // réguliers, ils passaient pour un défaut d'image, pas pour de l'éponge.
  c.strokeStyle = 'rgba(226,236,224,0.085)';
  c.lineCap = 'round';
  for (let i = 0; i < 4; i++) {
    c.lineWidth = 42 + (i % 2) * 18;
    const y = 58 + i * 72;
    c.beginPath();
    c.moveTo(-20, y + 24);
    c.bezierCurveTo(W * 0.3, y - 34, W * 0.62, y + 40, W + 20, y - 16);
    c.stroke();
  }

  // Restes de la leçon, répartis sur TOUTE la largeur : groupés dans un coin
  // ils sortaient du cadre dès que la caméra visait l'autre moitié du
  // tableau, et le plan redevenait vide.
  const colonne = (x0: number, y0: number, longueurs: number[], alpha: number) => {
    c.strokeStyle = `rgba(226,236,224,${alpha})`;
    c.lineWidth = 4;
    wobble(c, [[x0, y0], [x0 + longueurs[0]!, y0]]);
    c.lineWidth = 3;
    longueurs.slice(1).forEach((l, i) => wobble(c, [[x0, y0 + 26 + i * 23], [x0 + l, y0 + 26 + i * 23]]));
  };
  colonne(54, 44, [168, 132, 196, 104], 0.4);
  colonne(330, 58, [120, 178, 96], 0.3);
  colonne(566, 40, [150, 108, 164, 122], 0.36);
  colonne(300, 214, [96, 148], 0.26);
  colonne(596, 236, [128, 84], 0.24);

  return cv;
}

let dust: THREE.CanvasTexture | null = null;

/** La texture permanente du tableau. Toujours présente, jamais informative. */
export function boardDust(): THREE.CanvasTexture {
  if (!dust) {
    dust = new THREE.CanvasTexture(paintDust());
    dust.colorSpace = THREE.SRGBColorSpace;
    dust.anisotropy = 1;
  }
  return dust;
}

const cache = new Map<string, THREE.CanvasTexture | null>();

/**
 * Texture du tableau, ou `null` quand la description sort du vocabulaire.
 *
 * L'appelant DOIT traiter le `null` : c'est le cas normal, pas une erreur.
 */
export function boardTexture(description: string): THREE.CanvasTexture | null {
  const hit = cache.get(description);
  if (hit !== undefined) return hit;
  const cv = paint(description);
  const tex = cv ? new THREE.CanvasTexture(cv) : null;
  if (tex) {
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 1;
  }
  cache.set(description, tex);
  return tex;
}
