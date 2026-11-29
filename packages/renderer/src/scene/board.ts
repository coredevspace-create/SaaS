import * as THREE from 'three';

/**
 * L'« écran-rêve » : l'illustration 2D plate projetée sur le tableau.
 *
 * En production, Claude écrit un SVG dans la charte et on le rend en texture
 * (coût quasi nul, style constant — §6 étape 4). Ici on dessine la même chose
 * au canvas pour que le spike mesure le VRAI coût de rendu de cette surface
 * (une texture 512x512 échantillonnée sur un grand quad) sans dépendre d'un
 * appel API.
 */
const cache = new Map<string, THREE.CanvasTexture>();

export function boardTexture(key: string): THREE.CanvasTexture {
  const hit = cache.get(key);
  if (hit) return hit;

  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 384;
  const c = cv.getContext('2d')!;

  // Aplats + contour fin : la charte décrite au §6.
  c.fillStyle = '#f6efe2';
  c.fillRect(0, 0, 512, 384);

  // ciel
  c.fillStyle = '#bfe3f2';
  c.fillRect(0, 0, 512, 210);
  // soleil
  c.fillStyle = '#ffd34d';
  c.beginPath();
  c.arc(420, 70, 42, 0, Math.PI * 2);
  c.fill();
  // sol
  c.fillStyle = '#9ed47a';
  c.fillRect(0, 210, 512, 174);
  // enclos
  c.strokeStyle = '#8a6a4a';
  c.lineWidth = 7;
  for (let x = 40; x < 512; x += 70) {
    c.beginPath();
    c.moveTo(x, 196);
    c.lineTo(x, 266);
    c.stroke();
  }
  c.beginPath();
  c.moveTo(20, 222);
  c.lineTo(500, 222);
  c.stroke();

  // cheval blanc, en formes simples
  c.fillStyle = '#fdfdfb';
  c.strokeStyle = '#2f2a26';
  c.lineWidth = 4;
  c.beginPath();
  c.ellipse(230, 285, 82, 44, 0, 0, Math.PI * 2);
  c.fill();
  c.stroke();
  c.beginPath();
  c.ellipse(300, 238, 30, 36, 0.3, 0, Math.PI * 2);
  c.fill();
  c.stroke();
  c.lineWidth = 12;
  c.strokeStyle = '#fdfdfb';
  [185, 215, 255, 285].forEach((x, i) => {
    c.beginPath();
    c.moveTo(x, 318);
    c.lineTo(x + (i % 2 ? 6 : -6), 356);
    c.stroke();
  });
  // cavalier souriant
  c.fillStyle = '#e8573f';
  c.fillRect(205, 196, 44, 52);
  c.fillStyle = '#e8b89b';
  c.fillRect(210, 154, 34, 36);
  c.fillStyle = '#2f2a26';
  c.fillRect(217, 166, 5, 7);
  c.fillRect(232, 166, 5, 7);
  c.strokeStyle = '#2f2a26';
  c.lineWidth = 3;
  c.beginPath();
  c.arc(227, 176, 8, 0.15 * Math.PI, 0.85 * Math.PI);
  c.stroke();

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 1;
  cache.set(key, tex);
  return tex;
}
