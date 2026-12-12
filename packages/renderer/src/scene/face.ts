import * as THREE from 'three';
import type { Expression } from '@storybloc/shared';

/**
 * Les expressions sont DESSINÉES, pas modélisées.
 *
 * Un plan texturé sur la face du cube-tête, comme dans le format de référence.
 * Zéro géométrie ajoutée, zéro morph target : une expression de plus coûte une
 * dizaine de lignes et rien au rendu, puisque chaque texture est peinte une
 * fois et mise en cache pour toute la vidéo.
 *
 * Quatorze expressions, et non plus huit. Avec huit, la mise en scène
 * retombait sans cesse sur les trois mêmes et tous les personnages portaient
 * le même visage de circonstance ; les écarts qui comptent à l'image — gêne,
 * fierté, perplexité, fou rire — n'existaient tout simplement pas.
 *
 * Deux variantes se superposent à l'expression : les CILS et le ROUGE À
 * LÈVRES. Ce sont des traits de dessin, pas un genre : rien n'empêche de les
 * poser sur qui on veut. Ils doublent le nombre de visages distincts sans
 * doubler le travail.
 */

/**
 * Le dessin est pensé dans un carré de 128, mais rastérisé à 256.
 *
 * En gros plan la tête occupe environ 500 px de large : une texture de 128 est
 * agrandie quatre fois et les yeux deviennent deux taches molles. Doubler la
 * résolution ne change rien au coût de rendu (c'est le travail par pixel
 * d'écran qui compte, pas la taille de la texture) et le trait redevient net.
 */
const UNITS = 128;
const SIZE = 256;

const TRAIT = '#1a1a22';
const EYE_Y = 52;
const LX = 44;
const RX = 84;

type Pen = CanvasRenderingContext2D;

const stroke = (c: Pen, w = 5) => {
  c.strokeStyle = TRAIT;
  c.lineWidth = w;
  c.lineCap = 'round';
  c.lineJoin = 'round';
};

function drawEye(c: Pen, x: number, y: number, w: number, h: number) {
  c.fillStyle = TRAIT;
  c.beginPath();
  c.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
  c.fill();
}

/** Œil avec un reflet : c'est le reflet qui fait la différence entre un regard
 *  et deux trous. Il ne se voit qu'en gros plan, et ne coûte rien ailleurs. */
function drawEyeShiny(c: Pen, x: number, y: number, w: number, h: number) {
  drawEye(c, x, y, w, h);
  c.fillStyle = 'rgba(255,255,255,0.85)';
  c.beginPath();
  c.ellipse(x + w * 0.34, y - h * 0.36, w * 0.28, h * 0.26, 0, 0, Math.PI * 2);
  c.fill();
}

function drawClosedEye(c: Pen, x: number, y: number, w: number, courbe = 7) {
  stroke(c);
  c.beginPath();
  c.moveTo(x - w, y);
  c.quadraticCurveTo(x, y + courbe, x + w, y);
  c.stroke();
}

function drawBrow(c: Pen, x: number, y: number, tilt: number) {
  stroke(c);
  c.beginPath();
  c.moveTo(x - 13, y + tilt);
  c.lineTo(x + 13, y - tilt);
  c.stroke();
}

/**
 * Les lunettes sont DESSINÉES sur le visage, pas modélisées devant.
 *
 * La version précédente posait une boîte sombre de 80 % de la largeur de tête
 * à hauteur des yeux : à l'image, un bandeau de censure. Deux cercles au
 * trait laissent les yeux visibles, ce qui est tout l'intérêt d'un regard.
 */
function drawGlasses(c: Pen, sombres: boolean) {
  if (sombres) {
    // Lunettes de soleil : verres pleins, et les yeux disparaissent dessous.
    c.fillStyle = '#23232c';
    for (const x of [LX, RX]) {
      c.beginPath();
      c.ellipse(x, EYE_Y, 18, 15, 0, 0, Math.PI * 2);
      c.fill();
    }
    c.fillRect(LX + 14, EYE_Y - 3, RX - LX - 28, 5);
    c.fillStyle = 'rgba(255,255,255,0.22)';
    for (const x of [LX, RX]) {
      c.beginPath();
      c.ellipse(x - 6, EYE_Y - 5, 6, 4, -0.5, 0, Math.PI * 2);
      c.fill();
    }
  } else {
    c.strokeStyle = '#2b2b33';
    c.lineWidth = 4.5;
    c.lineJoin = 'round';
    for (const x of [LX, RX]) {
      c.beginPath();
      c.ellipse(x, EYE_Y, 16, 14, 0, 0, Math.PI * 2);
      c.stroke();
    }
    c.beginPath();
    c.moveTo(LX + 16, EYE_Y);
    c.lineTo(RX - 16, EYE_Y);
    c.stroke();
  }
  // branches : deux traits courts qui filent vers les tempes
  c.strokeStyle = sombres ? '#23232c' : '#2b2b33';
  c.lineWidth = 4.5;
  c.beginPath();
  c.moveTo(LX - 17, EYE_Y - 1);
  c.lineTo(LX - 31, EYE_Y - 5);
  c.moveTo(RX + 17, EYE_Y - 1);
  c.lineTo(RX + 31, EYE_Y - 5);
  c.stroke();
}

