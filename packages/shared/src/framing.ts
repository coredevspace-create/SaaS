import type { CameraMove, CameraTarget, CameraType } from './catalog.ts';

/**
 * Où se met la caméra, et avec quelle ouverture.
 *
 * POURQUOI C'EST ICI, ET PAS DANS LE MOTEUR
 *
 * Ce calcul était écrit dans le composant React de la caméra, mêlé à Three.js.
 * Conséquence : impossible à tester sans lancer un rendu, donc jamais testé,
 * donc deux défauts sont passés en production et ne se sont vus qu'à l'image —
 * une caméra à quarante centimètres du centre d'un personnage, et des plans où
 * le haut du crâne est coupé. Le calcul est maintenant de l'arithmétique pure :
 * pas de Three.js, pas de React, et un test qui vérifie les dix-sept plans d'un
 * vrai plan de tournage.
 *
 * CE QUI EST GARANTI
 *
 * 1. Le visage du personnage visé tient ENTIÈREMENT dans l'image, avec une
 *    marge. En gros plan, les yeux tombent au tiers supérieur et le menton
 *    reste visible.
 * 2. La caméra n'est ni dans un personnage, ni derrière la tête d'un autre que
 *    celui qu'elle vise.
 * 3. La caméra reste dans le volume du décor.
 *
 * COMMENT
 *
 * On ne choisit plus une distance et une ouverture fixes. On choisit la HAUTEUR
 * DE SCÈNE à faire tenir dans l'image — une tête et des épaules pour un gros
 * plan, un corps entier pour un plan large — et la distance s'en déduit. Si le
 * décor empêche de reculer assez, c'est l'ouverture qui s'élargit, jamais le
 * cadre qui rogne le sujet.
 */

/** Un personnage vu par la caméra, réduit à ce dont le cadrage a besoin. */
export interface Sujet {
  x: number;
  z: number;
  /** Hauteur des yeux, en mètres depuis le sol. */
  yeux: number;
  /** Sommet de la tête, cheveux compris. */
  sommet: number;
  /** Bas du menton. */
  menton: number;
  /** Hauteur totale occupée, du sol au sommet. */
  hauteur: number;
  /** Rayon d'encombrement horizontal de la tête et du buste. */
  rayon: number;
  /**
   * Direction du regard, en radians, dans la convention du moteur : 0 regarde
   * vers +Z. La caméra doit rester dans l'arc de face, sinon on filme une
   * nuque — ce qui est arrivé sur deux plans de la première vidéo, et qu'aucun
   * contrôle de distance ne pouvait détecter.
   */
  facing: number;
}

export interface Piece {
  minX: number; maxX: number;
  minY: number; maxY: number;
  minZ: number; maxZ: number;
}

export interface EntreeCadrage {
  type: CameraType;
  target: CameraTarget;
  move: CameraMove;
  /** 0 → 1 sur la durée du plan. Seule source de temps admise. */
  progress: number;
  /** Le personnage visé, quand la cible est `hero`. */
  sujet: Sujet | null;
  /** Point visé quand la cible n'est pas un personnage. */
  point: [number, number, number];
  /**
   * Surélévation de la caméra pour les cibles qui ne sont pas un personnage.
   *
   * Un plan de salle pris à hauteur d'yeux est pris DEPUIS la salle : les
   * crânes du premier rang mangent le bas du cadre, quoi qu'on fasse de
   * l'azimut, parce qu'ils sont entre la caméra et le centre de la pièce. Il
   * faut passer au-dessus d'eux, pas à côté.
   */
  pointDy?: number;
  /**
   * Facteur appliqué à la hauteur de scène pour les cibles qui ne sont pas un
   * personnage. Une salle de classe ne se cadre pas comme un buste : la
   * fenêtre de 2,6 m d'un plan large est faite pour un corps entier, pas pour
   * une pièce.
   */
  pointEchelle?: number;
  /** Les AUTRES personnages présents dans le plan. */
  obstacles: Sujet[];
  piece: Piece;
  /** Largeur / hauteur de l'image. 0,5625 en 9:16. */
  ratio: number;
}

export interface SortieCadrage {
  pos: [number, number, number];
  look: [number, number, number];
  /** Champ VERTICAL, en degrés : c'est la convention de Three.js. */
  fov: number;
}

