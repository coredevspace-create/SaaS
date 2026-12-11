import { ancrages, sujetDepuis } from './corps.ts';
import { bandeVisage, cadrer, type Piece, type SortieCadrage, type Sujet } from './framing.ts';
import type { CameraTarget } from './catalog.ts';
import type { ShotSpec } from './schema.ts';

/**
 * Le cadrage d'un plan, calculé UNE fois et lu par tout le monde.
 *
 * Deux calques très différents en ont besoin : la caméra Three.js, et les
 * sous-titres HTML qui doivent savoir où le visage tombe dans l'image pour ne
 * pas se poser dessus. Les laisser calculer chacun de leur côté, c'est la
 * garantie qu'un jour l'un des deux dérive d'un demi-degré.
 */

/** Points visés qui ne sont pas des personnages. */
export const POINTS: Record<CameraTarget, [number, number, number]> = {
  hero: [0, 1.15, 0],
  board: [0, 1.9, 2.5],
  room: [0, 1.0, -1.5],
  window: [-6.4, 2.0, -2],
  door: [6.4, 1.4, 0.5],
};

/**
 * Volume de prise de vue d'un décor.
 *
 * Sans cette contrainte, un plan large place la caméra derrière le mur du
 * tableau et filme le dos du décor.
 */
export const PIECES: Record<string, Piece> = {
  classroom_day: {
    minX: -7.1, maxX: 7.1,
    minY: 0.35, maxY: 3.55,
    minZ: -8.6, maxZ: 2.15,
  },
};

export const piece = (set: string): Piece => PIECES[set] ?? PIECES.classroom_day!;

export interface CadragePlan {
  sortie: SortieCadrage;
  sujet: Sujet | null;
  /** Hauteur occupée par le visage du sujet, en fractions de la hauteur du cadre. */
  visage: { haut: number; bas: number } | null;
}

export function cadragePlan(spec: ShotSpec, progress: number, ratio: number): CadragePlan {
  const ANCHORS = ancrages(spec.set);
  const place = (c: ShotSpec['characters'][number]) => {
    const a = ANCHORS[c.anchor] ?? ANCHORS[0]!;
    return sujetDepuis(a.pos, c.pose, a.facing);
  };

  const hero = spec.characters[0];
  const sujet = spec.camera.target === 'hero' && hero ? place(hero) : null;
  // Quand la caméra ne vise PAS un personnage, le héros n'est plus le sujet :
  // il devient un obstacle comme les autres.
  const obstacles = (sujet ? spec.characters.slice(1) : spec.characters).map(place);

  const sortie = cadrer({
    type: spec.camera.type,
    target: spec.camera.target,
    move: spec.camera.move,
    progress,
    sujet,
    point: POINTS[spec.camera.target] ?? POINTS.hero,
    obstacles,
    piece: piece(spec.set),
    ratio,
  });

  return { sortie, sujet, visage: sujet ? bandeVisage(sortie, sujet, ratio) : null };
}