/**
 * Joues.
 *
 * En gros plan, un visage réduit à deux points et une courbe sur un aplat de
 * peau est d'une pauvreté qui saute aux yeux — c'est la moitié du cadre. Deux
 * taches rosées très diluées suffisent à lui donner de la matière, et elles
 * disparaissent dès qu'on recule, donc elles ne coûtent rien aux plans larges.
 */
function drawCheeks(c: Pen, force = 0.2) {
  c.fillStyle = `rgba(226,122,110,${force})`;
  for (const x of [LX - 6, RX + 6]) {
    c.beginPath();
    c.ellipse(x, EYE_Y + 20, 11, 7, 0, 0, Math.PI * 2);
    c.fill();
  }
}

/** Cils : trois traits au coin externe de chaque œil. */
function drawLashes(c: Pen) {
  stroke(c, 3);
  for (const [x, sens] of [[LX, -1], [RX, 1]] as const) {
    for (let i = 0; i < 3; i++) {
      const a = -0.55 + i * 0.3;
      const ox = x + sens * (9 + i * 2.5);
      const oy = EYE_Y - 7 + i * 3;
      c.beginPath();
      c.moveTo(ox, oy);
      c.lineTo(ox + sens * 7 * Math.cos(a), oy - 7 * Math.sin(a) - 3);
      c.stroke();
    }
  }
}

/** Rouge à lèvres : une couche colorée par-dessus le trait de bouche. */
const LEVRES = '#c8384f';

function bouche(c: Pen, lipstick: boolean, trace: (c: Pen) => void, epaisseur = 5) {
  stroke(c, epaisseur);
  trace(c);
  c.stroke();
  if (!lipstick) return;
  c.strokeStyle = LEVRES;
  c.lineWidth = Math.max(2, epaisseur - 2.4);
  trace(c);
  c.stroke();
}

const ligne = (x1: number, y1: number, x2: number, y2: number) => (c: Pen) => {
  c.beginPath();
  c.moveTo(x1, y1);
  c.lineTo(x2, y2);
};

const arc = (x: number, y: number, r: number, a: number, b: number) => (c: Pen) => {
  c.beginPath();
  c.arc(x, y, r, a * Math.PI, b * Math.PI);
};

/** Bouche ouverte, remplie : rire, cri, surprise. Le rouge à lèvres la borde. */
function boucheOuverte(c: Pen, y: number, w: number, h: number, lipstick: boolean, dents = false) {
  c.fillStyle = '#4a1f28';
  c.beginPath();
  c.ellipse(64, y, w, h, 0, 0, Math.PI * 2);
  c.fill();
  if (dents) {
    c.fillStyle = '#ffffff';
    c.beginPath();
    c.ellipse(64, y - h * 0.62, w * 0.78, h * 0.3, 0, 0, Math.PI * 2);
    c.fill();
  }
  c.strokeStyle = lipstick ? LEVRES : TRAIT;
  c.lineWidth = lipstick ? 4 : 3;
  c.beginPath();
  c.ellipse(64, y, w, h, 0, 0, Math.PI * 2);
  c.stroke();
}

/** Goutte de sueur, au coin du front : la gêne et la peur en vivent. */
function goutte(c: Pen, x: number, y: number) {
  c.fillStyle = 'rgba(120,190,235,0.92)';
  c.beginPath();
  c.moveTo(x, y - 9);
  c.quadraticCurveTo(x + 7, y + 2, x, y + 7);
  c.quadraticCurveTo(x - 7, y + 2, x, y - 9);
  c.fill();
}

/** Larmes : deux traînées sous les yeux. */
function larmes(c: Pen) {
  c.fillStyle = 'rgba(120,190,235,0.9)';
  for (const x of [LX, RX]) {
    c.beginPath();
    c.ellipse(x, EYE_Y + 18, 5, 14, 0, 0, Math.PI * 2);
    c.fill();
  }
}