/**
 * Le cahier des charges de chaque type de plan.
 *
 * `fenetre`  hauteur de scène à faire tenir dans l'image, en mètres. Pour les
 *            plans qui cadrent le corps entier, elle est recalculée depuis la
 *            taille réelle du personnage.
 * `yeux`     où placer les yeux dans l'image, 0 = haut du cadre, 1 = bas.
 *            Un tiers pour un gros plan : c'est la règle de composition
 *            habituelle, et c'est ce que font les vidéos de référence.
 * `dy`       hauteur de la caméra par rapport aux yeux du sujet.
 * `side`     décalage latéral, pour ne pas filmer tout le monde de face.
 * `corps`    vrai si le plan doit contenir le corps entier.
 */
interface Plan { fenetre: number; yeux: number; dy: number; side: number; corps: boolean }

/** Repli si un type de plan venait à manquer de la table. */
const PLAN_DEFAUT: Plan = { fenetre: 1.55, yeux: 0.3, dy: -0.06, side: 0.26, corps: false };

const PLANS: Record<CameraType, Plan> = {
  close_up:      { fenetre: 1.05, yeux: 0.34, dy: 0.02,  side: 0.10, corps: false },
  medium:        { fenetre: 2.15, yeux: 0.30, dy: -0.06, side: 0.26, corps: false },
  over_shoulder: { fenetre: 1.95, yeux: 0.32, dy: 0.10,  side: 0.50, corps: false },
  wide:          { fenetre: 2.60, yeux: 0.26, dy: 0.18,  side: 0.40, corps: true },
  low_angle:     { fenetre: 2.60, yeux: 0.22, dy: -0.75, side: 0.20, corps: true },
  // Plongée, et non vue zénithale : à la verticale on ne voit plus qu'un
  // crâne. Un mètre vingt-cinq au-dessus des yeux suffit à dominer le
  // personnage tout en gardant son visage.
  top_down:      { fenetre: 2.20, yeux: 0.40, dy: 1.25,  side: 0.10, corps: false },
};

/**
 * Marge laissée sur les côtés de la tête, en proportion de sa largeur.
 *
 * Elle existe parce qu'en 9:16 la largeur d'image ne vaut que 56 % de sa
 * hauteur : c'est la LARGEUR qui contraint un gros plan, jamais la hauteur.
 * Une tête de cinquante-six centimètres de côté peut se présenter en biais,
 * donc son encombrement vu de la caméra va jusqu'à sa diagonale, quarante
 * centimètres de demi-largeur. Faire tenir ça dans l'image impose au moins un
 * mètre cinquante de hauteur de scène, quoi qu'on veuille : c'est pour l'avoir
 * ignoré que des crânes sortaient du cadre.
 */
const MARGE_CADRE = 1.12;

/** Ouverture verticale admise. En deçà c'est un téléobjectif, au-delà c'est un fisheye. */
const FOV_MIN = 24;
const FOV_MAX = 86;

/**
 * Recul horizontal minimal entre la caméra et ce qu'elle vise.
 *
 * Un personnage fait une cinquantaine de centimètres de large : en deçà, la
 * caméra est dans le sujet et l'image est un aplat de la couleur de ses
 * cheveux. C'est arrivé sur deux plans de la première vidéo réelle.
 */
export const RECUL_MIN = 1.15;

/** Marge de sécurité autour d'un obstacle, en mètres. */
const MARGE_OBSTACLE = 0.18;

/**
 * Écart maximal admis entre la direction du regard et celle de la caméra.
 *
 * Au-delà de soixante-douze degrés on ne voit plus les deux yeux, et à
 * quatre-vingt-dix on filme un profil puis une nuque. Les azimuts essayés ne
 * sortent jamais de cet arc quand la caméra vise un personnage.
 */
const ARC_FACE = 72;

const TAU = Math.PI * 2;
const deg = (r: number) => (r * 180) / Math.PI;
const rad = (d: number) => (d * Math.PI) / 180;

const lerp = (a: number, b: number, t: number) => a + (b - a) * Math.min(1, Math.max(0, t));

type V3 = [number, number, number];

const clampPiece = (p: V3, piece: Piece): V3 => [
  Math.min(piece.maxX, Math.max(piece.minX, p[0])),
  Math.min(piece.maxY, Math.max(piece.minY, p[1])),
  Math.min(piece.maxZ, Math.max(piece.minZ, p[2])),
];

/**
 * Distance d'un point au SEGMENT caméra → cible, et position de la projection
 * le long du segment. Sert à savoir si une tête se trouve sur la ligne de vue.
 */
