import * as THREE from 'three';
import type { Expression } from '@storybloc/shared';

/**
 * Les 8 expressions sont DESSINÉES, pas modélisées.
 *
 * Un plan texturé sur la face du cube-tête, comme dans le format de référence.
 * Zéro géométrie ajoutée, zéro morph target, et on peut en ajouter une en
 * 10 lignes. En production ce seront 8 PNG exportés une fois ; ici on les
 * génère au canvas pour que le spike n'ait aucune dépendance de fichier.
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

function drawEye(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  c.fillStyle = '#1a1a22';
  c.beginPath();
  c.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
  c.fill();
}

function drawClosedEye(c: CanvasRenderingContext2D, x: number, y: number, w: number) {
  c.strokeStyle = '#1a1a22';
  c.lineWidth = 5;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(x - w, y);
  c.quadraticCurveTo(x, y + 7, x + w, y);
  c.stroke();
}

function drawBrow(c: CanvasRenderingContext2D, x: number, y: number, tilt: number) {
  c.strokeStyle = '#1a1a22';
  c.lineWidth = 5;
  c.lineCap = 'round';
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
function drawGlasses(c: CanvasRenderingContext2D, lx: number, rx: number, y: number) {
  c.strokeStyle = '#2b2b33';
  c.lineWidth = 4.5;
  c.lineJoin = 'round';
  for (const x of [lx, rx]) {
    c.beginPath();
    c.ellipse(x, y, 16, 14, 0, 0, Math.PI * 2);
    c.stroke();
  }
  c.beginPath();
  c.moveTo(lx + 16, y);
  c.lineTo(rx - 16, y);
  c.stroke();
  // branches : deux traits courts qui filent vers les tempes
  c.beginPath();
  c.moveTo(lx - 16, y - 1);
  c.lineTo(lx - 30, y - 5);
  c.moveTo(rx + 16, y - 1);
  c.lineTo(rx + 30, y - 5);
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
function drawCheeks(c: CanvasRenderingContext2D, lx: number, rx: number, y: number) {
  c.fillStyle = 'rgba(226,122,110,0.20)';
  for (const x of [lx - 6, rx + 6]) {
    c.beginPath();
    c.ellipse(x, y + 20, 11, 7, 0, 0, Math.PI * 2);
    c.fill();
  }
}

function paint(expression: Expression, blinking: boolean, glasses: boolean): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = SIZE;
  cv.height = SIZE;
  const c = cv.getContext('2d')!;
  // Fond transparent : la couleur de peau vient du matériau du cube.
  c.clearRect(0, 0, SIZE, SIZE);
  c.scale(SIZE / UNITS, SIZE / UNITS);

  const eyeY = 52;
  const lx = 44;
  const rx = 84;

  drawCheeks(c, lx, rx, eyeY);

  // Pendant un clignement on garde la bouche et les sourcils de l'expression,
  // mais on ferme les yeux. Un personnage qui ne cligne jamais a l'air mort.
  if (blinking && expression !== 'sleepy') {
    if (expression === 'sad' || expression === 'worried') { drawBrow(c, lx, 34, 7); drawBrow(c, rx, 34, -7); }
    if (expression === 'angry') { drawBrow(c, lx, 36, -9); drawBrow(c, rx, 36, 9); }
    drawClosedEye(c, lx, eyeY, 12);
    drawClosedEye(c, rx, eyeY, 12);
    c.strokeStyle = '#1a1a22'; c.lineWidth = 5; c.lineCap = 'round';
    c.beginPath();
    if (expression === 'smile' || expression === 'dreamy') c.arc(64, 78, 16, 0.25 * Math.PI, 0.75 * Math.PI);
    else if (expression === 'sad') c.arc(64, 98, 16, 1.25 * Math.PI, 1.75 * Math.PI);
    else { c.moveTo(54, 88); c.lineTo(74, 88); }
    c.stroke();
    if (glasses) drawGlasses(c, lx, rx, eyeY);
    return cv;
  }

  switch (expression) {
    case 'neutral':
      drawBrow(c, lx, 31, 1);
      drawBrow(c, rx, 31, -1);
      drawEye(c, lx, eyeY, 8, 10);
      drawEye(c, rx, eyeY, 8, 10);
      c.strokeStyle = '#1a1a22';
      c.lineWidth = 5;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(54, 88);
      c.lineTo(74, 88);
      c.stroke();
      break;
    case 'smile':
      drawBrow(c, lx, 30, 3);
      drawBrow(c, rx, 30, -3);
      drawEye(c, lx, eyeY, 8, 10);
      drawEye(c, rx, eyeY, 8, 10);
      c.strokeStyle = '#1a1a22';
      c.lineWidth = 5;
      c.lineCap = 'round';
      c.beginPath();
      c.arc(64, 78, 17, 0.25 * Math.PI, 0.75 * Math.PI);
      c.stroke();
      break;
    case 'sleepy':
      drawClosedEye(c, lx, eyeY, 12);
      drawClosedEye(c, rx, eyeY, 12);
      c.strokeStyle = '#1a1a22';
      c.lineWidth = 4;
      c.beginPath();
      c.ellipse(64, 88, 6, 8, 0, 0, Math.PI * 2);
      c.stroke();
      break;
    case 'surprised':
      drawBrow(c, lx, 26, 2);
      drawBrow(c, rx, 26, -2);
      drawEye(c, lx, eyeY, 11, 13);
      drawEye(c, rx, eyeY, 11, 13);
      c.fillStyle = '#1a1a22';
      c.beginPath();
      c.ellipse(64, 88, 9, 11, 0, 0, Math.PI * 2);
      c.fill();
      break;
    case 'sad':
      // extrémités internes vers le HAUT : c'est ce qui sépare la tristesse
      // de la colère. Signe inverse de 'angry'.
      drawBrow(c, lx, 34, 7);
      drawBrow(c, rx, 34, -7);
      drawEye(c, lx, eyeY, 8, 10);
      drawEye(c, rx, eyeY, 8, 10);
      c.strokeStyle = '#1a1a22';
      c.lineWidth = 5;
      c.lineCap = 'round';
      c.beginPath();
      c.arc(64, 98, 16, 1.25 * Math.PI, 1.75 * Math.PI);
      c.stroke();
      break;
    case 'dreamy':
      drawBrow(c, lx, 30, 4);
      drawBrow(c, rx, 30, -4);
      // regard vers le haut : la pupille est décalée dans l'œil
      drawEye(c, lx, eyeY - 3, 8, 9);
      drawEye(c, rx, eyeY - 3, 8, 9);
      c.strokeStyle = '#1a1a22';
      c.lineWidth = 5;
      c.lineCap = 'round';
      c.beginPath();
      c.arc(64, 80, 13, 0.3 * Math.PI, 0.7 * Math.PI);
      c.stroke();
      break;
    case 'angry':
      drawBrow(c, lx, 36, -9);
      drawBrow(c, rx, 36, 9);
      drawEye(c, lx, eyeY + 2, 8, 9);
      drawEye(c, rx, eyeY + 2, 8, 9);
      c.strokeStyle = '#1a1a22';
      c.lineWidth = 5;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(52, 92);
      c.lineTo(76, 88);
      c.stroke();
      break;
    case 'worried':
      drawBrow(c, lx, 34, 5);
      drawBrow(c, rx, 34, -5);
      drawEye(c, lx, eyeY, 7, 9);
      drawEye(c, rx, eyeY, 9, 11);
      c.strokeStyle = '#1a1a22';
      c.lineWidth = 5;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(54, 90);
      c.quadraticCurveTo(64, 84, 74, 90);
      c.stroke();
      break;
  }
  if (glasses) drawGlasses(c, lx, rx, eyeY);
  return cv;
}

/** Cache module-level : les textures sont créées une fois pour tout le rendu,
 *  pas une fois par image. Sur 1800 images ça fait la différence. */
const cache = new Map<string, THREE.CanvasTexture>();

export function faceTexture(expression: Expression, blinking = false, glasses = false): THREE.CanvasTexture {
  const key = `${expression}:${blinking ? 'b' : 'o'}:${glasses ? 'g' : '-'}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const tex = new THREE.CanvasTexture(paint(expression, blinking, glasses));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 1;
  cache.set(key, tex);
  return tex;
}
