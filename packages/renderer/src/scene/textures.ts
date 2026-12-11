import * as THREE from 'three';

/** Textures procédurales de décor. En production : des PNG dans le GLB. */
const cache = new Map<string, THREE.Texture>();

function make(key: string, w: number, h: number, draw: (c: CanvasRenderingContext2D) => void, repeat?: [number, number]) {
  const hit = cache.get(key);
  if (hit) return hit;
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  draw(cv.getContext('2d')!);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat[0], repeat[1]);
  }
  cache.set(key, t);
  return t;
}

/**
 * Parquet.
 *
 * C'était un carrelage beige, et sous la lumière des fenêtres il virait au
 * blanc : un plan large se retrouvait avec un tiers d'image vide et froide.
 * Les salles de classe des comptes de référence ont toutes un sol en bois
 * chaud, et ce n'est pas un détail — c'est lui qui réchauffe tout le cadre et
 * qui fait ressortir les couleurs vives des chaises.
 *
 * Les lames sont décalées d'une rangée à l'autre, sinon la répétition de la
 * texture dessine une grille visible à travers toute la pièce.
 */
export const floorTex = () =>
  make('floor', 256, 256, (c) => {
    c.fillStyle = '#b98b5a'; c.fillRect(0, 0, 256, 256);
    const tons = ['#c2946230', '#a87c4e30', '#cb9d6a30', '#b4855630'];
    const hauteur = 64;
    for (let rangee = 0; rangee < 4; rangee++) {
      const y = rangee * hauteur;
      const decalage = (rangee % 2) * 64;
      for (let i = -1; i < 3; i++) {
        const x = decalage + i * 128;
        c.fillStyle = tons[(rangee + i + 8) % tons.length]!;
        c.fillRect(x, y, 128, hauteur);
        c.strokeStyle = '#8d6338'; c.lineWidth = 2;
        c.strokeRect(x, y, 128, hauteur);
      }
      // veines
      c.strokeStyle = '#a97c4b'; c.lineWidth = 1;
      for (let k = 0; k < 3; k++) {
        const vy = y + 14 + k * 17;
        c.beginPath(); c.moveTo(0, vy); c.lineTo(256, vy + (k % 2 ? 1.5 : -1.5)); c.stroke();
      }
    }
  }, [7, 8]);

/** Affiche murale : aplats vifs, c'est ce qui donne de la vie au haut du cadre. */
export const posterTex = (variant: number) =>
  make(`poster${variant}`, 128, 176, (c) => {
    const bg = ['#f2e4c9', '#dceaf5', '#f5dfe4'][variant % 3]!;
    const ink = ['#e8573f', '#3f7fe8', '#2fae6d'][variant % 3]!;
    c.fillStyle = bg; c.fillRect(0, 0, 128, 176);
    c.strokeStyle = '#2f2a26'; c.lineWidth = 4; c.strokeRect(2, 2, 124, 172);
    c.fillStyle = ink;
    if (variant % 3 === 0) { c.beginPath(); c.arc(64, 62, 34, 0, Math.PI * 2); c.fill(); }
    else if (variant % 3 === 1) { c.beginPath(); c.moveTo(64, 26); c.lineTo(104, 96); c.lineTo(24, 96); c.closePath(); c.fill(); }
    else { c.fillRect(30, 30, 68, 68); }
    c.fillStyle = '#4a4038';
    for (let i = 0; i < 4; i++) c.fillRect(22, 116 + i * 13, 84 - i * 12, 6);
  });

/** Horloge murale. */
export const clockTex = () =>
  make('clock', 128, 128, (c) => {
    c.fillStyle = '#fbf7ef'; c.beginPath(); c.arc(64, 64, 60, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#2f2a26'; c.lineWidth = 6; c.stroke();
    c.lineWidth = 4;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      c.beginPath();
      c.moveTo(64 + Math.sin(a) * 48, 64 - Math.cos(a) * 48);
      c.lineTo(64 + Math.sin(a) * 54, 64 - Math.cos(a) * 54);
      c.stroke();
    }
    c.lineCap = 'round'; c.lineWidth = 7;
    c.beginPath(); c.moveTo(64, 64); c.lineTo(64 + 26, 64 - 10); c.stroke();
    c.lineWidth = 5;
    c.beginPath(); c.moveTo(64, 64); c.lineTo(64 - 6, 64 - 42); c.stroke();
  });

/** Vue de fenêtre : ciel + cime d'arbres. Donne une source lumineuse crédible. */
export const windowTex = () =>
  make('window', 128, 160, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 160);
    g.addColorStop(0, '#9fd4f0'); g.addColorStop(1, '#dff0f8');
    c.fillStyle = g; c.fillRect(0, 0, 128, 160);
    c.fillStyle = '#ffffff';
    c.beginPath(); c.arc(38, 44, 16, 0, Math.PI * 2); c.arc(56, 40, 20, 0, Math.PI * 2); c.arc(76, 48, 14, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#5a9e63';
    c.beginPath(); c.arc(30, 140, 34, 0, Math.PI * 2); c.arc(78, 146, 40, 0, Math.PI * 2); c.fill();
  });

/** Dos de livres sur une étagère. */
export const booksTex = () =>
  make('books', 128, 64, (c) => {
    c.fillStyle = '#6b513a'; c.fillRect(0, 0, 128, 64);
    const cols = ['#e8573f', '#3f7fe8', '#2fae6d', '#e8b53f', '#8b5fd6', '#d6568f'];
    let x = 3;
    let i = 0;
    while (x < 126) {
      const w = 6 + ((i * 7) % 5);
      const h = 44 + ((i * 11) % 14);
      c.fillStyle = cols[i % cols.length]!;
      c.fillRect(x, 64 - h, w, h);
      x += w + 2; i++;
    }
  }, [2, 1]);