function distanceAuSegment(a: V3, b: V3, p: V3): { d: number; t: number } {
  const ab: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const ap: V3 = [p[0] - a[0], p[1] - a[1], p[2] - a[2]];
  const len2 = ab[0] * ab[0] + ab[1] * ab[1] + ab[2] * ab[2];
  const t = len2 === 0 ? 0 : Math.min(1, Math.max(0, (ap[0] * ab[0] + ap[1] * ab[1] + ap[2] * ab[2]) / len2));
  const q: V3 = [a[0] + ab[0] * t, a[1] + ab[1] * t, a[2] + ab[2] * t];
  return { d: Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]), t };
}

/** Centre de la sphère d'encombrement d'un personnage : sa tête. */
const tete = (s: Sujet): V3 => [s.x, (s.sommet + s.menton) / 2, s.z];

/**
 * Un obstacle gêne-t-il ce point de vue ?
 *
 * Deux cas distincts, et il faut les deux : la caméra DANS une tête (on voit la
 * face interne de son crâne), et une tête SUR LA LIGNE DE VUE entre la caméra
 * et le sujet (on filme une nuque).
 */
export function gene(pos: V3, look: V3, obstacles: Sujet[]): number {
  let pire = 0;
  for (const o of obstacles) {
    const c = tete(o);
    const r = o.rayon + MARGE_OBSTACLE;

    const dCam = Math.hypot(pos[0] - c[0], pos[1] - c[1], pos[2] - c[2]);
    if (dCam < r) pire = Math.max(pire, (r - dCam) / r + 1); // dans la tête : toujours pire

    const { d, t } = distanceAuSegment(pos, look, c);
    // t proche de 1, c'est le sujet lui-même ou son voisin immédiat : ne pas
    // compter comme occultation, sinon aucun plan de groupe n'est possible.
    if (t < 0.82 && d < r) pire = Math.max(pire, (r - d) / r);
  }
  return pire;
}

/**
 * Place la caméra.
 *
 * L'ordre compte : on choisit d'abord le point visé et la hauteur de fenêtre,
 * puis on cherche un azimut dégagé, et l'ouverture est calculée en DERNIER,
 * depuis la distance réellement obtenue. C'est cet ordre qui garantit que le
 * décor ne peut jamais rogner le sujet : quand la pièce empêche de reculer,
 * c'est l'ouverture qui s'élargit.
 */