interface Visage {
  /** Sourcils : [hauteur, inclinaison]. L'inclinaison du droit est inversée. */
  sourcils?: [number, number];
  yeux: (c: Pen) => void;
  bouche: (c: Pen, lipstick: boolean) => void;
  joues?: number;
  extra?: (c: Pen) => void;
}

const ouverts = (w = 8, h = 10, dy = 0) => (c: Pen) => {
  drawEyeShiny(c, LX, EYE_Y + dy, w, h);
  drawEyeShiny(c, RX, EYE_Y + dy, w, h);
};

const fermes = (courbe = 7) => (c: Pen) => {
  drawClosedEye(c, LX, EYE_Y, 12, courbe);
  drawClosedEye(c, RX, EYE_Y, 12, courbe);
};

const VISAGES: Record<Expression, Visage> = {
  neutral: {
    sourcils: [31, 1],
    yeux: ouverts(),
    bouche: (c, l) => bouche(c, l, ligne(54, 88, 74, 88)),
  },
  smile: {
    sourcils: [30, 3],
    yeux: ouverts(),
    bouche: (c, l) => bouche(c, l, arc(64, 78, 17, 0.25, 0.75)),
  },
  laughing: {
    // Yeux plissés en arc INVERSÉ : c'est ce pli-là, et pas la bouche, qui
    // sépare un fou rire d'un cri.
    sourcils: [26, 4],
    yeux: (c) => {
      stroke(c);
      for (const x of [LX, RX]) {
        c.beginPath();
        c.moveTo(x - 12, EYE_Y + 4);
        c.quadraticCurveTo(x, EYE_Y - 10, x + 12, EYE_Y + 4);
        c.stroke();
      }
    },
    bouche: (c, l) => boucheOuverte(c, 86, 19, 15, l, true),
    joues: 0.34,
  },
  sleepy: {
    yeux: fermes(),
    bouche: (c) => {
      stroke(c, 4);
      c.beginPath();
      c.ellipse(64, 88, 6, 8, 0, 0, Math.PI * 2);
      c.stroke();
    },
  },
  surprised: {
    sourcils: [24, 2],
    yeux: ouverts(11, 13),
    bouche: (c, l) => boucheOuverte(c, 88, 10, 12, l),
  },
  scared: {
    // Sourcils hauts et obliques vers l'extérieur, pupilles minuscules dans un
    // grand blanc d'œil : la peur est un regard, pas une bouche.
    sourcils: [23, -6],
    yeux: (c) => {
      c.fillStyle = '#ffffff';
      for (const x of [LX, RX]) {
        c.beginPath();
        c.ellipse(x, EYE_Y, 12, 14, 0, 0, Math.PI * 2);
        c.fill();
      }
      stroke(c, 2.5);
      for (const x of [LX, RX]) {
        c.beginPath();
        c.ellipse(x, EYE_Y, 12, 14, 0, 0, Math.PI * 2);
        c.stroke();
      }
      drawEye(c, LX, EYE_Y + 2, 4, 5);
      drawEye(c, RX, EYE_Y + 2, 4, 5);
    },
    bouche: (c, l) => boucheOuverte(c, 92, 9, 11, l),
    extra: (c) => goutte(c, 104, 36),
  },
  sad: {
    // extrémités internes vers le HAUT : c'est ce qui sépare la tristesse
    // de la colère. Signe inverse de 'angry'.
    sourcils: [34, 7],
    yeux: ouverts(),
    bouche: (c, l) => bouche(c, l, arc(64, 98, 16, 1.25, 1.75)),
  },
  crying: {
    sourcils: [34, 8],
    yeux: fermes(9),
    bouche: (c, l) => boucheOuverte(c, 92, 13, 10, l),
    extra: larmes,
  },
  dreamy: {
    sourcils: [30, 4],
    // regard vers le haut : la pupille est décalée dans l'œil
    yeux: ouverts(8, 9, -3),
    bouche: (c, l) => bouche(c, l, arc(64, 80, 13, 0.3, 0.7)),
    joues: 0.26,
  },
  angry: {
    sourcils: [36, -9],
    yeux: ouverts(8, 9, 2),
    bouche: (c, l) => bouche(c, l, ligne(52, 92, 76, 88)),
  },
  worried: {
    sourcils: [34, 5],
    yeux: (c) => {
      drawEyeShiny(c, LX, EYE_Y, 7, 9);
      drawEyeShiny(c, RX, EYE_Y, 9, 11);
    },
    bouche: (c, l) =>
      bouche(c, l, (p) => {
        p.beginPath();
        p.moveTo(54, 90);
        p.quadraticCurveTo(64, 84, 74, 90);
      }),
  },
  embarrassed: {
    // Joues très rouges, regard fuyant sur le côté, sourire crispé.
    sourcils: [32, 5],
    yeux: (c) => {
      drawEyeShiny(c, LX + 3, EYE_Y, 7, 9);
      drawEyeShiny(c, RX + 3, EYE_Y, 7, 9);
    },
    bouche: (c, l) =>
      bouche(c, l, (p) => {
        p.beginPath();
        p.moveTo(54, 88);
        p.quadraticCurveTo(62, 94, 70, 86);
      }),
    joues: 0.5,
    extra: (c) => goutte(c, 100, 38),
  },
  proud: {
    // Yeux fermés en arc vers le BAS et menton relevé : l'air satisfait.
    sourcils: [28, 2],
    yeux: (c) => {
      stroke(c);
      for (const x of [LX, RX]) {
        c.beginPath();
        c.moveTo(x - 12, EYE_Y - 2);
        c.quadraticCurveTo(x, EYE_Y + 9, x + 12, EYE_Y - 2);
        c.stroke();
      }
    },
    bouche: (c, l) => bouche(c, l, arc(64, 80, 15, 0.22, 0.78)),
    joues: 0.24,
  },
  confused: {
    // Un sourcil haut, l'autre bas, bouche en zigzag : la perplexité.
    yeux: (c) => {
      drawBrow(c, LX, 26, 4);
      drawBrow(c, RX, 36, 2);
      drawEyeShiny(c, LX, EYE_Y, 8, 10);
      drawEyeShiny(c, RX, EYE_Y + 2, 7, 8);
    },
    bouche: (c, l) =>
      bouche(c, l, (p) => {
        p.beginPath();
        p.moveTo(53, 90);
        p.lineTo(60, 85);
        p.lineTo(68, 91);
        p.lineTo(75, 86);
      }),
  },
};

