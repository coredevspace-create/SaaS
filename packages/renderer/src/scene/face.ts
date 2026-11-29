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

const SIZE = 128;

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

function paint(expression: Expression, blinking: boolean): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = SIZE;
  cv.height = SIZE;
  const c = cv.getContext('2d')!;
  // Fond transparent : la couleur de peau vient du matériau du cube.
  c.clearRect(0, 0, SIZE, SIZE);

  const eyeY = 52;
  const lx = 44;
  const rx = 84;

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
    return cv;
  }

  switch (expression) {
    case 'neutral':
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
  return cv;
}

/** Cache module-level : les textures sont créées une fois pour tout le rendu,
 *  pas une fois par image. Sur 1800 images ça fait la différence. */
const cache = new Map<string, THREE.CanvasTexture>();

export function faceTexture(expression: Expression, blinking = false): THREE.CanvasTexture {
  const key = `${expression}:${blinking ? 'b' : 'o'}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const tex = new THREE.CanvasTexture(paint(expression, blinking));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 1;
  cache.set(key, tex);
  return tex;
}