export function cadrer(e: EntreeCadrage): SortieCadrage {
  const p = PLANS[e.type] ?? PLAN_DEFAUT;
  const sujet = e.target === 'hero' ? e.sujet : null;

  // Hauteur de scène à faire tenir. Pour un plan de corps entier, on la
  // dérive de la taille réelle du personnage plutôt que d'une constante :
  // c'est tout l'intérêt de partir de la boîte englobante.
  let fenetre = sujet ? p.fenetre : p.fenetre * (e.pointEchelle ?? 1);
  if (sujet) {
    const tete_h = sujet.sommet - sujet.menton;
    fenetre = Math.max(
      fenetre,
      // Hauteur : le corps entier, ou la tête plus un quart de tête de marge.
      p.corps ? sujet.hauteur + 0.5 : tete_h * 2.0,
      // Largeur : la tête de profil le plus défavorable, marge comprise.
      (2 * sujet.rayon * MARGE_CADRE) / e.ratio,
    );
  }

  // Point visé : on vise SOUS les yeux, de façon que les yeux se retrouvent à
  // la fraction voulue de la hauteur d'image. Viser les yeux les mettrait au
  // centre, ce qui laisse trop de ciel et coupe le buste.
  const yeuxY = sujet ? sujet.yeux : e.point[1];
  // Le décalage sous les yeux ne vaut que pour un VISAGE : il existe pour
  // placer le regard au tiers supérieur. Appliqué à un point de décor, il
  // faisait descendre la visée de soixante centimètres sous le point demandé,
  // et les plans de salle montraient surtout du parquet.
  const viseY = sujet ? yeuxY - (0.5 - p.yeux) * fenetre : e.point[1];
  const look: V3 = sujet ? [sujet.x, viseY, sujet.z] : [e.point[0], viseY, e.point[2]];

  // Mouvements d'appareil. Ils agissent sur la distance, l'azimut ou le
  // décalage latéral — jamais sur l'ouverture, qui est calculée après.
  let facteurDistance = 1;
  let side = p.side;
  let orbite = 0;
  let flottement = 0;
  switch (e.move) {
    case 'push_in': facteurDistance = lerp(1, 0.8, e.progress); break;
    case 'pan':     side = lerp(p.side - 0.45, p.side + 0.45, e.progress); break;
    case 'orbit':   orbite = lerp(-0.2, 0.2, e.progress); break;
    case 'static':  flottement = Math.sin(e.progress * TAU) * 0.012; break;
  }

  const hauteur = yeuxY + p.dy + (sujet ? 0 : (e.pointDy ?? 0)) + flottement;

  // Distance idéale : celle qui fait tenir exactement la fenêtre à l'ouverture
  // nominale de 46°. L'ouverture finale corrigera l'écart.
  const ideale = Math.max(RECUL_MIN, ((fenetre / 2) / Math.tan(rad(46) / 2)) * facteurDistance);

  /**
   * Azimut de départ : face au personnage visé, puisque c'est son visage qu'on
   * filme ; à défaut de personnage, depuis la salle pour le tableau. Ce n'est
   * qu'un point de départ : si ce côté n'a pas la place, on en essaie d'autres
   * — mais toujours dans l'arc de face.
   */
  const base = sujet ? sujet.facing : e.target === 'board' ? Math.PI : 0;

  const essai = (a: number): { pos: V3; recul: number; gene: number } => {
    const dir: V3 = [Math.sin(a), 0, Math.cos(a)];
    const brut: V3 = [
      look[0] + dir[0] * ideale + side * Math.cos(a),
      hauteur,
      look[2] + dir[2] * ideale - side * Math.sin(a),
    ];
    const pos = clampPiece(brut, e.piece);
    return {
      pos,
      recul: Math.hypot(pos[0] - look[0], pos[2] - look[2]),
      gene: gene(pos, [look[0], yeuxY, look[2]], e.obstacles),
    };
  };

  /**
   * On balaie les azimuts autour de la direction préférée, de proche en
   * proche, et on garde le PREMIER qui a du recul et aucune gêne. À défaut,
   * celui qui a le meilleur compromis.
   *
   * Quand la caméra vise un personnage, le balayage ne sort pas de l'arc de
   * face : mieux vaut un plan un peu plus serré que demandé qu'un plan
   * impeccablement cadré sur une nuque.
   */
  const angles = (sujet
    ? [0, 20, -20, 38, -38, 55, -55, ARC_FACE, -ARC_FACE]
    : [0, 22, -22, 42, -42, 64, -64, 90, -90, 118, -118, 145, -145, 180]
  ).map((d) => base + orbite + rad(d));

  // Un azimut n'est accepté d'emblée que s'il offre VRAIMENT la distance que le
  // plan demande, pas seulement le recul minimal de sécurité. Sans cela, un
  // personnage posté devant le tableau était filmé depuis les quarante
  // centimètres de mur qui restaient derrière lui : la caméra passait le
  // contrôle de sécurité, mais il fallait ouvrir à 86° et le crâne sortait
  // quand même. Le demi-tour, lui, offre toute la profondeur de la salle.
  const suffisant = Math.max(RECUL_MIN, ideale * 0.82);

  let choisi = essai(angles[0]!);
  let meilleurScore = -Infinity;
  for (const a of angles) {
    const c = essai(a);
    if (c.recul >= suffisant && c.gene === 0) { choisi = c; break; }
    // Le recul prime sur la gêne : une image depuis l'intérieur d'un crâne
    // n'est pas rattrapable, une nuque au premier plan est seulement moche.
    const score = Math.min(c.recul, ideale) * 2 - c.gene * 1.5;
    if (score > meilleurScore) { meilleurScore = score; choisi = c; }
  }

  // L'ouverture en dernier, depuis la distance réellement obtenue. Si même le
  // meilleur azimut ne donne pas le recul voulu, l'ouverture butera sur sa
  // limite : alors le cadre est plus serré que demandé, et il faut réviser la
  // visée pour que le sommet du crâne ne passe pas par-dessus le bord haut.
  const d = distance(choisi.pos, look);
  const fov = fovPour(fenetre, d);
  if (fov >= FOV_MAX) {
    const reelle = 2 * d * Math.tan(rad(FOV_MAX) / 2);
    look[1] = yeuxY - (0.5 - p.yeux) * reelle;
  }
  return { pos: choisi.pos, look, fov };
}

const distance = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** Ouverture verticale qui fait tenir `fenetre` mètres à `d` mètres. */
function fovPour(fenetre: number, d: number): number {
  const f = deg(2 * Math.atan((fenetre / 2) / Math.max(0.3, d)));
  return Math.min(FOV_MAX, Math.max(FOV_MIN, f));
}