/** Expressions dont les yeux sont déjà fermés ou plissés par le dessin. */
const YEUX_DEJA_CLOS = new Set<Expression>(['sleepy', 'crying', 'laughing', 'proud']);

function paint(
  expression: Expression,
  blinking: boolean,
  glasses: boolean,
  sunglasses: boolean,
  lashes: boolean,
  lipstick: boolean,
): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = SIZE;
  cv.height = SIZE;
  const c = cv.getContext('2d')!;
  // Fond transparent : la couleur de peau vient du matériau du cube.
  c.clearRect(0, 0, SIZE, SIZE);
  c.scale(SIZE / UNITS, SIZE / UNITS);

  const v = VISAGES[expression] ?? VISAGES.neutral;
  drawCheeks(c, v.joues ?? 0.2);

  if (v.sourcils) {
    const [y, tilt] = v.sourcils;
    drawBrow(c, LX, y, tilt);
    drawBrow(c, RX, y, -tilt);
  }

  // Pendant un clignement on garde la bouche et les sourcils de l'expression,
  // mais on ferme les yeux. Un personnage qui ne cligne jamais a l'air mort.
  // Les expressions dont les yeux sont DÉJÀ clos ou plissés ne clignent pas :
  // le clignement y serait invisible, et il effacerait le pli qui porte
  // l'expression.
  if (blinking && !YEUX_DEJA_CLOS.has(expression)) fermes()(c);
  else v.yeux(c);

  if (lashes) drawLashes(c);
  v.bouche(c, lipstick);
  v.extra?.(c);
  if (sunglasses || glasses) drawGlasses(c, sunglasses);
  return cv;
}

/** Cache module-level : les textures sont créées une fois pour tout le rendu,
 *  pas une fois par image. Sur 1800 images ça fait la différence. */
const cache = new Map<string, THREE.CanvasTexture>();

export interface TraitsVisage {
  glasses?: boolean;
  sunglasses?: boolean;
  lashes?: boolean;
  lipstick?: boolean;
}

export function faceTexture(expression: Expression, blinking = false, traits: TraitsVisage = {}): THREE.CanvasTexture {
  const { glasses = false, sunglasses = false, lashes = false, lipstick = false } = traits;
  const key = [expression, blinking ? 'b' : 'o', glasses ? 'g' : '-', sunglasses ? 's' : '-', lashes ? 'c' : '-', lipstick ? 'r' : '-'].join(':');
  const hit = cache.get(key);
  if (hit) return hit;
  const tex = new THREE.CanvasTexture(paint(expression, blinking, glasses, sunglasses, lashes, lipstick));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 1;
  cache.set(key, tex);
  return tex;
}
