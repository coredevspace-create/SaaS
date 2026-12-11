import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Géométries et matériaux mis en cache au niveau module.
 *
 * Deux raisons :
 *  1. En R3F, `<boxGeometry args={[...]} />` recrée l'objet à chaque rendu React
 *     parce que le tableau `args` change d'identité. Sur 1800 images c'est
 *     1800 allocations/destructions par mesh.
 *  2. RoundedBoxGeometry coûte cher à construire (beaucoup plus de sommets
 *     qu'une boîte). Le construire une fois est indispensable.
 *
 * Le bench a montré que la GÉOMÉTRIE est quasi gratuite au rendu (+2,5 % pour
 * 264 meshes au lieu de 2). On peut donc se payer des arêtes biseautées
 * partout : c'est ce qui sépare un cube brut d'un objet qui a l'air dessiné.
 */

const geoCache = new Map<string, THREE.BufferGeometry>();

/** Boîte à arêtes adoucies. `r` est le rayon du biseau, en unités du monde. */
export function roundedBox(w: number, h: number, d: number, r = 0.035, seg = 2): THREE.BufferGeometry {
  const k = `rb:${w}:${h}:${d}:${r}:${seg}`;
  let g = geoCache.get(k);
  if (!g) {
    // Le rayon ne peut pas dépasser la moitié de la plus petite dimension.
    const rr = Math.min(r, Math.min(w, h, d) / 2 - 0.001);
    g = new RoundedBoxGeometry(w, h, d, seg, rr);
    geoCache.set(k, g);
  }
  return g;
}

/** Sphère basse résolution. C'est ce qui donne du volume à une chevelure. */
export function sphere(r: number, seg = 10): THREE.BufferGeometry {
  const k = `sp:${r}:${seg}`;
  let g = geoCache.get(k);
  if (!g) {
    g = new THREE.SphereGeometry(r, seg, Math.max(4, Math.round(seg * 0.6)));
    geoCache.set(k, g);
  }
  return g;
}

/**
 * Fusionne plusieurs boîtes en UNE géométrie, pour pouvoir instancier un objet
 * composé.
 *
 * Sans ça, un pupitre à quatre pieds coûte cinq InstancedMesh distincts, qu'il
 * faut tenir synchronisés à la main. Avec, un pupitre complet est un seul
 * `instancedMesh` : même coût de rendu qu'une boîte nue, et le mobilier cesse
 * d'être un bloc plein.
 */
export function mergedBoxes(
  key: string,
  parts: { w: number; h: number; d: number; at: [number, number, number]; r?: number }[],
): THREE.BufferGeometry {
  const k = `mg:${key}`;
  let g = geoCache.get(k);
  if (!g) {
    const geos = parts.map((p) => {
      const b = new RoundedBoxGeometry(
        p.w,
        p.h,
        p.d,
        2,
        Math.min(p.r ?? 0.02, Math.min(p.w, p.h, p.d) / 2 - 0.001),
      );
      b.translate(p.at[0], p.at[1], p.at[2]);
      return b;
    });
    g = mergeGeometries(geos, false)!;
    geos.forEach((b) => b.dispose());
    geoCache.set(k, g);
  }
  return g;
}

export function plane(w: number, h: number): THREE.BufferGeometry {
  const k = `pl:${w}:${h}`;
  let g = geoCache.get(k);
  if (!g) {
    g = new THREE.PlaneGeometry(w, h);
    geoCache.set(k, g);
  }
  return g;
}

const matCache = new Map<string, THREE.Material>();

export type Finish = 'matte' | 'flat' | 'soft';

/**
 * Matériaux partagés par couleur.
 *
 * `matte` = Lambert : réagit à la lumière, coût mesuré de référence.
 * `flat`  = Basic : aucun éclairage, -24 % mais tout est plat.
 * `soft`  = Phong très peu spéculaire : donne un léger dégradé sur les faces
 *           courbes des biseaux, ce que Lambert ne fait pas.
 */
export function mat(color: string, finish: Finish = 'matte'): THREE.Material {
  const k = `${finish}:${color}`;
  let m = matCache.get(k);
  if (!m) {
    if (finish === 'flat') m = new THREE.MeshBasicMaterial({ color });
    else if (finish === 'soft') m = new THREE.MeshPhongMaterial({ color, shininess: 6, specular: 0x111111, flatShading: false });
    else m = new THREE.MeshLambertMaterial({ color });
    matCache.set(k, m);
  }
  return m;
}

export function texMat(map: THREE.Texture, transparent = true): THREE.Material {
  const k = `tex:${map.uuid}:${transparent}`;
  let m = matCache.get(k);
  if (!m) {
    m = new THREE.MeshBasicMaterial({ map, transparent, toneMapped: false, depthWrite: !transparent });
    matCache.set(k, m);
  }
  return m;
}

/** Assombrit (amount < 0) ou éclaircit (amount > 0) une couleur hex. */
export function shade(hex: string, amount: number): string {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) =>
    Math.max(0, Math.min(255, Math.round(v + (amount > 0 ? (255 - v) * amount : v * amount))));
  return `#${[f((n >> 16) & 255), f((n >> 8) & 255), f(n & 255)]
    .map((v) => v.toString(16).padStart(2, '0'))
    .join('')}`;
}