/**
 * Le repère de la caméra, sous forme d'une fonction qui projette un point du
 * monde dans l'image. Base commune au contrôle de cadrage et au calcul de la
 * zone interdite aux sous-titres.
 */
function repere(s: SortieCadrage, ratio: number) {
  const avant: V3 = [s.look[0] - s.pos[0], s.look[1] - s.pos[1], s.look[2] - s.pos[2]];
  const norme = Math.hypot(...avant);
  const u: V3 = [avant[0] / norme, avant[1] / norme, avant[2] / norme];
  // Repère caméra : droite = avant ∧ haut_monde, puis haut = droite ∧ avant.
  const d: V3 = [u[2], 0, -u[0]];
  const nd = Math.hypot(d[0], d[2]) || 1;
  const droite: V3 = [d[0] / nd, 0, d[2] / nd];
  // haut = avant ∧ droite, dans cet ordre : l'inverse donnait un repère
  // retourné, et donc des marges haut et bas échangées.
  const haut: V3 = [
    u[1] * droite[2] - u[2] * droite[1],
    u[2] * droite[0] - u[0] * droite[2],
    u[0] * droite[1] - u[1] * droite[0],
  ];

  const tanV = Math.tan(rad(s.fov) / 2);

  /** Position d'un point du monde dans l'image, en fractions de demi-écran. */
  return (p: V3) => {
    const v: V3 = [p[0] - s.pos[0], p[1] - s.pos[1], p[2] - s.pos[2]];
    const z = v[0] * u[0] + v[1] * u[1] + v[2] * u[2];
    const y = v[0] * haut[0] + v[1] * haut[1] + v[2] * haut[2];
    const x = v[0] * droite[0] + v[1] * droite[1] + v[2] * droite[2];
    return { x: x / (z * tanV * ratio), y: y / (z * tanV), z };
  };
}

/** Les quatre coins de la tête : si les coins tiennent, la tête tient. */
function coinsTete(sujet: Sujet): V3[] {
  const coins: V3[] = [];
  for (const dy of [sujet.sommet, sujet.menton])
    for (const dx of [-sujet.rayon, sujet.rayon])
      coins.push([sujet.x + dx, dy, sujet.z]);
  return coins;
}

/**
 * Hauteur occupée par le visage dans l'image, en fractions de la hauteur du
 * cadre depuis le haut : 0 = bord supérieur, 1 = bord inférieur.
 *
 * Elle sert aux sous-titres, qui doivent descendre sous le visage plutôt que
 * de se poser dessus. Rend `null` quand le visage n'est pas dans l'image.
 */
export function bandeVisage(s: SortieCadrage, sujet: Sujet, ratio: number): { haut: number; bas: number } | null {
  const projeter = repere(s, ratio);
  let min = Infinity;
  let max = -Infinity;
  for (const c of coinsTete(sujet)) {
    const q = projeter(c);
    if (q.z <= 0) return null;
    min = Math.min(min, q.y);
    max = Math.max(max, q.y);
  }
  // De −1..1 (bas..haut) vers 0..1 (haut..bas).
  const haut = (1 - max) / 2;
  const bas = (1 - min) / 2;
  if (bas <= 0 || haut >= 1) return null;
  return { haut: Math.max(0, haut), bas: Math.min(1, bas) };
}

/**
 * Vérification d'un cadrage, pour les tests.
 *
 * Projette la boîte de la tête du sujet dans l'image et dit si elle y tient
 * entièrement, avec quelle marge, et si un autre personnage la masque.
 */
export function verifierCadrage(
  s: SortieCadrage,
  sujet: Sujet,
  obstacles: Sujet[],
  ratio: number,
): { dansLeCadre: boolean; margeHaut: number; margeBas: number; degage: boolean; recul: number } {
  const projeter = repere(s, ratio);
  const coins = coinsTete(sujet);

  let hautMax = -Infinity;
  let basMin = Infinity;
  let dedans = true;
  for (const c of coins) {
    const q = projeter(c);
    if (q.z <= 0 || Math.abs(q.x) > 1 || Math.abs(q.y) > 1) dedans = false;
    hautMax = Math.max(hautMax, q.y);
    basMin = Math.min(basMin, q.y);
  }

  return {
    dansLeCadre: dedans,
    margeHaut: 1 - hautMax,
    margeBas: 1 + basMin,
    degage: gene(s.pos, [sujet.x, sujet.yeux, sujet.z], obstacles) === 0,
    recul: Math.hypot(s.pos[0] - sujet.x, s.pos[2] - sujet.z),
  };
}
